const fs = require("node:fs");
const path = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");

const checkout = path.resolve(__dirname, "../..");
const tmp = path.join(checkout, "tmp");
const root = path.join(tmp, "tst");
const marker = ".test-owner.json";
let checkoutStat;

function ordinaryDirectory(dir) {
  // On Windows, directory entries expose all reparse points as links.
  // lstat alone recognises fewer tags. Check before entering the directory.
  const entry = fs.readdirSync(path.dirname(dir), { withFileTypes: true })
    .find(item => item.name === path.basename(dir));
  if (!entry?.isDirectory() || path.relative(dir, fs.realpathSync.native(dir))) {
    throw new Error(`Expected an ordinary test artifact directory: ${dir}`);
  }
  return fs.lstatSync(dir, { bigint: true });
}

function ensureDirectory(dir) {
  try { fs.mkdirSync(dir); } catch (error) { if (error.code !== "EEXIST") throw error; }
  return ordinaryDirectory(dir);
}

function sameEntry(file, before) {
  const stat = fs.lstatSync(file, { bigint: true });
  if (stat.dev !== before.dev || stat.ino !== before.ino ||
      (before.isDirectory() ? !stat.isDirectory() : !stat.isFile() || stat.nlink !== 1n)) {
    throw new Error(`Test artifact identity changed: ${file}`);
  }
}

function cleanupEntries(dir) {
  const entries = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const stat = fs.lstatSync(file, { bigint: true });
      if (!stat.isDirectory()) throw new Error(`Test artifact directory changed: ${file}`);
      entries.push(...cleanupEntries(file), { file, stat });
    } else if (entry.isFile()) {
      const stat = fs.lstatSync(file, { bigint: true });
      if (!stat.isFile() || stat.nlink !== 1n) throw new Error(`Unexpected test artifact file: ${file}`);
      entries.push({ file, stat });
    } else {
      throw new Error(`Link, reparse point or special file in test artifacts: ${file}`);
    }
  }
  return entries;
}

async function removeEntry({ file, stat }, parents) {
  const remove = stat.isDirectory() ? fs.rmdirSync : fs.unlinkSync;
  for (let attempt = 0; ; attempt++) {
    for (let dir = path.dirname(file); parents.has(dir); dir = path.dirname(dir)) {
      sameEntry(dir, parents.get(dir));
    }
    sameEntry(file, stat);
    try {
      remove(file);
      return;
    } catch (error) {
      if (process.platform !== "win32" || !["EBUSY", "EPERM", "EACCES"].includes(error.code) || attempt === 2) throw error;
      await delay(25 * (attempt + 1));
    }
  }
}

function createTestArtifactDirectory(t, { mayStillBeInUse = () => false } = {}) {
  // The checkout is fixed per test process. Avoid enumerating its sibling
  // worktrees again for every test directory.
  checkoutStat ??= ordinaryDirectory(checkout);
  sameEntry(checkout, checkoutStat);
  const tmpStat = ensureDirectory(tmp);
  const rootStat = ensureDirectory(root);
  const dir = fs.mkdtempSync(path.join(root, "t-"));
  const stat = ordinaryDirectory(dir);
  const ownerFile = path.join(dir, marker);
  const owner = JSON.stringify({ kind: "TEST_ONLY", version: 1, directory: path.basename(dir), pid: process.pid });
  fs.writeFileSync(ownerFile, owner, { flag: "wx" });

  t.after(async () => {
    // An interrupted callback or child process may still use the directory.
    if (t.signal.aborted || mayStillBeInUse()) {
      t.diagnostic(`Interrupted test left its artifact directory: ${dir}`);
      return;
    }

    try {
      const parents = new Map([[checkout, checkoutStat], [tmp, tmpStat], [root, rootStat], [dir, stat]]);
      function verifyDirectories() {
        for (const [parent, original] of [[checkout, checkoutStat], [tmp, tmpStat], [root, rootStat], [dir, stat]]) {
          if (parent !== checkout) ordinaryDirectory(parent);
          sameEntry(parent, original);
        }
      }
      verifyDirectories();
      const entries = cleanupEntries(dir);
      const ownerIndex = entries.findIndex(entry => entry.file === ownerFile && entry.stat.isFile());
      if (ownerIndex === -1 || fs.readFileSync(ownerFile, "utf8") !== owner) {
        throw new Error("Missing or changed test artifact owner marker");
      }
      const [ownerEntry] = entries.splice(ownerIndex, 1);
      for (const entry of entries) {
        if (entry.stat.isDirectory()) parents.set(entry.file, entry.stat);
      }
      for (const entry of entries) await removeEntry(entry, parents);
      await removeEntry(ownerEntry, parents);
      try {
        await removeEntry({ file: dir, stat }, parents);
      } catch (error) {
        try {
          verifyDirectories();
          fs.writeFileSync(ownerFile, owner, { flag: "wx" });
        } catch (restoreError) {
          t.diagnostic(`Could not preserve test artifact marker for ${dir}: ${restoreError.message}`);
        }
        throw error;
      }
    } catch (error) {
      const message = `Test artifact cleanup failed for ${dir}: ${error.message}`;
      t.diagnostic(message);
      throw new Error(message, { cause: error });
    }
  });
  return dir;
}

module.exports = { createTestArtifactDirectory };
