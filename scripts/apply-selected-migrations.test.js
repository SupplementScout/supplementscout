const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const {
  CLOSEOUT_KIND,
  parseArgs,
  pendingConfirmation,
  appliedPendingIdentifiers,
  assertDerivationMatchesContract,
  expectedCatalogueCounts,
  repositoryCloseoutEvidence,
  repositoryCloseoutForAttempt,
  validatePostApplyReadback,
  writeRepositoryCloseoutEvidence,
  writeRepositoryCloseoutEvidenceIfRequired,
  unwrapTransaction,
} = require("./apply-selected-migrations");
const { CONTRACTS } = require("./supabase-migration-selector");
const { selectedMigrationPreflightSql } = require("./lib/selected-migration-preflight");
const {
  PENDING_MIGRATIONS,
  derivePostApplyMigrationBinding,
  migrationBinding,
  sha256File,
} = require("./lib/environment-migrations");

// Historical sealed selection: retained after the production receipt consumes it.
const WITHDRAWAL_PENDING = Object.freeze({ filename: "20261109120000_add_owner_withdrawal_terminal_preflight.sql", sha256: "70957859d879e822db0627c671d5a9bd8e0f77f5c0da58fddce7a011e678fe9e", preflight_required: true });
const REVIEWED_URL_PENDING = Object.freeze({ filename: "20261110170000_align_reviewed_catalogue_affiliate_url_contract.sql", sha256: "97940786dca72e5176b359a2d3811c8fb382320463b0f14664b126005f9af5d0" });
const ROOT = path.resolve(__dirname, "..");
const SOURCE = path.join(ROOT, "supabase", "migrations");
const PPLABS_CLOSEOUT = require("../docs/retailer-automation/evidence/PPLABS-CONFIRMED-PRICE-PRODUCTION-280-CLOSEOUT-2026-12-14.json");
const PPLABS_PENDING = PPLABS_CLOSEOUT.repository_updates.find(({ field }) => field === "PENDING_MIGRATIONS.PRODUCTION").from;
const PUBLISHER_CLOSEOUT = require("../docs/retailer-automation/evidence/PUBLISHER-PENDING-EVIDENCE-PRODUCTION-281-CLOSEOUT-2026-12-14.json");
const HB_OBSERVATIONS_CLOSEOUT = require("../docs/retailer-automation/evidence/HB-PRICE-OBSERVATIONS-PRODUCTION-282-CLOSEOUT-2026-12-14.json");
const HB_CONFIRMED_PRICE_CLOSEOUT = require("../docs/retailer-automation/evidence/HB-CONFIRMED-PRICE-PRODUCTION-283-CLOSEOUT-2026-12-14.json");
const SEASONAL_PRICE_CLOSEOUT = require("../docs/retailer-automation/evidence/SEASONAL-PRICE-VALIDATION-PRODUCTION-284-CLOSEOUT-2026-12-14.json");
const SEASONAL_RECEIPT_CLOSEOUT = require("../docs/retailer-automation/evidence/SEASONAL-RECEIPT-CONTINUITY-PRODUCTION-285-CLOSEOUT-2026-12-14.json");
const PPLABS_OBSERVATIONS_CLOSEOUT = require("../docs/retailer-automation/evidence/PPLABS-PRICE-OBSERVATIONS-PRODUCTION-286-CLOSEOUT-2026-12-15.json");
const GLADIATOR_SEASONAL_CLOSEOUT = require("../docs/retailer-automation/evidence/GLADIATOR-SEASONAL-PRICE-PRODUCTION-287-CLOSEOUT-2026-12-15.json");
const WHEY_OKAY_SEASONAL_CLOSEOUT = require("../docs/retailer-automation/evidence/WHEY-OKAY-SEASONAL-PRICE-PRODUCTION-288-CLOSEOUT-2026-12-16.json");
const SIX_PACK_OBSERVATION_CLOSEOUT = require("../docs/retailer-automation/evidence/SIX-PACK-OBSERVATIONS-PRODUCTION-289-CLOSEOUT-2026-12-16.json");
const EXPIRED_SUFFIX_CLOSEOUT = require("../docs/retailer-automation/evidence/JONS-UNAPPROVED-SUFFIX-PRODUCTION-290-CLOSEOUT-2026-12-17.json");
const STAGING_EXECUTOR_CLOSEOUT = require("../docs/retailer-automation/evidence/STAGING-EXECUTOR-122-CLOSEOUT-2026-12-16.json");
const SIX_PACK_OBSERVATION_FILENAME = "20261214214000_enable_six_pack_scheduled_price_observations.sql";
const HB_OBSERVATIONS = "20261213203000_enable_holland_barrett_price_observations";
const HB_CONFIRMED_PRICE = "20261214010000_allow_holland_barrett_confirmed_price_registration";
// A new proposal must not rewrite the inventory behind an already sealed receipt.
const PRODUCTION_263_FILES = fs.readdirSync(SOURCE).filter(name => name <= REVIEWED_URL_PENDING.filename);
const HISTORICAL_PENDING = Object.freeze([Object.freeze({
  filename: "20261105100000_refresh_pending_review_execution_binding.sql",
  sha256: "015f0de7448c10fcca10174e74dfbf7ca9e3150951f49090d01cd6eee869024c",
})]);
const historicalSource = fs.mkdtempSync(path.join(os.tmpdir(), "migration-pre-planned-close-"));
for (const name of fs.readdirSync(SOURCE)) {
  if (name.endsWith(".sql") && name !== "20261107190000_extend_never_approved_planned_control_close.sql"
    && name !== "20261109100000_add_owner_catalogue_withdrawal_lifecycle.sql"
    && name !== "20261109120000_add_owner_withdrawal_terminal_preflight.sql"
    && name !== REVIEWED_URL_PENDING.filename && name <= REVIEWED_URL_PENDING.filename)
    fs.copyFileSync(path.join(SOURCE, name), path.join(historicalSource, name));
}
test.after(() => fs.rmSync(historicalSource, { recursive: true, force: true }));

function ledgerRows(identifiers) {
  return identifiers.map((identifier) => {
    const split = identifier.indexOf("_");
    return { version: identifier.slice(0, split), name: identifier.slice(split + 1) };
  });
}

test("PPLabs confirmed prices are bound to the sealed production closeout", () => {
  const identifier = "20261213150000_enable_pplabs_confirmed_price_policy";
  const filename = `${identifier}.sql`;
  const digest = "2a9311d9dd155dfaadbbf224ba204dcc5f384bbf79cd328a2929ef8cd5a60600";
  const closureInventory = fs.readdirSync(SOURCE).filter(file => file <= filename);
  const historical = derivePostApplyMigrationBinding("PRODUCTION", {
    pendingMigrations: PPLABS_PENDING,
    migrationFiles: closureInventory,
  });
  const historicalContract = {
    ...CONTRACTS.PRODUCTION,
    ledgerCount: PPLABS_CLOSEOUT.pre_state.ledger_count,
    ledgerFingerprint: PPLABS_CLOSEOUT.pre_state.ledger_fingerprint,
    pending: PPLABS_PENDING,
  };
  assert.deepEqual(PPLABS_PENDING, [{ filename, sha256: digest, preflight_required: true }]);
  assert.equal(pendingConfirmation(historicalContract), "3508251b617e4e8f");
  assert.deepEqual(repositoryCloseoutEvidence({
    derivation: historical, contract: historicalContract, projectRef: CONTRACTS.PRODUCTION.projectRef,
  }), PPLABS_CLOSEOUT);
  const closed = derivePostApplyMigrationBinding("PRODUCTION", {
    pendingMigrations: [],
    migrationFiles: closureInventory,
  });
  assert.equal(closed.status, "ALREADY_CLOSED");
  assert.equal(closed.pre_ledger_count, PPLABS_CLOSEOUT.post_state.ledger_count);
  assert.equal(closed.pre_ledger_fingerprint, PPLABS_CLOSEOUT.post_state.ledger_fingerprint);
  assert.equal(CONTRACTS.STAGING.excluded[filename], digest);
  assert.ok(!migrationBinding("STAGING").versions.includes(identifier));
  assert.ok(migrationBinding("PRODUCTION").versions.includes(identifier));
  const profile = require("../config/retailers/precision-performance-labs-offer-sync.json");
  const { confirmedPricePolicyFor } = require("./lib/retailer-offer-sync/classifier");
  const production = confirmedPricePolicyFor(profile, "production");
  assert.equal(production.kind, "ordinary-price-only-v1");
  assert.deepEqual(production.registration_price_limits, {
    maximum_relative_change_basis_points: 2500,
    maximum_absolute_change_pence: 2000,
  });
  assert.equal(confirmedPricePolicyFor(profile, "staging"), null);
});

test("seasonal price validation matches its sealed production closeout", () => {
  const identifier = "20261214023000_validate_mixed_seasonal_price_evidence";
  const filename = `${identifier}.sql`;
  const forward = path.join(SOURCE, filename);
  const rollback = path.join(ROOT, "supabase", "rollbacks", `${identifier}_rollback.sql`);
  const sha256 = "600865ef9789e3eddb64b4bdf30023a45b046f21649489388bd9c0cfe7c8ca8b";
  const pending = SEASONAL_PRICE_CLOSEOUT.repository_updates.find(({ field }) => field === "PENDING_MIGRATIONS.PRODUCTION").from;
  const historicalContract = {
    ...CONTRACTS.PRODUCTION,
    ledgerCount: SEASONAL_PRICE_CLOSEOUT.pre_state.ledger_count,
    ledgerFingerprint: SEASONAL_PRICE_CLOSEOUT.pre_state.ledger_fingerprint,
    pending,
  };
  const historicalFiles = fs.readdirSync(SOURCE).filter(file => file <= filename);
  const selection = derivePostApplyMigrationBinding("PRODUCTION", {
    pendingMigrations: pending,
    migrationFiles: historicalFiles,
  });
  assertDerivationMatchesContract(selection, historicalContract);
  assert.deepEqual(pending, [{ filename, sha256, preflight_required: true }]);
  assert.equal(pendingConfirmation(historicalContract), "2469d3830f75ab38");
  assert.equal(sha256File(forward), sha256);
  assert.equal(sha256File(rollback), "b39e27132d0e8d9e7cdeef8b6ea7d2b89c7fbc10bd15c2e17b0a1bc9a47fc5cd");
  assert.doesNotThrow(() => unwrapTransaction(fs.readFileSync(forward, "utf8"), filename));
  assert.doesNotThrow(() => unwrapTransaction(fs.readFileSync(rollback, "utf8"), path.basename(rollback)));
  const { selectedMigrationPreflightSql } = require("./lib/selected-migration-preflight");
  const preflight = selectedMigrationPreflightSql(pending[0], SOURCE);
  assert.match(preflight, /retailer_catalogue_parent_plans/);
  assert.match(preflight, /automation_review_execution_requests/);
  assert.equal(selection.pre_ledger_count, HB_CONFIRMED_PRICE_CLOSEOUT.post_state.ledger_count);
  assert.equal(selection.pre_ledger_fingerprint, HB_CONFIRMED_PRICE_CLOSEOUT.post_state.ledger_fingerprint);
  assert.deepEqual(repositoryCloseoutEvidence({
    derivation: selection, contract: historicalContract, projectRef: CONTRACTS.PRODUCTION.projectRef,
  }), SEASONAL_PRICE_CLOSEOUT);
  assert.deepEqual(SEASONAL_RECEIPT_CLOSEOUT.pre_state, SEASONAL_PRICE_CLOSEOUT.post_state);
  assert.equal(CONTRACTS.STAGING.excluded[filename], sha256);
  assert.ok(!migrationBinding("STAGING").versions.includes(identifier));
  assert.ok(!PENDING_MIGRATIONS.PRODUCTION.some(entry => entry.filename === filename));
  assert.equal(migrationBinding("PRODUCTION").versions.filter(version => version === identifier).length, 1);
});

test("seasonal receipt continuity matches its sealed production closeout", () => {
  const identifier = "20261214190000_enable_receipt_backed_seasonal_anchors";
  const filename = `${identifier}.sql`;
  const forward = path.join(SOURCE, filename);
  const rollback = path.join(ROOT, "supabase", "rollbacks", `${identifier}_rollback.sql`);
  const sha256 = "a141d8947fca14ee4c8731a47a2f4ad2b893f1fad7f90d326df1cace42a7b992";
  const pending = SEASONAL_RECEIPT_CLOSEOUT.repository_updates.find(({ field }) => field === "PENDING_MIGRATIONS.PRODUCTION").from;
  const historicalContract = {
    ...CONTRACTS.PRODUCTION,
    ledgerCount: SEASONAL_RECEIPT_CLOSEOUT.pre_state.ledger_count,
    ledgerFingerprint: SEASONAL_RECEIPT_CLOSEOUT.pre_state.ledger_fingerprint,
    pending,
  };
  const historicalFiles = fs.readdirSync(SOURCE).filter(file => file <= filename);
  const selection = derivePostApplyMigrationBinding("PRODUCTION", {
    pendingMigrations: pending,
    migrationFiles: historicalFiles,
  });
  assertDerivationMatchesContract(selection, historicalContract);
  assert.deepEqual(pending, [{ filename, sha256, preflight_required: true }]);
  assert.equal(pendingConfirmation(historicalContract), "a48c51d766391d8a");
  assert.equal(sha256File(forward), sha256);
  assert.equal(sha256File(rollback), "55d19b32911849fb9f1fcc98bc33c689951b064db2e36cb441cb45c5566b26ab");
  assert.doesNotThrow(() => unwrapTransaction(fs.readFileSync(forward, "utf8"), filename));
  assert.doesNotThrow(() => unwrapTransaction(fs.readFileSync(rollback, "utf8"), path.basename(rollback)));
  const { selectedMigrationPreflightSql } = require("./lib/selected-migration-preflight");
  const preflight = selectedMigrationPreflightSql(pending[0], SOURCE);
  assert.match(preflight, /retailer_catalogue_parent_plans/);
  assert.match(preflight, /automation_review_execution_requests/);
  assert.equal(selection.pre_ledger_count, SEASONAL_PRICE_CLOSEOUT.post_state.ledger_count);
  assert.equal(selection.pre_ledger_fingerprint, SEASONAL_PRICE_CLOSEOUT.post_state.ledger_fingerprint);
  assert.deepEqual(repositoryCloseoutEvidence({
    derivation: selection, contract: historicalContract, projectRef: CONTRACTS.PRODUCTION.projectRef,
  }), SEASONAL_RECEIPT_CLOSEOUT);
  assert.deepEqual(PPLABS_OBSERVATIONS_CLOSEOUT.pre_state, SEASONAL_RECEIPT_CLOSEOUT.post_state);
  assert.equal(CONTRACTS.STAGING.excluded[filename], sha256);
  assert.ok(!migrationBinding("STAGING").versions.includes(identifier));
  assert.ok(!PENDING_MIGRATIONS.PRODUCTION.some(entry => entry.filename === filename));
  assert.equal(migrationBinding("PRODUCTION").versions.filter(version => version === identifier).length, 1);
});

test("H&B confirmed-price registration matches its sealed production closeout", () => {
  const filename = `${HB_CONFIRMED_PRICE}.sql`;
  const forward = path.join(SOURCE, filename);
  const rollback = path.join(ROOT, "supabase", "rollbacks", `${HB_CONFIRMED_PRICE}_rollback.sql`);
  const forwardSha = "35a45b872082c7544efd6f9fcc370f3466489e37faefd3b0f85f268d2b91c4b8";
  const pending = HB_CONFIRMED_PRICE_CLOSEOUT.repository_updates.find(({ field }) => field === "PENDING_MIGRATIONS.PRODUCTION").from;
  const historicalContract = {
    ...CONTRACTS.PRODUCTION,
    ledgerCount: HB_CONFIRMED_PRICE_CLOSEOUT.pre_state.ledger_count,
    ledgerFingerprint: HB_CONFIRMED_PRICE_CLOSEOUT.pre_state.ledger_fingerprint,
    pending,
  };
  const historicalFiles = fs.readdirSync(SOURCE).filter(file => file <= filename);
  const selection = derivePostApplyMigrationBinding("PRODUCTION", {
    pendingMigrations: pending,
    migrationFiles: historicalFiles,
  });
  assertDerivationMatchesContract(selection, historicalContract);
  assert.deepEqual(pending, [{ filename, sha256: forwardSha, preflight_required: true }]);
  assert.equal(pendingConfirmation(historicalContract), "8462c73407018553");
  assert.equal(sha256File(forward), forwardSha);
  assert.equal(sha256File(rollback), "137ecd3e5964f6dd5fceb8bd285f9c46daad038ffc05f8f07a4efcb5622c9bc8");
  assert.doesNotThrow(() => unwrapTransaction(fs.readFileSync(forward, "utf8"), filename));
  assert.doesNotThrow(() => unwrapTransaction(fs.readFileSync(rollback, "utf8"), path.basename(rollback)));
  const { selectedMigrationPreflightSql } = require("./lib/selected-migration-preflight");
  const preflight = selectedMigrationPreflightSql(pending[0], SOURCE);
  assert.match(preflight, /retailer_catalogue_parent_plans/);
  assert.match(preflight, /automation_review_execution_requests/);
  assert.equal(selection.pre_ledger_count, HB_OBSERVATIONS_CLOSEOUT.post_state.ledger_count);
  assert.equal(selection.pre_ledger_fingerprint, HB_OBSERVATIONS_CLOSEOUT.post_state.ledger_fingerprint);
  assert.deepEqual(repositoryCloseoutEvidence({
    derivation: selection, contract: historicalContract, projectRef: CONTRACTS.PRODUCTION.projectRef,
  }), HB_CONFIRMED_PRICE_CLOSEOUT);
  assert.deepEqual(SEASONAL_PRICE_CLOSEOUT.pre_state, HB_CONFIRMED_PRICE_CLOSEOUT.post_state);
  assert.equal(CONTRACTS.STAGING.excluded[filename], forwardSha);
  assert.ok(!migrationBinding("STAGING").versions.includes(HB_CONFIRMED_PRICE));
  assert.ok(!PENDING_MIGRATIONS.PRODUCTION.some(entry => entry.filename === filename));
  assert.equal(migrationBinding("PRODUCTION").versions.filter(version => version === HB_CONFIRMED_PRICE).length, 1);
});

test("H&B observation selection matches the sealed production closeout", () => {
  const filename = `${HB_OBSERVATIONS}.sql`;
  const forward = path.join(SOURCE, filename);
  const rollback = path.join(ROOT, "supabase", "rollbacks", `${HB_OBSERVATIONS}_rollback.sql`);
  const forwardSha = "7051a48e01c53c1a31de75616a621300412e3b7ac92524aead2ac4c989cc1554";
  const pending = HB_OBSERVATIONS_CLOSEOUT.repository_updates.find(({ field }) => field === "PENDING_MIGRATIONS.PRODUCTION").from;
  const historicalContract = {
    ...CONTRACTS.PRODUCTION,
    ledgerCount: HB_OBSERVATIONS_CLOSEOUT.pre_state.ledger_count,
    ledgerFingerprint: HB_OBSERVATIONS_CLOSEOUT.pre_state.ledger_fingerprint,
    pending,
  };
  // The publisher file sorts later than observations and was applied first.
  const historicalFiles = fs.readdirSync(SOURCE).filter(file => file <= PUBLISHER_CLOSEOUT.consumed_pending.ordered_filenames[0]);
  const selection = derivePostApplyMigrationBinding("PRODUCTION", {
    pendingMigrations: pending,
    migrationFiles: historicalFiles,
  });
  assertDerivationMatchesContract(selection, historicalContract);
  assert.deepEqual(pending, [{ filename, sha256: forwardSha }]);
  assert.equal(pendingConfirmation(historicalContract), "06a49709eed02fbe");
  assert.equal(sha256File(forward), forwardSha);
  assert.equal(sha256File(rollback), "6602bc0435dc7c7290c7cafb70023affca16f5617ce795bead4fa6b35bf2c42a");
  assert.doesNotThrow(() => unwrapTransaction(fs.readFileSync(forward, "utf8"), filename));
  assert.doesNotThrow(() => unwrapTransaction(fs.readFileSync(rollback, "utf8"), path.basename(rollback)));
  assert.equal(selection.pre_ledger_count, PUBLISHER_CLOSEOUT.post_state.ledger_count);
  assert.equal(selection.pre_ledger_fingerprint, PUBLISHER_CLOSEOUT.post_state.ledger_fingerprint);
  assert.deepEqual(repositoryCloseoutEvidence({
    derivation: selection, contract: historicalContract, projectRef: CONTRACTS.PRODUCTION.projectRef,
  }), HB_OBSERVATIONS_CLOSEOUT);
  assert.deepEqual(HB_CONFIRMED_PRICE_CLOSEOUT.pre_state, HB_OBSERVATIONS_CLOSEOUT.post_state);
  assert.equal(CONTRACTS.STAGING.excluded[filename], forwardSha);
  assert.ok(!migrationBinding("STAGING").versions.includes(HB_OBSERVATIONS));
  assert.ok(!PENDING_MIGRATIONS.PRODUCTION.some(entry => entry.filename === filename));
  assert.equal(migrationBinding("PRODUCTION").versions.filter(version => version === HB_OBSERVATIONS).length, 1);
});

test("publisher evidence refresh matches the sealed production closeout", () => {
  const identifier = "20261213231000_refresh_unchanged_pending_review_evidence";
  const filename = `${identifier}.sql`;
  const digest = "d1e82ccd754202eee87f6aa4960af20788ee2e74c71a63d893ba9ab1be576be3";
  const pending = PUBLISHER_CLOSEOUT.repository_updates.find(({ field }) => field === "PENDING_MIGRATIONS.PRODUCTION").from;
  const historicalContract = {
    ...CONTRACTS.PRODUCTION,
    ledgerCount: PUBLISHER_CLOSEOUT.pre_state.ledger_count,
    ledgerFingerprint: PUBLISHER_CLOSEOUT.pre_state.ledger_fingerprint,
    pending,
  };
  // The H&B observations migration sorts earlier but follows this closeout.
  const historicalFiles = fs.readdirSync(SOURCE).filter(file =>
    file <= filename && file !== `${HB_OBSERVATIONS}.sql`);
  const historical = derivePostApplyMigrationBinding("PRODUCTION", {
    pendingMigrations: pending,
    migrationFiles: historicalFiles,
  });
  const closed = derivePostApplyMigrationBinding("PRODUCTION", {
    pendingMigrations: [],
    migrationFiles: historicalFiles,
  });
  assert.equal(closed.status, "ALREADY_CLOSED");
  assert.ok(!CONTRACTS.PRODUCTION.pending.some(entry => entry.filename === filename));
  assert.deepEqual(pending, [{ filename, sha256: digest }]);
  assert.equal(pendingConfirmation(historicalContract), "cd8d89b293f02f58");
  assert.deepEqual(repositoryCloseoutEvidence({
    derivation: historical, contract: historicalContract, projectRef: CONTRACTS.PRODUCTION.projectRef,
  }), PUBLISHER_CLOSEOUT);
  assert.equal(sha256File(path.join(ROOT, "supabase", "rollbacks", `${identifier}_rollback.sql`)),
    "d69bc8eb1452156e924133a54297aeda639a9a4fe0df0ab170af1778899d80b3");
  assert.equal(historical.pre_ledger_fingerprint, PPLABS_CLOSEOUT.post_state.ledger_fingerprint);
  assert.equal(closed.pre_ledger_count, PUBLISHER_CLOSEOUT.post_state.ledger_count);
  assert.equal(closed.pre_ledger_fingerprint, PUBLISHER_CLOSEOUT.post_state.ledger_fingerprint);
  assert.equal(CONTRACTS.STAGING.excluded[filename], digest);
  assert.ok(!migrationBinding("STAGING").versions.includes(identifier));
  assert.equal(migrationBinding("PRODUCTION").versions.filter(version => version === identifier).length, 1);
});

test("rehearsal cannot receive an apply confirmation", () => {
  const parsed = parseArgs([
    "--environment=STAGING",
    `--project-ref=${CONTRACTS.STAGING.projectRef}`,
    "--mode=rehearse",
  ]);
  assert.equal(parsed.confirm, null);
  assert.equal(parsed.mode, "rehearse");
});

test("pending confirmation is deterministic and environment-bound", () => {
  const contract = {
    pending: [
      { filename: "20260728100000_one.sql", sha256: "a".repeat(64) },
      { filename: "20260728110000_two.sql", sha256: "b".repeat(64) },
    ],
  };
  assert.match(pendingConfirmation(contract), /^[0-9a-f]{16}$/);
  assert.equal(
    pendingConfirmation(contract),
    pendingConfirmation(contract),
  );
});

test("pending ledger verification accepts an older version applied after newer ledger rows", () => {
  const ledger = [
    { version: "20260908100000", name: "older_pending" },
    { version: "20260908110000", name: "already_present" },
    { version: "20260908123000", name: "newer_pending" },
  ];
  assert.deepEqual(appliedPendingIdentifiers(ledger, ["20260908100000_older_pending", "20260908123000_newer_pending"]), ["20260908100000_older_pending", "20260908123000_newer_pending"]);
  assert.throws(() => appliedPendingIdentifiers(ledger, ["20260908100000_missing"]), /ledger sequence mismatch/);
});

test("transaction wrapper is required and removed", () => {
  assert.equal(unwrapTransaction("begin;\nselect 1;\ncommit;", "one.sql").trim(), "select 1;");
  assert.throws(() => unwrapTransaction("select 1;", "one.sql"), /explicit begin\/commit/);
  assert.throws(
    () => unwrapTransaction("begin; begin; select 1; commit; commit;", "one.sql"),
    /nested transaction/,
  );
});

test("real pending files satisfy the applicator and queue header correction preserves exact executable SQL", () => {
  const pendingFiles = new Set(Object.values(PENDING_MIGRATIONS).flat().map(row => row.filename));
  for (const filename of pendingFiles) {
    const sql = fs.readFileSync(path.join(SOURCE, filename), "utf8");
    assert.doesNotThrow(() => unwrapTransaction(sql, filename), filename);
  }
  const filename = "20261119150000_read_automation_review_queue_page.sql";
  const sql = fs.readFileSync(path.join(SOURCE, filename), "utf8").replaceAll("\r\n", "\n");
  const comment = "-- Additive admin read projection. Production apply requires owner approval.\n";
  assert.ok(sql.startsWith("begin;\n" + comment));
  assert.match(sql, /\ncommit;\s*$/);
  const beforeStop = comment + "begin;\n" + sql.slice(("begin;\n" + comment).length);
  assert.equal(crypto.createHash("sha256").update(beforeStop).digest("hex"),
    "76dfc9989d6c24a8b3905a1bc41e09759ccbdcd7c97809e3dd2999b2cf70adb8");
  assert.throws(() => unwrapTransaction(beforeStop, filename), /explicit begin\/commit wrapper/);
  assert.equal(sql.replace(comment, ""), beforeStop.replace(comment, ""));
  assert.equal(unwrapTransaction(sql, filename).slice(comment.length),
    unwrapTransaction(beforeStop.slice(comment.length), filename));
});

test("planned-close migration uses the real applicator without changing approved SQL", () => {
  const filename = "20261107190000_extend_never_approved_planned_control_close.sql";
  const sql = fs.readFileSync(path.join(SOURCE, filename), "utf8");
  const comments = "-- Preparation only. Separate owner authorization is required for deployment and\n"
    + "-- for a fresh, exact parent/state close. This migration closes no existing plan.\n";
  assert.ok(sql.startsWith("begin;\n" + comments));
  const original = comments + "begin;\n" + sql.slice(("begin;\n" + comments).length);
  assert.equal(crypto.createHash("sha256").update(original).digest("hex"),
    "f6d0bf7724ae6fe2e2f1e4e3df2bcdb89c50a4edf765dc4858f65741915eb69d");
  assert.throws(() => unwrapTransaction(original, filename), /explicit begin\/commit/);
  const body = unwrapTransaction(sql, filename);
  assert.equal(body.slice(comments.length), unwrapTransaction(original.slice(comments.length), filename));
  assert.equal((sql.match(/^begin;$/gmi) || []).length, 1);
  assert.equal((sql.match(/^commit;$/gmi) || []).length, 1);
  assert.doesNotMatch(body, /\b(?:begin|commit|rollback)\s*;/i);
  assert.equal(crypto.createHash("sha256").update(sql).digest("hex"),
    CONTRACTS.STAGING.excluded[filename]);
});

test("catalogue deltas default to zero and allow only exact declared table changes", () => {
  const before = { products: "10", product_variants: "20", retailer_products: "30", offers: "40", price_history: "50" };
  assert.deepEqual(expectedCatalogueCounts(before, [{}]), before);
  assert.deepEqual(expectedCatalogueCounts(before, [{ expectedCatalogueDeltas: { product_variants: 1 } }]), {
    ...before,
    product_variants: "21",
  });
  assert.throws(() => expectedCatalogueCounts(before, [{ expectedCatalogueDeltas: { unknown: 1 } }]), /invalid expected/);
  assert.throws(() => expectedCatalogueCounts(before, [{ expectedCatalogueDeltas: { offers: 0.5 } }]), /invalid expected/);
});

test("selected migration paths require the shared verified PostgreSQL TLS helper", () => {
  for (const file of ["apply-selected-migrations.js", "supabase-migration-selector.js"]) {
    const source = fs.readFileSync(require.resolve(`./${file}`), "utf8");
    assert.match(source, /postgresClientConfig\(\{/);
    assert.doesNotMatch(source, /rejectUnauthorized\s*:\s*false/);
  }
});

test("historical closed production derives immutable ALREADY_CLOSED without advancing the ledger", () => {
  const contract = { ...CONTRACTS.PRODUCTION, ledgerCount: 260,
    ledgerFingerprint: "17a00891dff4e0a4f53050a018594fd505aa0aabc02b5281580b42895d7fd61e", pending: [] };
  const derivation = derivePostApplyMigrationBinding("PRODUCTION", { sourceDir: historicalSource, pendingMigrations: [] });
  assert.equal(derivation.status, "ALREADY_CLOSED");
  assert.equal(derivation.pending_count, 0);
  assert.equal(derivation.pre_ledger_count, 260);
  assert.equal(derivation.post_ledger_count, 260);
  assert.equal(derivation.pre_ledger_fingerprint,
    "17a00891dff4e0a4f53050a018594fd505aa0aabc02b5281580b42895d7fd61e");
  assert.equal(derivation.post_ledger_fingerprint, derivation.pre_ledger_fingerprint);
  assert.deepEqual(derivation.pre_identifiers, derivation.post_identifiers);
  assert.ok(Object.isFrozen(derivation));
  assert.ok(Object.isFrozen(derivation.post_identifiers));
  assertDerivationMatchesContract(derivation, contract);

  const closeout = repositoryCloseoutForAttempt({
    mode: "apply",
    committed: true,
    derivation,
    contract,
    projectRef: CONTRACTS.PRODUCTION.projectRef,
    remoteLedger: ledgerRows(derivation.post_identifiers),
  });
  assert.equal(closeout.closeout_status, "ALREADY_CLOSED");
  assert.equal(closeout.evidence, null);
  assert.equal(writeRepositoryCloseoutEvidenceIfRequired(closeout), null);
});

test("historical production pending migration deterministically derives ledger 260", () => {
  const derivation = derivePostApplyMigrationBinding("PRODUCTION", {
    sourceDir: historicalSource,
    pendingMigrations: HISTORICAL_PENDING,
  });
  assert.equal(derivation.status, "CLOSEOUT_REQUIRED");
  assert.equal(derivation.pre_ledger_count, 259);
  assert.equal(derivation.pre_ledger_fingerprint,
    "d21a4044df80270db476bd264a9a4da19e90fe15310b2b918487ce4c480978af");
  assert.equal(derivation.pending_count, 1);
  assert.deepEqual(derivation.consumed_pending, [{
    ...HISTORICAL_PENDING[0],
    identifier: HISTORICAL_PENDING[0].filename.slice(0, -4),
  }]);
  assert.equal(derivation.post_ledger_count, 260);
  assert.equal(derivation.post_ledger_fingerprint,
    "17a00891dff4e0a4f53050a018594fd505aa0aabc02b5281580b42895d7fd61e");
});

test("historical URL receipt preserves CURRENT263 and sealed URL and withdrawal histories", () => {
  const current=derivePostApplyMigrationBinding("PRODUCTION", {
    migrationFiles: PRODUCTION_263_FILES, pendingMigrations: [],
  });
  assert.equal(current.status,"ALREADY_CLOSED");
  assert.equal(current.pending_count,0);
  assert.equal(current.pre_ledger_count,263);
  assert.equal(current.post_ledger_count,263);
  assertDerivationMatchesContract(current,{ ...CONTRACTS.PRODUCTION, ledgerCount:263, ledgerFingerprint:"f8526c3c082662124c678ab26208fc80c54705fd36fb5edee2f9441896fde19c", pending: [] });
  const receipt = JSON.parse(fs.readFileSync(path.join(ROOT,
    "docs/retailer-automation/evidence/HB-AFFILIATE-URL-PRODUCTION-263-CLOSEOUT-2026-11-11.json"), "utf8"));
  assert.equal(receipt.kind,CLOSEOUT_KIND);
  assert.equal(receipt.project_ref,CONTRACTS.PRODUCTION.projectRef);
  assert.deepEqual(receipt.post_state,{
    ledger_count:263,
    ledger_fingerprint:"f8526c3c082662124c678ab26208fc80c54705fd36fb5edee2f9441896fde19c",
  });
  assert.deepEqual(receipt.consumed_pending.ordered_filenames,[REVIEWED_URL_PENDING.filename]);
  assert.deepEqual(receipt.consumed_pending.ordered_sha256,[REVIEWED_URL_PENDING.sha256]);
  const sealedUrl = derivePostApplyMigrationBinding("PRODUCTION",{
    migrationFiles: PRODUCTION_263_FILES, pendingMigrations:[REVIEWED_URL_PENDING],
  });
  assert.equal(sealedUrl.pre_ledger_count,receipt.pre_state.ledger_count);
  assert.equal(sealedUrl.pre_ledger_fingerprint,receipt.pre_state.ledger_fingerprint);
  assert.equal(sealedUrl.post_ledger_count,receipt.post_state.ledger_count);
  assert.equal(sealedUrl.post_ledger_fingerprint,receipt.post_state.ledger_fingerprint);
  const derivation = derivePostApplyMigrationBinding("PRODUCTION",{
    migrationFiles: PRODUCTION_263_FILES.filter(name =>
      name !== REVIEWED_URL_PENDING.filename),
    pendingMigrations:[WITHDRAWAL_PENDING],
  });
  assert.equal(derivation.status, "CLOSEOUT_REQUIRED");
  assert.equal(derivation.pending_count, 1);
  assert.deepEqual(derivation.consumed_pending.map(row=>row.filename), ["20261109120000_add_owner_withdrawal_terminal_preflight.sql"]);
  assert.deepEqual(CONTRACTS.PRODUCTION.pending, PENDING_MIGRATIONS.PRODUCTION);
  assert.equal(derivation.pre_ledger_count, 261);
  assert.equal(derivation.post_ledger_count, 262);
  assert.equal(derivation.pre_ledger_fingerprint, "755319fa4f9636e50cf8606e7a0b143945aa8bdd92c2183681e5285aecb4660a");
  assert.equal(derivation.post_ledger_fingerprint, "209719c865f07c9e77006d01f7ae526aa47461b9a0bd5154071b4f29052c8333");
  assert.equal(derivation.post_identifiers.length, derivation.pre_identifiers.length+1);
  assert.ok(Object.isFrozen(derivation.post_identifiers));
  assertDerivationMatchesContract(derivation, {...CONTRACTS.PRODUCTION,
    ledgerCount:261,ledgerFingerprint:"755319fa4f9636e50cf8606e7a0b143945aa8bdd92c2183681e5285aecb4660a",
    pending:[WITHDRAWAL_PENDING]});
});

test("closeout derivation rejects duplicate, unordered, missing and SHA-drifted pending files", () => {
  assert.throws(
    () => derivePostApplyMigrationBinding("PRODUCTION", {
      sourceDir: SOURCE,
      pendingMigrations: [HISTORICAL_PENDING[0], HISTORICAL_PENDING[0]],
    }),
    /duplicate pending migration filename/,
  );
  assert.throws(
    () => derivePostApplyMigrationBinding("PRODUCTION", {
      sourceDir: SOURCE,
      pendingMigrations: [REVIEWED_URL_PENDING, WITHDRAWAL_PENDING],
    }),
    /not in deterministic order/,
  );
  assert.throws(
    () => derivePostApplyMigrationBinding("PRODUCTION", {
      sourceDir: SOURCE,
      pendingMigrations: [{
        filename: "20990101000000_missing_pending_migration.sql",
        sha256: "0".repeat(64),
      }],
    }),
    /missing from inventory/,
  );
  assert.throws(
    () => derivePostApplyMigrationBinding("PRODUCTION", {
      sourceDir: SOURCE,
      pendingMigrations: [{ ...HISTORICAL_PENDING[0], sha256: "0".repeat(64) }],
    }),
    /SHA-256 mismatch/,
  );
});

test("missing pending bytes fail even when the filename is present in the supplied inventory", () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "selected-migration-closeout-"));
  try {
    const filename = "20990101000000_missing_pending_migration.sql";
    assert.throws(
      () => derivePostApplyMigrationBinding("PRODUCTION", {
        sourceDir: directory,
        migrationFiles: [filename],
        pendingMigrations: [{ filename, sha256: "0".repeat(64) }],
      }),
      /expected pending migration is missing/,
    );
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test("post-apply readback rejects count, fingerprint, identity, partial and extra-ledger drift", () => {
  const derivation = derivePostApplyMigrationBinding("STAGING");
  const exact = ledgerRows(derivation.post_identifiers);
  const readback = validatePostApplyReadback(derivation, exact);
  assert.equal(readback.ledger_count, 130);
  assert.equal(readback.ledger_fingerprint, derivation.post_ledger_fingerprint);
  assert.deepEqual(readback.applied,
    derivation.consumed_pending.map(({ identifier }) => identifier));

  assert.throws(
    () => validatePostApplyReadback(derivation, exact.slice(0, -1)),
    /ledger count mismatch/,
  );
  assert.throws(
    () => validatePostApplyReadback(derivation, exact, "0".repeat(64)),
    /ledger fingerprint mismatch/,
  );
  const { identifier: pendingIdentifier } = derivation.consumed_pending.at(-1);
  const wrongIdentity = exact.map((row) => (
    `${row.version}_${row.name}` === pendingIdentifier
      ? { ...row, name: "wrong_pending_identity" }
      : row
  ));
  assert.throws(
    () => validatePostApplyReadback(derivation, wrongIdentity),
    /applied migration identity sequence mismatch/,
  );
  const historicalBatch = derivePostApplyMigrationBinding("PRODUCTION", {
    migrationFiles: PRODUCTION_263_FILES,
    pendingMigrations: [WITHDRAWAL_PENDING, REVIEWED_URL_PENDING],
  });
  const partial = ledgerRows([
    ...historicalBatch.pre_identifiers,
    historicalBatch.consumed_pending[0].identifier,
  ].sort());
  assert.throws(
    () => validatePostApplyReadback(historicalBatch, partial),
    /ledger count mismatch/,
  );
  const extra = [...exact, { version: "20990101000000", name: "extra_remote_migration" }];
  assert.throws(
    () => validatePostApplyReadback(derivation, extra),
    /ledger count mismatch/,
  );
});

test("rehearsed and failed attempts never produce repository closeout evidence", () => {
  const derivation = derivePostApplyMigrationBinding("STAGING");
  const shared = {
    derivation,
    contract: CONTRACTS.STAGING,
    projectRef: CONTRACTS.STAGING.projectRef,
  };
  assert.deepEqual(repositoryCloseoutForAttempt({
    ...shared,
    mode: "rehearse",
    committed: false,
  }), {
    closeout_status: "NOT_REQUIRED_REHEARSAL",
    evidence: null,
    readback: null,
  });
  assert.deepEqual(repositoryCloseoutForAttempt({
    ...shared,
    mode: "apply",
    committed: false,
  }), {
    closeout_status: "NOT_GENERATED",
    evidence: null,
    readback: null,
  });
});

test("exact committed readback emits deterministic operator-only CLOSEOUT_REQUIRED evidence", () => {
  const derivation = derivePostApplyMigrationBinding("STAGING");
  const closeout = repositoryCloseoutForAttempt({
    mode: "apply",
    committed: true,
    derivation,
    contract: CONTRACTS.STAGING,
    projectRef: CONTRACTS.STAGING.projectRef,
    remoteLedger: ledgerRows(derivation.post_identifiers),
  });
  assert.equal(closeout.closeout_status, "CLOSEOUT_REQUIRED");
  assert.equal(closeout.evidence.kind, CLOSEOUT_KIND);
  assert.equal(closeout.evidence.schema_version, 1);
  assert.equal(closeout.evidence.database_writes.migration_apply_count, 3);
  assert.deepEqual(closeout.evidence.repository_updates.map(({ field }) => field), [
    "PENDING_MIGRATIONS.STAGING",
    "CONTRACTS.STAGING.ledgerCount",
    "CONTRACTS.STAGING.ledgerFingerprint",
  ]);
  assert.deepEqual(closeout.evidence.repository_updates[0].to, []);
  assert.equal(closeout.evidence.post_state.ledger_count, 130);
  assert.equal(closeout.evidence.post_state.ledger_fingerprint,
    "d9a52eb2f1990ea0800d93d5ee597c56ae0322ae230958ac7a40d2123ce8fb7a");
  assert.doesNotMatch(JSON.stringify(closeout.evidence), /password|credential|connection|string|begin;|commit;/i);

  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "selected-migration-evidence-"));
  try {
    const output = writeRepositoryCloseoutEvidence(closeout.evidence, directory);
    assert.equal(path.dirname(output), directory);
    assert.deepEqual(JSON.parse(fs.readFileSync(output, "utf8")), closeout.evidence);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test("verify-selected-migrations exposes only CURRENT or exact POST_APPLY_VERIFIED states", () => {
  const source = fs.readFileSync(require.resolve("./verify-selected-migrations"), "utf8");
  assert.match(source, /database_state:[\s\S]*"CURRENT"[\s\S]*"POST_APPLY_VERIFIED"/);
  assert.match(source, /repository_closeout: closeout\.closeout_status/);
  assert.match(source, /derivePostApplyMigrationBinding\(options\.environment\)/);
  assert.doesNotMatch(source, /APPROXIMATE|accept.*either|allowed.*ledger/i);
});

test("owner withdrawal closeout preserves both SQL seals and consumes the reviewed pending selection", () => {
  const old = "20261109100000_add_owner_catalogue_withdrawal_lifecycle.sql";
  const original = "a9cb6d18c60dda40dbc10322e23971f929e929a4344761e8f97328677b04e29b";
  const { sha256File } = require("./lib/environment-migrations");
  assert.equal(sha256File(path.join(SOURCE,old)),original);
  assert.equal(CONTRACTS.PRODUCTION.excluded[old],original);
  assert.ok(!CONTRACTS.PRODUCTION.pending.some(entry => entry.filename === WITHDRAWAL_PENDING.filename));
  assert.equal(WITHDRAWAL_PENDING.preflight_required,true);
  assert.equal(pendingConfirmation({pending:[WITHDRAWAL_PENDING]}),"79c7b8609789562c");
  assert.notEqual(pendingConfirmation(CONTRACTS.PRODUCTION),"527587a55780f61f");
});

test("preflight verifier is an explicit read-only mode; apply and unrecognized arguments are rejected", () => {
  const verifier = require("./verify-selected-migrations");
  const args=["--environment=PRODUCTION",`--project-ref=${CONTRACTS.PRODUCTION.projectRef}`];
  assert.equal(verifier.parseArgs(args).mode,"postflight");
  assert.equal(verifier.parseArgs([...args,"--mode=preflight"]).mode,"preflight");
  assert.throws(()=>verifier.parseArgs([...args,"--mode=apply"]),/mode must/);
  assert.throws(()=>verifier.parseArgs([...args,"--confirm=anything"]),/invalid argument/);
});

test("preflight and applicator share exactly the sealed migration SELECT, with structured blockers", async () => {
  const { selectedMigrationPreflightSql, verifySelectedMigrationPreflight } = require("./lib/selected-migration-preflight");
  const [pplabs] = PPLABS_PENDING;
  const source = fs.readFileSync(path.join(SOURCE, pplabs.filename), "utf8").replaceAll("\r\n", "\n");
  const pplabsPredicate = source.split("-- SELECTED_MIGRATION_PREFLIGHT_BEGIN")[1].split("-- SELECTED_MIGRATION_PREFLIGHT_END")[0].trim();
  assert.equal(selectedMigrationPreflightSql(pplabs, SOURCE),
    `SELECT blockers FROM (\n${pplabsPredicate.replace(/\bINTO v_selected_preflight_blockers\b/g, "").slice(0, -1)}\n) AS selected_preflight(blockers);`);
  const pending=[WITHDRAWAL_PENDING];
  const query=selectedMigrationPreflightSql(pending[0],SOURCE);
  const sql=fs.readFileSync(path.join(SOURCE,pending[0].filename),"utf8").replaceAll("\r\n","\n");
  const embedded=sql.split("-- SELECTED_MIGRATION_PREFLIGHT_BEGIN")[1].split("-- SELECTED_MIGRATION_PREFLIGHT_END")[0].trim();
  assert.equal(query,`SELECT blockers FROM (\n${embedded.replace(/\binto v_selected_preflight_blockers\b/g,"").slice(0,-1)}\n) AS selected_preflight(blockers);`);
  assert.doesNotMatch(query,/\b(insert|update|delete|execute|grant|alter|create)\b/i);
  assert.doesNotMatch(query,/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/);
  const seen=[];
  const result=await verifySelectedMigrationPreflight({query:async text=>{seen.push(text);return {rows:[{blockers:[]}]};}},pending,SOURCE);
  assert.deepEqual(seen,[query]); assert.equal(result[0].result,"PASS");
  const blocker={kind:"execution_request",id:"unresolved",status:"FAILED"};
  await assert.rejects(verifySelectedMigrationPreflight({query:async()=>({rows:[{blockers:[blocker]}]})},pending,SOURCE),error=>error.code==="OWNER_WITHDRAWAL_PENDING_CONTROL" && error.blockers[0]===blocker);
  for(const rows of [[],[{blockers:null}],[{blockers:[]},{blockers:[]}]]) {
    await assert.rejects(verifySelectedMigrationPreflight({query:async()=>({rows})},pending,SOURCE),/evidence missing/);
  }
});

test("required preflight rejects unsealed SQL and missing, duplicate or reordered markers", () => {
  const { selectedMigrationPreflightSql } = require("./lib/selected-migration-preflight");
  const pending=WITHDRAWAL_PENDING;
  assert.throws(()=>selectedMigrationPreflightSql({...pending,sha256:"0".repeat(64)},SOURCE),/hash mismatch/);
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),"selected-preflight-test-"));
  try {
    for(const sql of ["with x as (select 1) select 1;", "-- SELECTED_MIGRATION_PREFLIGHT_END\n-- SELECTED_MIGRATION_PREFLIGHT_BEGIN", "-- SELECTED_MIGRATION_PREFLIGHT_BEGIN\n-- SELECTED_MIGRATION_PREFLIGHT_BEGIN\n-- SELECTED_MIGRATION_PREFLIGHT_END", "-- SELECTED_MIGRATION_PREFLIGHT_BEGIN\nwith x as (select 1) select 1;\n-- SELECTED_MIGRATION_PREFLIGHT_END"]){
      fs.writeFileSync(path.join(directory,pending.filename),sql);
      const sha256=crypto.createHash("sha256").update(sql).digest("hex");
      assert.throws(()=>selectedMigrationPreflightSql({...pending,sha256},directory),/markers|one sealed SELECT/);
    }
  } finally { fs.rmSync(directory,{recursive:true,force:true}); }
});

test("historical GTIN receipt closes CURRENT264 and preserves the exact sealed 263-to-264 selection", () => {
  const receipt = JSON.parse(fs.readFileSync(path.join(ROOT,
    "docs/retailer-automation/evidence/REVIEWED-GTIN-PRODUCTION-264-CLOSEOUT-2026-11-12.json"), "utf8"));
  const migrationFiles = fs.readdirSync(SOURCE).filter(name => name <= receipt.consumed_pending.ordered_filenames[0]);
  const historicalContract = { ...CONTRACTS.PRODUCTION, ledgerCount: 264,
    ledgerFingerprint: "63b783c65666e95231ec613abf403fead03c474eaa8149cc89739c992c3e8cda", pending: [] };
  const current = derivePostApplyMigrationBinding("PRODUCTION", { migrationFiles, pendingMigrations: [] });
  assert.equal(current.status, "ALREADY_CLOSED");
  assert.equal(current.pending_count, 0);
  assert.equal(current.pre_ledger_count, 264);
  assertDerivationMatchesContract(current, historicalContract);
  assert.deepEqual(receipt.post_state, {ledger_count:264, ledger_fingerprint:"63b783c65666e95231ec613abf403fead03c474eaa8149cc89739c992c3e8cda"});
  const pending = [{filename:receipt.consumed_pending.ordered_filenames[0], sha256:receipt.consumed_pending.ordered_sha256[0]}];
  const historical = derivePostApplyMigrationBinding("PRODUCTION", {migrationFiles,pendingMigrations:pending});
  assert.equal(historical.pre_ledger_count, receipt.pre_state.ledger_count);
  assert.equal(historical.pre_ledger_fingerprint, receipt.pre_state.ledger_fingerprint);
  assert.equal(historical.post_ledger_count, receipt.post_state.ledger_count);
  assert.equal(historical.post_ledger_fingerprint, receipt.post_state.ledger_fingerprint);
  assert.deepEqual(historical.consumed_pending.map(row=>row.filename), receipt.consumed_pending.ordered_filenames);
  assert.equal(pendingConfirmation({pending}), "edb9bca49f59d030");
  const closed = repositoryCloseoutForAttempt({mode:"apply",committed:true,derivation:current,
    contract:historicalContract,projectRef:CONTRACTS.PRODUCTION.projectRef,
    remoteLedger:ledgerRows(current.post_identifiers)});
  assert.equal(closed.closeout_status, "ALREADY_CLOSED");
  assert.equal(closed.evidence, null);
});

test("authoritative H&B migration receipt closes CURRENT268 and retains exact 265-to-268 selection", () => {
  const receipt = JSON.parse(fs.readFileSync(path.join(ROOT,
    "docs/retailer-automation/evidence/HB-SHARED-AUTOMATION-PRODUCTION-268-CLOSEOUT-2026-11-17.json"), "utf8"));
  const migrationFiles=fs.readdirSync(SOURCE).filter(file=>file<"20261119150000_read_automation_review_queue_page.sql");
  const historicalContract={...CONTRACTS.PRODUCTION,ledgerCount:receipt.post_state.ledger_count,ledgerFingerprint:receipt.post_state.ledger_fingerprint,pending:[]};
  const current = derivePostApplyMigrationBinding("PRODUCTION",{pendingMigrations:[],migrationFiles});
  assert.equal(current.status, "ALREADY_CLOSED");
  assert.equal(current.pending_count, 0);
  assertDerivationMatchesContract(current, historicalContract);
  assert.equal(current.post_ledger_count, receipt.post_state.ledger_count);
  assert.equal(current.post_ledger_fingerprint, receipt.post_state.ledger_fingerprint);
  const pending = receipt.consumed_pending.ordered_filenames.map((filename,index) => ({filename,sha256:receipt.consumed_pending.ordered_sha256[index]}));
  const historical = derivePostApplyMigrationBinding("PRODUCTION", {pendingMigrations:pending,migrationFiles});
  assert.equal(historical.pre_ledger_count, receipt.pre_state.ledger_count);
  assert.equal(historical.pre_ledger_fingerprint, receipt.pre_state.ledger_fingerprint);
  assert.equal(historical.post_ledger_count, receipt.post_state.ledger_count);
  assert.equal(historical.post_ledger_fingerprint, receipt.post_state.ledger_fingerprint);
  assert.equal(pendingConfirmation({pending}), "ed9d98dc585147eb");
  const closed = repositoryCloseoutForAttempt({mode:"apply",committed:true,derivation:current,
    contract:historicalContract,projectRef:CONTRACTS.PRODUCTION.projectRef,
    remoteLedger:ledgerRows(current.post_identifiers)});
  assert.equal(closed.closeout_status, "ALREADY_CLOSED");
  assert.equal(closed.evidence, null);
});

test("queue reader receipt closes CURRENT269 while preserving the exact historical 268-to-269 selection", () => {
  const receipt=JSON.parse(fs.readFileSync(path.join(ROOT,"docs/retailer-automation/evidence/PR556-QUEUE-READER-PRODUCTION-269-CLOSEOUT-2026-11-19.json"),"utf8"));
  const current=derivePostApplyMigrationBinding("PRODUCTION",{pendingMigrations:[],migrationFiles:fs.readdirSync(SOURCE).filter(file=>file<="20261119150000_read_automation_review_queue_page.sql")});
  assert.equal(current.status,"ALREADY_CLOSED");assert.equal(current.pending_count,0);
  assertDerivationMatchesContract(current,{...CONTRACTS.PRODUCTION,ledgerCount:receipt.post_state.ledger_count,ledgerFingerprint:receipt.post_state.ledger_fingerprint,pending:[]});
  assert.equal(current.post_ledger_count,receipt.post_state.ledger_count);
  assert.equal(current.post_ledger_fingerprint,receipt.post_state.ledger_fingerprint);
  const pending=receipt.consumed_pending.ordered_filenames.map((filename,index)=>({filename,sha256:receipt.consumed_pending.ordered_sha256[index]}));
  const historical=derivePostApplyMigrationBinding("PRODUCTION",{pendingMigrations:pending,migrationFiles:fs.readdirSync(SOURCE).filter(file=>file<=pending[0].filename)});
  assert.equal(historical.pre_ledger_count,receipt.pre_state.ledger_count);
  assert.equal(historical.pre_ledger_fingerprint,receipt.pre_state.ledger_fingerprint);
  assert.equal(historical.post_ledger_count,receipt.post_state.ledger_count);
  assert.equal(historical.post_ledger_fingerprint,receipt.post_state.ledger_fingerprint);
  assert.equal(pendingConfirmation({pending}),"f637da643c74cd7e");
});

test("Catalog Health receipt closes CURRENT270 and preserves the exact historical269-to270 selection", () => {
  const { migrationBinding, sha256File } = require("./lib/environment-migrations");
  const receipt = JSON.parse(fs.readFileSync(path.join(ROOT,"docs/retailer-automation/evidence/PR560-CATALOG-HEALTH-PRODUCTION-270-CLOSEOUT-2026-11-20.json"),"utf8"));
  const filename = receipt.consumed_pending.ordered_filenames[0];
  assert.equal(receipt.consumed_pending.count, 1);
  assert.equal(receipt.consumed_pending.ordered_sha256[0], sha256File(path.join(SOURCE, filename)));
  const sql = fs.readFileSync(path.join(SOURCE, filename), "utf8");
  assert.match(sql, /^BEGIN;\r?\n/); assert.match(sql, /COMMIT;\s*$/);
  assert.doesNotThrow(() => unwrapTransaction(sql, filename));
  const historicalFiles = fs.readdirSync(SOURCE).filter(file => file <= filename);
  assert.ok(!PENDING_MIGRATIONS.PRODUCTION.some(entry => entry.filename === filename));
  const current = derivePostApplyMigrationBinding("PRODUCTION", { pendingMigrations: [], migrationFiles: historicalFiles });
  assert.equal(current.status, "ALREADY_CLOSED"); assert.equal(current.pending_count, 0);
  assertDerivationMatchesContract(current, { ...CONTRACTS.PRODUCTION, ledgerCount:receipt.post_state.ledger_count, ledgerFingerprint:receipt.post_state.ledger_fingerprint, pending: [] });
  assert.equal(current.post_ledger_count, receipt.post_state.ledger_count);
  assert.equal(current.post_ledger_fingerprint, receipt.post_state.ledger_fingerprint);
  const historical = derivePostApplyMigrationBinding("PRODUCTION", {pendingMigrations:[{filename,sha256:receipt.consumed_pending.ordered_sha256[0]}],migrationFiles:historicalFiles});
  assert.equal(historical.pre_ledger_count, receipt.pre_state.ledger_count);
  assert.equal(historical.pre_ledger_fingerprint, receipt.pre_state.ledger_fingerprint);
  assert.equal(historical.post_ledger_count, receipt.post_state.ledger_count);
  assert.equal(historical.post_ledger_fingerprint, receipt.post_state.ledger_fingerprint);
  assert.equal(migrationBinding("PRODUCTION").fingerprint, CONTRACTS.PRODUCTION.ledgerFingerprint);
  assert.equal(CONTRACTS.STAGING.excluded[filename], receipt.consumed_pending.ordered_sha256[0]);
  assert.equal(migrationBinding("STAGING").versions.length, 127);
});


test("historical shared contract receipt preserves the exact consumed270-to273 release", () => {
  const receipt=JSON.parse(fs.readFileSync(path.join(ROOT,"docs/retailer-automation/evidence/SHARED-IMPORT-CONTRACTS-PRODUCTION-273-CLOSEOUT-2026-11-27.json"),"utf8"));
  const pending=receipt.consumed_pending.ordered_filenames.map((filename,i)=>({filename,sha256:receipt.consumed_pending.ordered_sha256[i]}));
  assert.equal(pending.length,3);
  for(const p of pending)assert.equal(require("./lib/environment-migrations").sha256File(path.join(SOURCE,p.filename)),p.sha256);
  const migrationFiles=fs.readdirSync(SOURCE).filter(file=>file<=pending.at(-1).filename);
  const historicalContract={...CONTRACTS.PRODUCTION,ledgerCount:receipt.post_state.ledger_count,ledgerFingerprint:receipt.post_state.ledger_fingerprint,pending:[]};
  const current=derivePostApplyMigrationBinding("PRODUCTION",{pendingMigrations:[],migrationFiles});
  const historical=derivePostApplyMigrationBinding("PRODUCTION",{pendingMigrations:pending,migrationFiles});
  assert.equal(current.status,"ALREADY_CLOSED");assert.equal(current.pending_count,0);assert.equal(current.pre_ledger_count,273);
  assertDerivationMatchesContract(current,historicalContract);
  assert.equal(historical.pre_ledger_count,receipt.pre_state.ledger_count);assert.equal(historical.pre_ledger_fingerprint,receipt.pre_state.ledger_fingerprint);
  assert.equal(historical.post_ledger_count,receipt.post_state.ledger_count);assert.equal(historical.post_ledger_fingerprint,receipt.post_state.ledger_fingerprint);
  assert.deepEqual(historical.consumed_pending.map(x=>x.sha256),receipt.consumed_pending.ordered_sha256);
  const closed=repositoryCloseoutForAttempt({mode:"apply",committed:true,derivation:current,contract:historicalContract,projectRef:historicalContract.projectRef,remoteLedger:ledgerRows(current.post_identifiers)});
  assert.equal(closed.closeout_status,"ALREADY_CLOSED");assert.equal(closed.evidence,null);
});

test("production PPLabs observations match the applied 285 to 286 receipt", () => {
  const contract = CONTRACTS.PRODUCTION;
  const identifier = "20261215002400_enable_pplabs_scheduled_price_observations";
  const filename = `${identifier}.sql`;
  const sha256 = "ff3da99effe07d51e64deb7c5936e01729d0a254b2b208cc52a0e7506dc274bf";
  const pending = PPLABS_OBSERVATIONS_CLOSEOUT.repository_updates
    .find(({ field }) => field === "PENDING_MIGRATIONS.PRODUCTION").from;
  assert.deepEqual(pending, [{ filename, sha256, preflight_required: true }]);
  const historicalContract = {
    ...contract,
    ledgerCount: PPLABS_OBSERVATIONS_CLOSEOUT.pre_state.ledger_count,
    ledgerFingerprint: PPLABS_OBSERVATIONS_CLOSEOUT.pre_state.ledger_fingerprint,
    pending,
  };
  const derivation = derivePostApplyMigrationBinding("PRODUCTION", {
    pendingMigrations: pending,
    migrationFiles: fs.readdirSync(SOURCE).filter(file =>
      file <= filename && file !== SIX_PACK_OBSERVATION_FILENAME),
  });
  assert.equal(pendingConfirmation(historicalContract), "7cfaeeb6a2b8ccfb");
  assert.equal(derivation.pending_count, 1);
  assertDerivationMatchesContract(derivation, historicalContract);
  assert.deepEqual(repositoryCloseoutEvidence({
    derivation, contract: historicalContract, projectRef: contract.projectRef,
  }), PPLABS_OBSERVATIONS_CLOSEOUT);
  const preflight = selectedMigrationPreflightSql(pending[0], SOURCE);
  assert.match(preflight, /WHERE retailer_id = 17/);
  assert.match(preflight, /automation_review_execution_requests/);
  assert.doesNotMatch(preflight, /INTO v_selected_preflight_blockers|INSERT INTO public\.price_observation_producers/i);
  const rollback = path.join(ROOT, "supabase", "rollbacks", `${identifier}_rollback.sql`);
  assert.equal(sha256File(rollback), "af55c907b70506509bc78ba6a2c4c0b5d827b32454bf168364c6fb486afd9420");
  assert.deepEqual(GLADIATOR_SEASONAL_CLOSEOUT.pre_state, PPLABS_OBSERVATIONS_CLOSEOUT.post_state);
  assert.ok(!contract.pending.some(entry => entry.filename === filename));
  assert.equal(migrationBinding("PRODUCTION").versions.filter(version => version === identifier).length, 1);
  assert.equal(CONTRACTS.STAGING.excluded[filename], sha256);
  assert.ok(!migrationBinding("STAGING").versions.includes(identifier));
});

const WHEY_OKAY_SEASONAL_FILENAME = "20261215021500_enable_whey_okay_seasonal_price_evidence.sql";

test("production Gladiator seasonal evidence matches the applied 286 to 287 receipt", () => {
  const contract = CONTRACTS.PRODUCTION;
  const identifier = "20261215043000_enable_gladiator_seasonal_price_evidence";
  const filename = `${identifier}.sql`;
  const sha256 = "5ba3ec6fb9ab7c99e63fc48d214753fc90a4cd3c1949cb5472602d1f8fd1267a";
  const pending = GLADIATOR_SEASONAL_CLOSEOUT.repository_updates
    .find(({ field }) => field === "PENDING_MIGRATIONS.PRODUCTION").from;
  assert.deepEqual(pending, [{ filename, sha256, preflight_required: true }]);
  const historicalContract = {
    ...contract,
    ledgerCount: GLADIATOR_SEASONAL_CLOSEOUT.pre_state.ledger_count,
    ledgerFingerprint: GLADIATOR_SEASONAL_CLOSEOUT.pre_state.ledger_fingerprint,
    pending,
  };
  assert.equal(pendingConfirmation(historicalContract), "f9fb437312d3d096");
  const derivation = derivePostApplyMigrationBinding("PRODUCTION", {
    pendingMigrations: pending,
    migrationFiles: fs.readdirSync(SOURCE).filter(file =>
      file <= filename && file !== WHEY_OKAY_SEASONAL_FILENAME && file !== SIX_PACK_OBSERVATION_FILENAME),
  });
  assertDerivationMatchesContract(derivation, historicalContract);
  assert.equal(derivation.status, "CLOSEOUT_REQUIRED");
  assert.deepEqual(repositoryCloseoutEvidence({
    derivation, contract: historicalContract, projectRef: contract.projectRef,
  }), GLADIATOR_SEASONAL_CLOSEOUT);
  const preflight = selectedMigrationPreflightSql(pending[0], SOURCE);
  assert.match(preflight, /retailer_catalogue_parent_plans WHERE retailer_id=15/);
  assert.match(preflight, /automation_review_execution_requests WHERE retailer_id=15/);
  assert.match(preflight, /approved_import_plans WHERE retailer_id=15/);
  assert.doesNotMatch(preflight, /INTO v_selected_preflight_blockers|INSERT INTO public\.price_observation_producers/i);
  const rollback = path.join(ROOT, "supabase", "rollbacks", `${identifier}_rollback.sql`);
  assert.equal(sha256File(rollback), "8511ba004e02aaddcd58eefb6dd274f3522e032564c9f08a28df3e4ef057a603");
  assert.deepEqual(WHEY_OKAY_SEASONAL_CLOSEOUT.pre_state, GLADIATOR_SEASONAL_CLOSEOUT.post_state);
  assert.ok(!contract.pending.some(entry => entry.filename === filename));
  assert.equal(migrationBinding("PRODUCTION").versions.filter(version => version === identifier).length, 1);
  assert.equal(CONTRACTS.STAGING.excluded[filename], sha256);
  assert.ok(!migrationBinding("STAGING").versions.includes(identifier));
});

test("production Whey Okay seasonal evidence matches the applied 287 to 288 receipt", () => {
  const contract = CONTRACTS.PRODUCTION;
  const filename = WHEY_OKAY_SEASONAL_FILENAME;
  const identifier = filename.slice(0, -4);
  const sha256 = "110c5f6b7173ce0c8eed52eaebc081ae3534b8d9af541459a9dce8ea8ca490aa";
  const pending = WHEY_OKAY_SEASONAL_CLOSEOUT.repository_updates
    .find(({ field }) => field === "PENDING_MIGRATIONS.PRODUCTION").from;
  assert.deepEqual(pending, [{ filename, sha256, preflight_required: true }]);
  const historicalContract = {
    ...contract,
    ledgerCount: WHEY_OKAY_SEASONAL_CLOSEOUT.pre_state.ledger_count,
    ledgerFingerprint: WHEY_OKAY_SEASONAL_CLOSEOUT.pre_state.ledger_fingerprint,
    pending,
  };
  assert.equal(pendingConfirmation(historicalContract), "b4955254460632b8");
  const gladiatorFilename = GLADIATOR_SEASONAL_CLOSEOUT.consumed_pending.ordered_filenames[0];
  const derivation = derivePostApplyMigrationBinding("PRODUCTION", {
    pendingMigrations: pending,
    migrationFiles: fs.readdirSync(SOURCE).filter(file =>
      file <= gladiatorFilename && file !== SIX_PACK_OBSERVATION_FILENAME),
  });
  assertDerivationMatchesContract(derivation, historicalContract);
  assert.equal(derivation.pre_ledger_count, 287);
  assert.equal(derivation.pre_ledger_fingerprint, GLADIATOR_SEASONAL_CLOSEOUT.post_state.ledger_fingerprint);
  assert.equal(derivation.post_ledger_count, 288);
  assert.equal(derivation.post_ledger_fingerprint, "4a8a82a49c8f9bb08240803a3bf1556d420abb9ea32fba6ca4e25c81afcf2076");
  assert.equal(derivation.status, "CLOSEOUT_REQUIRED");
  assert.deepEqual(repositoryCloseoutEvidence({
    derivation, contract: historicalContract, projectRef: contract.projectRef,
  }), WHEY_OKAY_SEASONAL_CLOSEOUT);
  assert.ok(!contract.pending.some(entry => entry.filename === filename));
  assert.equal(migrationBinding("PRODUCTION").versions.filter(version => version === identifier).length, 1);
  assert.equal(migrationBinding("STAGING").versions.length, 127);
  assert.ok(!migrationBinding("STAGING").versions.includes(identifier));
  assert.equal(CONTRACTS.STAGING.excluded[filename], sha256);
  const preflight = selectedMigrationPreflightSql(pending[0], SOURCE);
  assert.match(preflight, /automation_review_execution_requests WHERE retailer_id = 3/);
  assert.doesNotMatch(preflight, /INTO v_selected_preflight_blockers|UPDATE public\.price_observation_producers/i);
  const rollback = path.join(ROOT, "supabase", "rollbacks", `${identifier}_rollback.sql`);
  assert.equal(sha256File(rollback), "f2dbfbfe6c868205999f0c5782a45bf306a19875bf5b9f233d2f5696ee397f8d");
});

test("production 6 Pack observations match the applied 288 to 289 receipt", () => {
  const contract = CONTRACTS.PRODUCTION;
  const filename = SIX_PACK_OBSERVATION_FILENAME;
  const identifier = filename.slice(0, -4);
  const sha256 = "9be5e29aeecdb554e632509d6e320a753aca905dae6dc7cfbb99e77cd562bf04";
  const pending = SIX_PACK_OBSERVATION_CLOSEOUT.repository_updates
    .find(({ field }) => field === "PENDING_MIGRATIONS.PRODUCTION").from;
  assert.deepEqual(pending, [{ filename, sha256, preflight_required: true }]);
  const historicalContract = {
    ...contract,
    ledgerCount: SIX_PACK_OBSERVATION_CLOSEOUT.pre_state.ledger_count,
    ledgerFingerprint: SIX_PACK_OBSERVATION_CLOSEOUT.pre_state.ledger_fingerprint,
    pending,
  };
  assert.equal(pendingConfirmation(historicalContract), "543c8ad31b77ed64");
  const gladiatorFilename = GLADIATOR_SEASONAL_CLOSEOUT.consumed_pending.ordered_filenames[0];
  const derivation = derivePostApplyMigrationBinding("PRODUCTION", {
    pendingMigrations: pending,
    migrationFiles: fs.readdirSync(SOURCE).filter(file => file <= gladiatorFilename),
  });
  assertDerivationMatchesContract(derivation, historicalContract);
  assert.equal(derivation.status, "CLOSEOUT_REQUIRED");
  assert.equal(derivation.pre_ledger_count, WHEY_OKAY_SEASONAL_CLOSEOUT.post_state.ledger_count);
  assert.equal(derivation.pre_ledger_fingerprint, WHEY_OKAY_SEASONAL_CLOSEOUT.post_state.ledger_fingerprint);
  assert.equal(derivation.post_ledger_count, 289);
  assert.equal(derivation.post_ledger_fingerprint, "b6fecd0cf9ceb435e85b28a92b830b947fdf9ebbf73637dc79fa8e36fef0e332");
  assert.deepEqual(repositoryCloseoutEvidence({
    derivation, contract: historicalContract, projectRef: contract.projectRef,
  }), SIX_PACK_OBSERVATION_CLOSEOUT);
  assert.ok(!contract.pending.some(entry => entry.filename === filename));
  assert.equal(migrationBinding("PRODUCTION").versions.filter(version => version === identifier).length, 1);
  assert.equal(migrationBinding("STAGING").versions.length, 127);
  assert.ok(!migrationBinding("STAGING").versions.includes(identifier));
  assert.equal(CONTRACTS.STAGING.excluded[filename], sha256);
  const preflight = selectedMigrationPreflightSql(pending[0], SOURCE);
  assert.match(preflight, /retailer_catalogue_parent_plans WHERE retailer_id = 11/);
  assert.match(preflight, /automation_review_execution_requests WHERE retailer_id = 11/);
  assert.match(preflight, /approved_import_plans WHERE retailer_id = 11/);
  assert.doesNotMatch(preflight, /INTO v_selected_preflight_blockers|INSERT INTO public\.price_observation_producers/i);
  const rollback = path.join(ROOT, "supabase", "rollbacks", `${identifier}_rollback.sql`);
  assert.equal(sha256File(rollback), "7f788a28bc3297d4fbeaa9c20eb1ce5c624c7b6c3a7cb035c8ced646d8c761fb");
});

test("the mixed executor repair matches the exact staging-only receipt and is no longer pending", () => {
  const contract = CONTRACTS.STAGING;
  const identifier = "20261216103000_restore_staging_mixed_batch_executor_target";
  const filename = `${identifier}.sql`;
  const sha256 = "bffdcfc805a050ab54454d1ff712aecac67c8119573af956c9427cf70349b8f0";
  const historicalPending = STAGING_EXECUTOR_CLOSEOUT.repository_updates[0].from;
  assert.deepEqual(historicalPending, [{ filename, sha256, preflight_required: true }]);
  assert.equal(sha256File(path.join(SOURCE, filename)), sha256);
  const historicalContract = {
    ...contract,
    pending: historicalPending,
    ledgerCount: STAGING_EXECUTOR_CLOSEOUT.pre_state.ledger_count,
    ledgerFingerprint: STAGING_EXECUTOR_CLOSEOUT.pre_state.ledger_fingerprint,
  };
  assert.equal(pendingConfirmation(historicalContract), "68d0966518532136");
  const restored = new Set(contract.pending.map(entry => entry.filename));
  const derivation = derivePostApplyMigrationBinding("STAGING", {
    pendingMigrations: historicalPending,
    migrationFiles: fs.readdirSync(SOURCE).filter(file => !restored.has(file) &&
      file !== "20261218182500_align_staging_reviewed_v3_container_count.sql" &&
      file !== "20261218205000_align_staging_reviewed_v3_mass_servings.sql" &&
      file !== "20261219074000_align_staging_reviewed_v3_per_item_pack_size.sql" &&
      file !== "20261219081000_align_staging_reviewed_v3_sachet_count.sql" &&
      file !== "20261219093000_unify_reviewed_v3_sellable_dimensions.sql"),
  });
  assertDerivationMatchesContract(derivation, historicalContract);
  assert.equal(derivation.status, "CLOSEOUT_REQUIRED");
  assert.equal(derivation.pre_ledger_count, 121);
  assert.equal(derivation.pre_ledger_fingerprint, "9333b901bb0ad6799cef3b89bc17d49086738fc9181e6e6cd7cee0148788da6c");
  assert.deepEqual(derivation.consumed_pending.map(({ filename }) => filename), [filename]);
  assert.equal(derivation.post_ledger_count, 122);
  assert.equal(derivation.post_ledger_fingerprint, "813b440539c519338ed0c390b71048b9dfe4dfda41632fa695cdb7ea71b55d67");
  assert.deepEqual(repositoryCloseoutEvidence({
    derivation, contract: historicalContract, projectRef: historicalContract.projectRef,
  }), STAGING_EXECUTOR_CLOSEOUT);
  const staging = derivePostApplyMigrationBinding("STAGING");
  assertDerivationMatchesContract(staging, contract);
  assert.equal(staging.pre_ledger_count, STAGING_EXECUTOR_CLOSEOUT.post_state.ledger_count + 5);
  assert.equal(staging.pre_identifiers.filter(value => value === identifier).length, 1);
  assert.ok(!restored.has(filename));
  const preflight = selectedMigrationPreflightSql(historicalPending[0], SOURCE);
  assert.match(preflight, /EXECUTOR_LINEAGE/);
  assert.match(preflight, /automation_review_execution_requests/);
  assert.doesNotMatch(preflight, /INTO v_selected_preflight_blockers|LOCK TABLE|CREATE OR REPLACE/i);
  assert.equal(
    sha256File(path.join(ROOT, "supabase", "rollbacks", `${identifier}_rollback.sql`)),
    "aa2380335846b5811c74ed4e1f5b0ad7c9fa2caa9a8560049f87c21215fc0e43",
  );
  const production = derivePostApplyMigrationBinding("PRODUCTION");
  assertDerivationMatchesContract(production, CONTRACTS.PRODUCTION);
  assert.equal(CONTRACTS.PRODUCTION.excluded[filename], sha256);
  assert.ok(!migrationBinding("PRODUCTION").versions.includes(identifier));
});

test("expired suffix close matches the applied 289 to 290 production receipt", () => {
  const identifier = "20261217204407_extend_partial_unapproved_suffix_close";
  const filename = `${identifier}.sql`;
  const sha256 = "1b9ca383b38514b0f9eb7d6bd7b12b66cdf5d0bebeee4616c5f75b494c00ae9f";
  const contract = CONTRACTS.PRODUCTION;
  const pending = EXPIRED_SUFFIX_CLOSEOUT.repository_updates
    .find(({ field }) => field === "PENDING_MIGRATIONS.PRODUCTION").from;
  assert.deepEqual(pending, [{ filename, sha256 }]);
  assert.equal(sha256File(path.join(SOURCE, filename)), sha256);
  const historicalContract = {
    ...contract,
    ledgerCount: EXPIRED_SUFFIX_CLOSEOUT.pre_state.ledger_count,
    ledgerFingerprint: EXPIRED_SUFFIX_CLOSEOUT.pre_state.ledger_fingerprint,
    pending,
  };
  assert.equal(pendingConfirmation(historicalContract), "ca7a1ca41508c90b");
  const derivation = derivePostApplyMigrationBinding("PRODUCTION", {
    pendingMigrations: pending,
    migrationFiles: fs.readdirSync(SOURCE).filter(file => file <= filename),
  });
  assertDerivationMatchesContract(derivation, historicalContract);
  assert.equal(derivation.status, "CLOSEOUT_REQUIRED");
  assert.equal(derivation.pre_ledger_count, SIX_PACK_OBSERVATION_CLOSEOUT.post_state.ledger_count);
  assert.equal(derivation.pre_ledger_fingerprint, SIX_PACK_OBSERVATION_CLOSEOUT.post_state.ledger_fingerprint);
  assert.equal(derivation.post_ledger_count, 290);
  assert.equal(derivation.post_ledger_fingerprint, "c52b037e0d79938d4f2370223624ea2f36d3feb21f10bd1bc81f142818094eec");
  assert.deepEqual(repositoryCloseoutEvidence({
    derivation, contract: historicalContract, projectRef: contract.projectRef,
  }), EXPIRED_SUFFIX_CLOSEOUT);
  const closed = derivePostApplyMigrationBinding("PRODUCTION", {
    pendingMigrations: [],
    migrationFiles: fs.readdirSync(SOURCE).filter(file => file <= filename),
  });
  assert.equal(closed.status, "ALREADY_CLOSED");
  assert.equal(closed.post_ledger_count, EXPIRED_SUFFIX_CLOSEOUT.post_state.ledger_count);
  assert.equal(closed.post_ledger_fingerprint, EXPIRED_SUFFIX_CLOSEOUT.post_state.ledger_fingerprint);
  assert.equal(migrationBinding("PRODUCTION").versions.filter(version => version === identifier).length, 1);
  assert.equal(migrationBinding("STAGING").versions.length, 127);
  assert.equal(CONTRACTS.STAGING.excluded[filename], sha256);
  assert.ok(!migrationBinding("STAGING").versions.includes(identifier));
  assert.equal(
    sha256File(path.join(ROOT, "supabase", "rollbacks", `${identifier}_rollback.sql`)),
    "b6c137965b49ec7f4af9faa996c1b5421557c08bf0f08098571e4178a84bccd8",
  );
});

test("shared V3 dimensions match the exact production receipt and cannot be selected again", () => {
  const receipt = require("../docs/retailer-automation/evidence/REVIEWED-V3-DIMENSIONS-PRODUCTION-291-CLOSEOUT-2026-12-19.json");
  const contract = CONTRACTS.PRODUCTION;
  const selected = receipt.repository_updates.find(update => update.field === "PENDING_MIGRATIONS.PRODUCTION").from;
  const historical = {
    ...contract,
    ledgerCount: receipt.pre_state.ledger_count,
    ledgerFingerprint: receipt.pre_state.ledger_fingerprint,
    pending: selected,
  };
  const derivation = derivePostApplyMigrationBinding("PRODUCTION", {
    pendingMigrations: selected,
    migrationFiles: fs.readdirSync(SOURCE).filter(file => file <= selected[0].filename),
  });
  assertDerivationMatchesContract(derivation, historical);
  assert.equal(pendingConfirmation(historical), "1878dc8bc78323d2");
  assert.deepEqual(repositoryCloseoutEvidence({ derivation, contract: historical, projectRef: contract.projectRef }), receipt);
  const current = derivePostApplyMigrationBinding("PRODUCTION");
  assertDerivationMatchesContract(current, contract);
  assert.equal(current.status, "ALREADY_CLOSED");
  assert.equal(current.pending_count, 0);
});
