const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { createTestArtifactDirectory } = require("./test-helpers/test-artifact-directory");

const {
  classifyInventory,
  inventorySha256,
  relativeTestFiles,
  sanitizedEnvironment
} = require("./quality-gate");
const manifest = require("./quality-gate-manifest.json");

test("the complete test inventory is explicitly sealed", () => {
  const files = relativeTestFiles();
  const classification = classifyInventory(manifest, files);
  assert.equal(files.length, manifest.inventory.count);
  assert.equal(inventorySha256(files), manifest.inventory.sha256);
  assert.equal(
    classification.safe.length + classification.integration.length + classification.artifact.length,
    files.length,
  );
});

test("an unreviewed test inventory change fails closed", () => {
  const files = relativeTestFiles();
  assert.throws(
    () => classifyInventory(manifest, [...files, "scripts/unreviewed.test.js"].sort()),
    /Test inventory changed/
  );
});

test("quick tests exist and never overlap integration tests", () => {
  const classification = classifyInventory(manifest, relativeTestFiles());
  const integration = new Set(classification.integration);
  assert.ok(classification.quick.length > 0);
  for (const file of classification.quick) assert.equal(integration.has(file), false, file);
});

test("quality-gate child processes cannot inherit production write credentials", () => {
  const previous = process.env.SUPABASE_SERVICE_ROLE_KEY;
  process.env.SUPABASE_SERVICE_ROLE_KEY = "secret";
  try {
    const environment = sanitizedEnvironment();
    assert.equal(environment.SUPABASE_SERVICE_ROLE_KEY, "");
    assert.equal(environment.QUALITY_GATE, "1");
    assert.equal(environment.CI, "true");
  } finally {
    if (previous === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = previous;
  }
});

test("isolated builds override local Supabase configuration with loopback placeholders", () => {
  const environment = sanitizedEnvironment("production", true);
  assert.equal(environment.NEXT_PUBLIC_SUPABASE_URL, "http://127.0.0.1:54321");
  assert.equal(environment.SUPABASE_URL, "http://127.0.0.1:54321");
  assert.equal(environment.SUPABASE_SERVICE_ROLE_KEY, "quality-gate-local-only-key");
});

test("a completed subtest removes its own artifacts and leaves its parent's artifacts", async t => {
  const parent = createTestArtifactDirectory(t);
  const sentinel = path.join(parent, "parent.json");
  fs.writeFileSync(sentinel, "parent");
  let child;
  await t.test("write disposable output", childContext => {
    child = createTestArtifactDirectory(childContext);
    assert.notEqual(child, parent);
    const marker = JSON.parse(fs.readFileSync(path.join(child, ".test-owner.json"), "utf8"));
    assert.equal(marker.kind, "TEST_ONLY");
    assert.equal(marker.directory, path.basename(child));
    const output = path.join(child, "derived");
    fs.mkdirSync(output);
    fs.writeFileSync(path.join(output, "report.json"), "{}");
  });
  assert.equal(fs.existsSync(child), false);
  assert.equal(fs.readFileSync(sentinel, "utf8"), "parent");
});

test("a failed final rmdir preserves ownership of the original test artifact directory", async t => {
  let cleanup;
  const diagnostics = [];
  const dir = createTestArtifactDirectory({
    signal: t.signal,
    after: callback => { cleanup = callback; },
    diagnostic: message => diagnostics.push(message)
  });
  const marker = path.join(dir, ".test-owner.json");
  const owner = fs.readFileSync(marker, "utf8");
  const output = path.join(dir, "disposable.json");
  fs.writeFileSync(output, "{}");
  const rmdir = fs.rmdirSync;
  const blocked = t.mock.method(fs, "rmdirSync", file => {
    if (file !== dir) return rmdir(file);
    assert.equal(fs.existsSync(marker), false, "fault happens after the marker is removed");
    throw Object.assign(new Error("simulated final directory lock"), { code: "EBUSY" });
  });
  try {
    await assert.rejects(cleanup(), /simulated final directory lock/);
    assert.equal(fs.readFileSync(marker, "utf8"), owner);
    assert.equal(fs.existsSync(output), false);
    assert.match(diagnostics.join("\n"), /simulated final directory lock/);
  } finally {
    blocked.mock.restore();
    await cleanup();
  }
  assert.equal(fs.existsSync(dir), false);
});
