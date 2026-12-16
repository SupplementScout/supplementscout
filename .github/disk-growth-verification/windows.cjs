
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

async function check(type, nativeType) {
  assert.equal(process.platform, "win32");
  const temporary = fs.realpathSync.native(process.env.RUNNER_TEMP || os.tmpdir());
  const parent = fs.mkdtempSync(path.join(temporary, "disk-growth-windows-"));
  const helpers = path.join(parent, "checkout with spaces", "scripts", "test-helpers");
  const outside = path.join(parent, "outside");
  fs.mkdirSync(helpers, { recursive: true });
  fs.mkdirSync(outside);
  const sentinel = path.join(outside, "sentinel.txt");
  fs.writeFileSync(sentinel, "outside remains intact");
  const helper = path.join(helpers, "test-artifact-directory.js");
  fs.copyFileSync(path.resolve("scripts/test-helpers/test-artifact-directory.js"), helper);
  const { createTestArtifactDirectory } = require(helper);
  let teardown;
  const owned = createTestArtifactDirectory({
    signal: new AbortController().signal,
    after(callback) { teardown = callback; },
    diagnostic(message) { console.log(message); },
  });
  const testPath = path.join(owned, "redirect");
  fs.symlinkSync(type === "junction" ? outside : sentinel, testPath, nativeType);
  assert.equal(fs.lstatSync(testPath).isSymbolicLink(), true);
  await assert.rejects(teardown, /link|reparse/i);
  assert.equal(fs.readFileSync(sentinel, "utf8"), "outside remains intact");
  assert.equal(fs.lstatSync(testPath).isSymbolicLink(), true);
  console.log(type.toUpperCase() + " PASS (real Windows reparse point)");
}
(async () => {
  await check("junction", "junction");
  await check("symlink", "file");
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
