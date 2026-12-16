const assert = require("node:assert/strict");
const { once } = require("node:events");
const { randomUUID } = require("node:crypto");
const { spawn, spawnSync } = require("node:child_process");
const test = require("node:test");
const { setTimeout: delay } = require("node:timers/promises");
const { spawnPostgresTestDocker } = require("./test-helpers/postgres-test-docker");

const image = "postgres:17-alpine";
const options = { encoding: "utf8", timeout: 180_000, windowsHide: true };
const docker = args => spawnSync("docker", args, options);
const managed = args => spawnPostgresTestDocker("docker", args, options);
const unique = stem => "ss-test-lifecycle-" + stem + "-" + randomUUID();
const start = (name, context = []) => managed([...context, "run", "--detach", "--rm", "--name", name, "--network", "none",
  "-e", "POSTGRES_HOST_AUTH_METHOD=trust", image]);
const cleanup = name => managed(["rm", "--force", name]);

function ok(result) {
  assert.equal(result.status, 0, String(result.stderr || result.error || ""));
  return result.stdout.trim();
}

function inventory() {
  return {
    containers: ok(docker(["container", "ls", "-aq", "--no-trunc"])).split(/\s+/).filter(Boolean).sort(),
    volumes: ok(docker(["volume", "ls", "-q"])).split(/\s+/).filter(Boolean).sort(),
  };
}

async function waitForInventory(expected, timeout = 15_000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const actual = inventory();
    if (JSON.stringify(actual) === JSON.stringify(expected)) return;
    await delay(250);
  }
  assert.deepEqual(inventory(), expected);
}

async function worker(name, mode, context) {
  ok(start(name, context));
  console.log("CONTAINER_STARTED");
  if (mode === "collision") {
    const id = ok(docker(["inspect", "--format", "{{.Id}}", name]));
    assert.notEqual(start(name).status, 0);
    assert.notEqual(cleanup(name).status, 0);
    assert.equal(ok(docker(["inspect", "--format", "{{.Id}}", name])), id);
    return;
  }
  if (mode === "failure") {
    try { assert.fail("intentional test failure"); }
    finally { ok(cleanup(name)); }
  }
  await new Promise(() => setInterval(() => {}, 1_000));
}

async function workerReady(t, name, mode, context = []) {
  const child = spawn(process.execPath, [__filename, "--worker", name, mode, ...context], {
    windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
  });
  const exit = once(child, "exit");
  let stderr = "";
  let stdout = "";
  child.stderr.on("data", data => { stderr += data; });
  t.after(() => { if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL"); });
  const ready = new Promise(resolve => child.stdout.on("data", data => {
    stdout += data;
    if (stdout.includes("CONTAINER_STARTED")) resolve();
  }));
  const readyInTime = await Promise.race([ready.then(() => true), exit.then(() => false),
    delay(120_000, false, { ref: false })]);
  assert.ok(readyInTime, stderr || "PostgreSQL fixture did not start");
  return { child, exit, stderr: () => stderr };
}

async function lifecycle(t) {
  if (docker(["info", "--format", "{{.OSType}}"]).status !== 0) {
    t.skip("Docker unavailable; run the integration gate");
    return;
  }
  const before = inventory();
  await t.test("parallel containers have private data and preserve unrelated shared storage", async () => {
    const volume = unique("foreign");
    const other = unique("foreign");
    const first = unique("first");
    const second = unique("second");
    ok(docker(["volume", "create", volume]));
    let otherId;
    try {
      otherId = ok(docker(["run", "--detach", "--rm", "--name", other, "--network", "none",
        "--tmpfs", "/var/lib/postgresql/data", "--mount", "type=volume,source=" + volume + ",target=/proof",
        "--entrypoint", "/bin/sh", image, "-c", "echo intact >/proof/data; exec sleep 120"]));
      const expected = inventory();
      try {
        ok(start(first));
        ok(start(second));
        assert.deepEqual(inventory().volumes, expected.volumes);
        const inspect = JSON.parse(ok(docker(["inspect", first, second])));
        for (const container of inspect) {
          assert.ok(Object.hasOwn(container.HostConfig.Tmpfs, "/var/lib/postgresql/data"));
          assert.ok(container.Config.Labels["org.supplementscout.postgres-test"]);
        }
        assert.notEqual(inspect[0].Config.Labels["org.supplementscout.postgres-test"],
          inspect[1].Config.Labels["org.supplementscout.postgres-test"]);
        assert.notEqual(start(other).status, 0);
        assert.notEqual(cleanup(other).status, 0);
        assert.equal(ok(docker(["exec", otherId, "cat", "/proof/data"])), "intact");
      } finally {
        ok(cleanup(first));
        ok(cleanup(second));
      }
      await waitForInventory(expected);
    } finally {
      if (otherId) ok(docker(["rm", "--force", otherId]));
      ok(docker(["volume", "rm", volume]));
    }
    await waitForInventory(before);
  });

  await t.test("a failing test cleans up and retains its original error", async t => {
    const child = await workerReady(t, unique("failure"), "failure");
    assert.equal((await child.exit)[0], 1);
    assert.match(child.stderr(), /intentional test failure/);
    await waitForInventory(before);
  });

  await t.test("a timed-out worker killed before teardown leaves no resources", async t => {
    const context = ["--context", ok(docker(["context", "show"]))];
    const name = unique("timeout");
    const child = await workerReady(t, name, "hold", context);
    const container = JSON.parse(ok(docker([...context, "inspect", name])))[0];
    assert.ok(container.Config.Labels["org.supplementscout.postgres-test"]);
    assert.deepEqual(inventory().volumes, before.volumes);
    assert.ok(child.child.kill("SIGKILL"));
    await child.exit;
    await waitForInventory(before);
  });
  await t.test("a duplicate name in one process cannot remove a different test's container", async t => {
    const child = await workerReady(t, unique("collision"), "collision");
    assert.equal((await child.exit)[0], 0, child.stderr());
    await waitForInventory(before);
  });
  await waitForInventory(before);
}

if (process.argv[2] === "--worker") {
  worker(process.argv[3], process.argv[4], process.argv.slice(5)).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
} else {
  test("PostgreSQL test containers and volumes have bounded ownership", { timeout: 300_000 }, lifecycle);
}
