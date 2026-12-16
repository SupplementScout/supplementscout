const { spawn, spawnSync } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");

const ownerLabel = "org.supplementscout.postgres-test";
const dataPath = "/var/lib/postgresql/data";
const managed = new Map();
const flags = new Set(["--detach", "-d", "--rm"]);
const valued = new Set(["--name", "--network", "--env", "-e", "--volume", "-v",
  "--publish", "-p", "--pull", "--label", "--user", "--entrypoint"]);

function failure(message) {
  return { status: 1, stdout: "", stderr: message };
}

function parseLaunch(args) {
  let name;
  let pull = "missing";
  const options = [];
  let index = 1;
  for (; index < args.length && args[index].startsWith("-"); index++) {
    const option = args[index];
    if (flags.has(option)) {
      options.push(option);
      continue;
    }
    const equal = option.indexOf("=");
    const key = equal === -1 ? option : option.slice(0, equal);
    const value = equal === -1 ? args[++index] : option.slice(equal + 1);
    if (!valued.has(key) || !value) throw new Error("Unsupported test PostgreSQL option: " + key);
    if (key === "--name") name = value;
    if (key === "--pull") {
      pull = value;
      continue;
    }
    if (key === "--volume" || key === "-v") {
      if (!/^(?:\/|[A-Za-z]:[\\/]).+:\/workspace(?::ro)?$/.test(value)) {
        throw new Error("Test PostgreSQL accepts only a workspace bind mount");
      }
    }
    if (key === "--label" && value.split("=")[0] === ownerLabel) {
      throw new Error("Test PostgreSQL ownership label is reserved");
    }
    options.push(key, value);
  }
  if (!name || !/^[a-zA-Z0-9][a-zA-Z0-9_.-]+$/.test(name) ||
      !options.includes("--rm") || !options.some(option => ["-d", "--detach"].includes(option)) ||
      !args[index] || !["missing", "never", "always"].includes(pull)) {
    throw new Error("Expected a named, detached, auto-removed test PostgreSQL container");
  }
  return { name, pull, options, image: args[index], command: args.slice(index + 1) };
}

function inspectOptions(options) {
  return { cwd: options.cwd, env: options.env, encoding: "utf8", timeout: 15_000, windowsHide: true };
}

function imageFor(launch, options, context) {
  const images = () => spawnSync("docker", [...context, "image", "inspect", "--format",
    "{{json .Id}} {{json .Config.Volumes}}", launch.image], inspectOptions(options));
  let result = launch.pull === "always" ? null : images();
  if (launch.pull === "always" || (launch.pull === "missing" && result?.status !== 0 &&
      /no such image|no such object/i.test(String(result.stderr)))) {
    const pull = spawnSync("docker", [...context, "image", "pull", launch.image], { ...options, input: undefined });
    if (pull.status !== 0) return { error: pull };
    result = images();
  }
  if (result.status !== 0) return { error: result };
  const [rawId, rawVolumes] = String(result.stdout).trim().split(/ (?=\{|null$)/, 2);
  const id = JSON.parse(rawId);
  const mounts = Object.keys(JSON.parse(rawVolumes) || {});
  if (!/^sha256:[a-f0-9]{64}$/.test(id) ||
      !mounts.every(mount => mount === dataPath || mount === "/var/lib/postgresql")) {
    throw new Error("Test PostgreSQL image declares an unexpected data mount");
  }
  return { id, mounts };
}

function lookup(name, owner, options, context) {
  const format = '{{.Id}} {{index .Config.Labels "' + ownerLabel + '"}}';
  const result = spawnSync("docker", [...context, "container", "inspect", "--format", format, name],
    inspectOptions(options));
  if (result.status !== 0) {
    return /no such container|no such object/i.test(String(result.stderr))
      ? { missing: true } : { error: result };
  }
  const [id, token] = String(result.stdout).trim().split(/\s+/);
  return /^[a-f0-9]{64}$/.test(id) && token === owner ? { id } : { foreign: true };
}

function start(args, options, context) {
  const launch = parseLaunch(args);
  const key = JSON.stringify([...context, launch.name]);
  const previous = managed.get(key);
  if (previous) {
    // Callers address their container by name. Once two callers have claimed
    // the same name, only the original watchdog can safely remove it by ID.
    if (previous.watcher) previous.contested = true;
    return failure("Test PostgreSQL name may only be used once per process");
  }
  const image = imageFor(launch, options, context);
  if (image.error) return image.error;
  const owner = randomUUID();
  // The watchdog receives its scope before Docker can create anything. EOF
  // triggers cleanup even if the test worker exits without running its hooks.
  const watcher = spawn(process.execPath, [__filename, "--watch-test-postgres", launch.name, owner, ...context], {
    cwd: options.cwd, env: options.env, detached: true, windowsHide: true,
    stdio: ["pipe", "ignore", "ignore"],
  });
  watcher.on("error", () => {});
  if (!watcher.pid) return failure("Could not start the test PostgreSQL watchdog");
  watcher.stdin.on("error", () => {});
  watcher.stdin.unref();
  watcher.unref();
  const entry = { owner, watcher, started: false };
  managed.set(key, entry);

  // Override every declared PostgreSQL data volume. Even an interrupted
  // process cannot leave a persistent data volume behind.
  const tmpfs = image.mounts.flatMap(mount => ["--tmpfs", mount]);
  const result = spawnSync("docker", [...context, "run", ...launch.options, "--pull=never",
    "--label", ownerLabel + "=" + owner, ...tmpfs, image.id, ...launch.command], options);
  entry.started = result.status === 0;
  return result;
}

function cleanup(args, options, context) {
  const name = args.at(-1);
  const entry = managed.get(JSON.stringify([...context, name]));
  if (!entry) return failure("Refusing to clean up an unowned test PostgreSQL container");
  if (entry.contested) return failure("Contested test PostgreSQL name is reserved for its watchdog");
  if (!entry.watcher) return { status: 0, stdout: "", stderr: "" };
  const found = lookup(name, entry.owner, options, context);
  if (found.error) return found.error;
  if (found.foreign) {
    entry.watcher.stdin.end("done");
    entry.watcher = null;
    return failure("Test PostgreSQL ownership label does not match");
  }
  if (found.id) {
    // Use the immutable ID so reusing a name cannot redirect the removal.
    const result = spawnSync("docker", [...context, "container", "rm", "--force", found.id], options);
    if (result.status !== 0 && !/no such container/i.test(String(result.stderr))) return result;
  }
  if (found.missing && !entry.started) {
    // A timed-out client does not prove the daemon abandoned its create.
    entry.watcher.stdin.end();
    entry.watcher = null;
    return { status: 0, stdout: "", stderr: "" };
  }
  entry.watcher.stdin.end("done");
  entry.watcher = null;
  return { status: 0, stdout: "", stderr: "" };
}

function spawnPostgresTestDocker(command, args, options = {}) {
  if (command !== "docker") return spawnSync(command, args, options);
  const context = args[0] === "--context" ? args.slice(0, 2) : [];
  const action = args.slice(context.length);
  if (action[0] === "run") return start(action, options, context);
  if (["rm", "stop"].includes(action[0]) || (action[0] === "container" && ["rm", "stop"].includes(action[1]))) {
    return cleanup(action, options, context);
  }
  return spawnSync(command, args, options);
}

async function watch(name, owner, context) {
  let message = "";
  for await (const data of process.stdin) message += data;
  if (message === "done") return;
  // A Docker create can finish just after the originating process dies.
  for (let attempt = 0; attempt < 20; attempt++) {
    const found = lookup(name, owner, {}, context);
    if (found.foreign) return;
    if (found.id) {
      const result = spawnSync("docker", [...context, "container", "rm", "--force", found.id], inspectOptions({}));
      if (result.status === 0) return;
    }
    await delay(500);
  }
}

if (require.main === module && process.argv[2] === "--watch-test-postgres") {
  watch(process.argv[3], process.argv[4], process.argv.slice(5)).catch(() => { process.exitCode = 1; });
}

module.exports = { spawnPostgresTestDocker };
