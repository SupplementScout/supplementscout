const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { fingerprint } = require("./lib/retailer-offer-sync/artifacts");
const {
  buildReviewedContract,
  loadReviewedManifest,
  validateReviewedManifest,
} = require("./lib/reviewed-variant-nutrition");
const {
  parseArgs,
} = require("./reviewed-variant-nutrition");

function manifest() {
  const after = {
    net_weight_g: 1000,
    serving_count_verified: 40,
    serving_size_g: 25,
    protein_per_serving_g: 21,
    creatine_per_serving_g: null,
    product_format: "powder",
    unit_pricing_verified: true,
    nutrition_verified: true,
    source_url: "https://manufacturer.example/protein",
    source_type: "manufacturer_product_page",
    evidence: "Manufacturer confirms the exact package, serving size and protein value.",
  };
  const changes = [{
    product_id: "10",
    expected_product_name: "Example Protein",
    variant_id: "100",
    expected_variant_key: "vanilla-1000g",
    expected_display_name: "Vanilla / 1kg",
    before_nutrition_override: {},
    after_nutrition_override: after,
    source_url: after.source_url,
    evidence: after.evidence,
  }];
  return {
    schema_version: 1,
    kind: "reviewed-product-variant-nutrition-manifest-v1",
    status: "REVIEWED",
    authorized_by: "user-approved-nutrition-enrichment",
    authorized_at: "2026-07-26T18:00:00.000Z",
    source_policy: "Manufacturer product pages are authoritative.",
    reviewed_scope_hash: fingerprint(changes),
    changes,
  };
}

test("reviewed manifest validates exact schema and scope hash", () => {
  assert.equal(validateReviewedManifest(manifest()).status, "REVIEWED");
  const drift = structuredClone(manifest());
  drift.changes[0].after_nutrition_override.protein_per_serving_g = 20;
  assert.throws(() => validateReviewedManifest(drift), /scope hash mismatch/);
  const extra = structuredClone(manifest());
  extra.unreviewed = true;
  assert.throws(() => validateReviewedManifest(extra), /keys mismatch/);
});

test("reviewed manifest file is byte hash locked", () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "nutrition-review-"));
  const file = path.join(directory, "manifest.json");
  const bytes = `${JSON.stringify(manifest(), null, 2)}\n`;
  fs.writeFileSync(file, bytes);
  const sha = crypto.createHash("sha256").update(bytes).digest("hex");
  assert.equal(loadReviewedManifest(file, sha).sha256, sha);
  assert.throws(() => loadReviewedManifest(file, "0".repeat(64)), /SHA-256 mismatch/);
});

test("environment-specific contracts bind manifest, scope and authorization", () => {
  const value = manifest();
  const bytes = `${JSON.stringify(value, null, 2)}\n`;
  const reviewed = {
    manifest: value,
    sha256: crypto.createHash("sha256").update(bytes).digest("hex"),
  };
  const contract = buildReviewedContract({
    reviewed,
    targetEnvironment: "STAGING",
    authorizationId: "nutrition-batch-1-staging",
  });
  assert.equal(contract.reviewed_scope_hash, value.reviewed_scope_hash);
  assert.equal(contract.reviewed_manifest_sha256, reviewed.sha256);
  assert.equal(
    contract.reviewed_contract_hash,
    fingerprint(Object.fromEntries(
      Object.entries(contract).filter(([key]) => key !== "reviewed_contract_hash"),
    )),
  );
});

test("target-specific IDs cannot alter any reviewed nutrition evidence", () => {
  const value = manifest();
  const reviewed = {
    manifest: value,
    sha256: "a".repeat(64),
  };
  const targetChanges = value.changes.map((row) => ({
    ...row,
    product_id: "20",
    variant_id: "200",
  }));
  const contract = buildReviewedContract({
    reviewed,
    targetEnvironment: "STAGING",
    authorizationId: "nutrition-batch-1-staging",
    targetChanges,
  });
  assert.equal(contract.changes[0].product_id, "20");
  assert.equal(contract.changes[0].variant_id, "200");
  assert.equal(contract.reviewed_scope_hash, fingerprint(targetChanges));

  const evidenceDrift = structuredClone(targetChanges);
  evidenceDrift[0].after_nutrition_override.protein_per_serving_g = 19;
  assert.throws(
    () => buildReviewedContract({
      reviewed,
      targetEnvironment: "STAGING",
      authorizationId: "nutrition-batch-1-staging",
      targetChanges: evidenceDrift,
    }),
    /changed after_nutrition_override/,
  );
});

test("CLI is closed and requires every immutable binding", () => {
  assert.deepEqual(
    parseArgs([
      "--target=staging",
      "--mode=dry-run",
      "--manifest=data/verified/example.json",
      `--manifest-sha256=${"a".repeat(64)}`,
      "--authorization-id=nutrition-batch-1-staging",
    ]).target,
    "staging",
  );
  assert.throws(() => parseArgs(["--target=staging", "--mode=dry-run"]));
  assert.throws(() => parseArgs([
    "--target=production",
    "--mode=unsafe",
    "--manifest=x",
    "--manifest-sha256=x",
    "--authorization-id=x",
  ]));
});

test("physical-count nutrition extension preserves unrelated override fields and exact peer evidence", () => {
  const asManifest = after => {
    const result = manifest();
    const row = result.changes[0];
    row.before_nutrition_override = { curated_marker: true };
    row.after_nutrition_override = {
      ...row.before_nutrition_override, unit_count: 120, unit_type: "capsule", serving_count_verified: 60, units_per_serving: 2,
      reviewed_physical_count: { source_url: row.source_url, evidence: row.evidence, evidence_sha256: "c".repeat(64),
        retailer_bindings: [{ mapping_id: "2", identity_sha256: "d".repeat(64), evidence_sha256: "e".repeat(64) }] },
      ...after,
    };
    result.reviewed_scope_hash = fingerprint(result.changes);
    return result;
  };
  assert.equal(validateReviewedManifest(asManifest()).status, "REVIEWED");
  assert.throws(() => validateReviewedManifest(asManifest({ unit_count: 60 })), /counts disagree/);
  assert.throws(() => validateReviewedManifest(asManifest({ unit_count: null })), /invalid physical count/);
  assert.throws(() => validateReviewedManifest(asManifest({ curated_marker: false })), /overwrite/);
  assert.throws(() => validateReviewedManifest(asManifest({ net_weight_g: 120 })), /overwrite/);
  const duplicate = asManifest();
  const peers = duplicate.changes[0].after_nutrition_override.reviewed_physical_count.retailer_bindings;
  peers.push(peers[0]);
  duplicate.reviewed_scope_hash = fingerprint(duplicate.changes);
  assert.throws(() => validateReviewedManifest(duplicate), /duplicate retailer binding/);
});

test("V2 and V4 preserve native Shopify physical count separately from structural size", () => {
  const { collectCanonicalVariantEvidence } = require("./import-products");
  for (const contractVersion of ["2", "4"]) {
    const row = { size: "60", size_unit: "servings", product_format: "capsule", external_options: '{"Size":"120 Caps"}', unit_count: "120", unit_type: "capsule" };
    const evidence = collectCanonicalVariantEvidence(row, { contractVersion });
    assert.deepEqual([evidence.size.value, evidence.size.unit, evidence.unitCount, evidence.unitType], ["60","servings","120","capsules"]);
    assert.equal(row.external_options, '{"Size":"120 Caps"}');
    assert.throws(() => collectCanonicalVariantEvidence({ ...row, unit_count: "60" }, { contractVersion }), /physical unit count/);
    assert.throws(() => collectCanonicalVariantEvidence({ ...row, unit_count: "" }, { contractVersion }), /invalid physical unit count/);
    assert.throws(() => collectCanonicalVariantEvidence({ ...row, unit_count: "", unit_type: "" }, { contractVersion }), /invalid size evidence/);
    const powder = collectCanonicalVariantEvidence({ size: "1200", size_unit: "g", product_format: "powder",
      external_options: '{"Size":"1.2kg"}' }, { contractVersion });
    assert.equal(String(powder.size.value), "1200");
    assert.equal(powder.unitCount, undefined);
  }
});
