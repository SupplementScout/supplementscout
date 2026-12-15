// Retain the original version of the historical sealed source fixtures.
const legacyMembershipPath = require.resolve("../config/retailers/ebay-approved-membership.json");
require.cache[legacyMembershipPath] = { id: legacyMembershipPath, filename: legacyMembershipPath, loaded: true, exports: require("./fixtures/ebay-membership-v1.json") };
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const {
  assertCommercialProposedState,
  buildManifestRows,
  buildOutput,
  currentReviewStateRows,
  operationForReview,
  parseArgs,
  proposedStateForReview,
  verifySourceArtifact,
} = require("./automation-review-reconciliation-dry-run");
const { sha256 } = require("./lib/automation-review-publisher");
const {
  bindSource: bindSharedRetailerSource,
  buildManifestRows: buildFitHouseManifestRows,
  buildOutput: buildFitHouseOutput,
  buildSourceContract: buildFitHouseSourceContract,
  loadAndValidateSource: loadFitHouseSource,
  profileFor,
  verifySourceContract: verifyFitHouseSourceContract,
} = require("./shared-retailer-automation-review-source");

const SOURCE = Object.freeze({
  run: "33409588643",
  artifact: "9764693519",
  commit: "57e9ecd5554b82d714d3b563f2ba322841fa1ef7",
  artifactDigest: "0e0f4bb7e6fbd068d1b3dc5aa263632445c8b112328170cd1a8c8d947d14ed88",
  artifactContent: "a7e47e3fea7938ceebd50e15fcca6813b54ba8865a885489f48a3401092abffc",
  reviewScope: "63067cd5432f9fc37898a32c38ce5348353648f262eb801ed6948095a04d2572",
});

test("eBay reconciliation publishes the exact final state for every commercial review operation", () => {
  const values = { price: "19.50", shipping_cost: "0.00", total_price: "19.50", in_stock: true, url: "https://example.test/affiliate/exact-listing" };
  const artifact = { plans: [{ resolved_plan: { offer: { action: "update", values } } }] };
  for (const action of ["UPDATE_PRICE", "UPDATE_STOCK", "UPDATE_PRICE_AND_STOCK"]) {
    assert.deepEqual(proposedStateForReview({ offer_id: "test-offer", action }, artifact), { offer: values });
  }
  assert.deepEqual(proposedStateForReview({ offer_id: "test-offer", action: "IDENTITY_CONFLICT" }, artifact), {});
  assert.throws(() => proposedStateForReview({ offer_id: "test-offer", action: "UPDATE_PRICE_AND_STOCK" }, { plans: [] }), /Missing exact proposed state for commercial review/);
});

test("commercial reconciliation compares affiliate destinations semantically and preserves the protected plan URL", () => {
  const planUrl = "https://www.ebay.co.uk:444/itm/generic-listing?campid=1&mkevt=1&tag=alpha&tag=beta";
  const proposedState = { offer: { price: "19.50", shipping_cost: "0.00", total_price: "19.50", in_stock: true, url: planUrl } };
  const semantic = {
    price: "19.50",
    shipping: "0.00",
    total: "19.50",
    affiliate_ready: true,
    affiliate_url_returned: "https://www.ebay.co.uk:444/itm/generic-listing?tag=alpha&mkevt=1&amdata=technical&campid=1&tag=beta",
  };

  for (const operation of ["UPDATE_PRICE", "HARD_PRICE_ANOMALY", "UPDATE_PRICE_AND_STOCK"]) {
    assert.doesNotThrow(() => assertCommercialProposedState(semantic, proposedState, operation));
  }
  assert.equal(proposedState.offer.url, planUrl);

  for (const changedUrl of [
    "https://www.example.test:444/itm/generic-listing?campid=1&mkevt=1&tag=alpha&tag=beta",
    "https://www.ebay.co.uk:444/itm/other-listing?campid=1&mkevt=1&tag=alpha&tag=beta",
    "https://www.ebay.co.uk:444/itm/generic-listing?campid=2&mkevt=1&tag=alpha&tag=beta",
    "https://www.ebay.co.uk:444/itm/generic-listing?campid=1&mkevt=1&tag=alpha",
    "https://www.ebay.co.uk:444/itm/generic-listing?campid=1&mkevt=1&tag=alpha&tag=beta&extra=1",
    "http://www.ebay.co.uk:444/itm/generic-listing?campid=1&mkevt=1&tag=alpha&tag=beta",
    "https://www.ebay.co.uk:445/itm/generic-listing?campid=1&mkevt=1&tag=alpha&tag=beta",
  ]) {
    assert.throws(() => assertCommercialProposedState({ ...semantic, affiliate_url_returned: changedUrl }, proposedState, "generic-offer"), /proposed_state mismatch.*stock\/url/);
  }
  assert.throws(() => assertCommercialProposedState({ ...semantic, affiliate_url_returned: "not a url" }, proposedState, "generic-offer"), /proposed_state mismatch.*stock\/url/);
});

test("commercial manifest creation rejects meaningful affiliate URL drift before protected URL alignment", (t) => {
  for (const changedUrl of [
    "https://example.test/itm/external-2554?mkevt=1&var=variant",
    "https://www.ebay.co.uk/itm/other-listing?mkevt=1&var=variant",
    "https://www.ebay.co.uk/itm/external-2554?mkevt=1&var=other",
    "https://www.ebay.co.uk/itm/external-2554?mkevt=1",
    "https://www.ebay.co.uk/itm/external-2554?extra=1&mkevt=1&var=variant",
  ]) {
    const fixture = writeFixture();
    t.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
    const options = sourceOptions(fixture.directory);
    const source = { ...verifySourceArtifact(options), options };
    source.report.semantic_source_rows[0].affiliate_url_returned = changedUrl;
    assert.throws(() => buildManifestRows(source, activeRows(), activeRows()), /proposed_state mismatch.*stock\/url/);
  }
});

function sourceOptions(directory, extra = {}) {
  const contractSha = fileSha(path.join(directory, "production-dry-run-contract.json"));
  const reportSha = fileSha(path.join(directory, "production-dry-run.json"));
  return {
    sourceArtifactDir: directory,
    sourceZip: path.join(directory, "source.zip"),
    sourceRunId: SOURCE.run,
    sourceArtifactId: SOURCE.artifact,
    sourceCommitSha: SOURCE.commit,
    sourceArtifactDigest: SOURCE.artifactDigest,
    sourceContractSha256: contractSha,
    sourceReportSha256: reportSha,
    sourceArtifactContentSha256: SOURCE.artifactContent,
    sourceReviewScopeFingerprint: SOURCE.reviewScope,
    output: path.join(process.cwd(), "tmp", "automation-review-reconciliation-tests", `${Date.now()}-${Math.random()}.json`),
    ...extra,
  };
}

function writeFixture() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "review-reconciliation-source-"));
  const report = {
    result: "PASS_WITH_REVIEW",
    mode: "dry-run",
    commit_sha: SOURCE.commit,
    captured_at: "2026-08-31T15:38:44.505Z",
    approved_mapping_count: 237,
    executable_plan_count: 235,
    executed_plan_count: 0,
    review_row_count: 2,
    blocked_row_count: 0,
    execution_offer_ids: ["2748", ...Array.from({ length: 234 }, (_, index) => String(3000 + index))],
    review_rows: [
      { offer_id: "2554", action: "UPDATE_PRICE", review_type: "COMMERCIAL_CHANGE" },
      { offer_id: "2686", decision: "NOT_FOUND", blockers: ["SOURCE_READ_FAILED"], source_error: "SOURCE_READ_FAILED", review_type: "SOURCE_FAILURE" },
    ],
    blocked_rows: [],
    semantic_source_rows: [
      semantic("2554", "2739", { decision: "REVIEW", price: "29.23", returned_gtin: null, blockers: [], review_reasons: ["RETURNED_GTIN_UNPROVEN"] }),
      semantic("2686", "2872", { decision: "NOT_FOUND", price: null, source_error: "SOURCE_READ_FAILED", blockers: ["SOURCE_READ_FAILED"] }),
      semantic("2748", "2934", { decision: "PASS", price: "20.99" }),
    ],
    source_row_fingerprints: [
      { offer_id: "2554", mapping_id: "2739", semantic_fingerprint: "2".repeat(64), scope: "REVIEW" },
      { offer_id: "2686", mapping_id: "2872", semantic_fingerprint: "3".repeat(64), scope: "REVIEW" },
      { offer_id: "2748", mapping_id: "2934", semantic_fingerprint: "4".repeat(64), scope: "EXECUTABLE" },
    ],
    review_scope_fingerprint: SOURCE.reviewScope,
    full_capture_fingerprint: "5".repeat(64),
    executable_source_fingerprint: "6".repeat(64),
    plan_fingerprint: "7".repeat(64),
  };
  const contract = {
    schema_version: 2,
    kind: "ebay-offer-refresh-executable-scope-contract-v2",
    repository: "SupplementScout/supplementscout",
    workflow: ".github/workflows/ebay-offer-refresh.yml",
    run_id: SOURCE.run,
    run_attempt: "1",
    commit_sha: SOURCE.commit,
    created_at: "2026-08-31T15:38:44.505Z",
    expires_at: "2026-09-01T15:38:44.505Z",
    report_file: "production-dry-run.json",
    report_sha256: "",
    artifact_content_sha256: SOURCE.artifactContent,
    full_capture_fingerprint: report.full_capture_fingerprint,
    executable_source_fingerprint: report.executable_source_fingerprint,
    review_scope_fingerprint: SOURCE.reviewScope,
    plan_fingerprint: report.plan_fingerprint,
    approved_mapping_count: 237,
    executable_plan_count: 235,
    review_row_count: 2,
    blocked_row_count: 0,
    executable_operation_types: ["VERIFY_NO_CHANGE"],
    review_offer_ids: ["2554", "2686"],
    executable_offer_ids: ["2748"],
  };
  const commercialBefore = beforeState("2554");
  writeJson(path.join(directory, "artifact-2554-test.json"), {
    plans: [{ resolved_plan: {
      offer: { action: "update", values: { price: "29.23", shipping_cost: "0.00", total_price: "29.23", in_stock: true, url: "https://www.ebay.co.uk/itm/external-2554?var=variant&mkevt=1" } },
      expected_state: {
        offer: { id: commercialBefore.offer_id, retailer_product_id: commercialBefore.retailer_product_id, product_id: commercialBefore.product_id, product_variant_id: commercialBefore.product_variant_id, price: commercialBefore.price, shipping_cost: commercialBefore.shipping_cost, total_price: commercialBefore.total_price, in_stock: commercialBefore.in_stock, url: commercialBefore.url },
        retailer_product: { id: commercialBefore.retailer_product_id, product_id: commercialBefore.product_id, product_variant_id: commercialBefore.product_variant_id, external_url: commercialBefore.external_url, external_product_id: commercialBefore.external_product_id, external_variant_id: commercialBefore.external_variant_id },
      },
    } }],
  });
  writeJson(path.join(directory, "production-dry-run.json"), report);
  contract.report_sha256 = fileSha(path.join(directory, "production-dry-run.json"));
  writeJson(path.join(directory, "production-dry-run-contract.json"), contract);
  return { directory, report, contract };
}

function semantic(offerId, mappingId, extra = {}) {
  return {
    offer_id: offerId,
    mapping_id: mappingId,
    retailer_id: "12",
    product_id: offerId === "2554" ? "67" : "468",
    product_variant_id: offerId === "2554" ? "1033" : "2710",
    external_product_id: `external-${offerId}`,
    external_variant_id: `v1|external-${offerId}|variant`,
    external_url: `https://www.ebay.co.uk/itm/external-${offerId}?var=variant`,
    affiliate_url: `https://www.ebay.co.uk/itm/external-${offerId}?var=variant&mkevt=1`,
    returned_item_id: `v1|external-${offerId}|variant`,
    returned_legacy_item_id: `external-${offerId}`,
    returned_gtin: extra.returned_gtin ?? null,
    decision: extra.decision || "REVIEW",
    blockers: extra.blockers || [],
    review_reasons: extra.review_reasons || [],
    source_error: extra.source_error || null,
    continuity_tier: "sealed_existing_identity_continuity",
    seller: "seller",
    seller_account_type: "BUSINESS",
    price: extra.price,
    shipping: extra.price == null ? null : "0.00",
    total: extra.price,
    affiliate_ready: true,
    affiliate_url_returned: `https://www.ebay.co.uk/itm/external-${offerId}?mkevt=1&var=variant`,
  };
}

function beforeState(offerId) {
  return {
    offer_id: offerId,
    retailer_product_id: offerId === "2554" ? "2739" : "2872",
    product_id: offerId === "2554" ? "67" : "468",
    product_variant_id: offerId === "2554" ? "1033" : "2710",
    price: "1.00",
    shipping_cost: "0.00",
    total_price: "1.00",
    in_stock: true,
    url: `https://www.ebay.co.uk/itm/external-${offerId}?var=variant&mkevt=1`,
    external_url: `https://www.ebay.co.uk/itm/external-${offerId}?var=variant`,
    external_product_id: `external-${offerId}`,
    external_variant_id: `v1|external-${offerId}|variant`,
  };
}

function activeRows() {
  return [
    active("548", "2554", "a".repeat(64), "UPDATE_PRICE", "COMMERCIAL_CHANGE"),
    active("575", "2686", "b".repeat(64), "SOURCE_MISSING", "SOURCE_FAILURE"),
  ];
}

function active(id, offerId, fingerprint, operation, kind) {
  const reason = operation === "UPDATE_PRICE" ? "PRICE_CHANGE"
    : operation === "UPDATE_STOCK" ? "STOCK_CHANGE"
      : operation === "UPDATE_PRICE_AND_STOCK" ? "PRICE_AND_STOCK_CHANGE"
        : kind === "SOURCE_FAILURE" ? "SOURCE_FAILURE" : "IDENTITY_CONFLICT";
  return {
    id,
    retailer_id: "12",
    retailer: "eBay UK",
    offer_id: offerId,
    retailer_product_id: offerId === "2554" ? "2739" : "2872",
    current_product_id: offerId === "2554" ? "67" : "468",
    current_variant_id: offerId === "2554" ? "1033" : "2710",
    product_title: `Product ${offerId}`,
    variant_title: null,
    review_status: "PENDING",
    review_kind: kind,
    operation_type: operation,
    reason_codes: reason,
    source_row_fingerprint: fingerprint,
    superseded_by_review_id: null,
    before_state: beforeState(offerId),
  };
}

function baseline(rows = activeRows()) {
  const catalogueCounts = { products: 1130, product_variants: 2849, retailer_products: 2808, offers: 2808, price_history: 7113 };
  return {
    catalogue_counts: catalogueCounts,
    catalogue_hash_without_review_queue: sha256(catalogueCounts),
    queue_count: 516,
    audit_count: 422,
    publication_count: 0,
    ebay_status_counts: { PENDING: rows.length },
    active_ebay_review_count: rows.length,
    queue_snapshot_hash: sha256(rows.map((row) => ({ id: row.id, offer_id: row.offer_id, source_row_fingerprint: row.source_row_fingerprint }))),
    active_rows: rows,
    active_row_locks: rows.map((row) => row.id),
  };
}

function writeJson(file, value) {
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

function fileSha(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

test("source artifact verification binds run, artifact hashes, commit and dynamic review scope", () => {
  const fixture = writeFixture();
  const options = sourceOptions(fixture.directory);
  const source = verifySourceArtifact(options);

  assert.equal(source.contract.run_id, SOURCE.run);
  assert.equal(source.contract.commit_sha, SOURCE.commit);
  assert.deepEqual(source.report.review_rows.map((row) => row.offer_id), ["2554", "2686"]);
  assert.equal(source.report.review_rows.some((row) => row.offer_id === "2748"), false);
});

test("source artifact verification permits offer 2748 when current signed evidence places it in review", () => {
  const fixture = writeFixture();
  fixture.report.execution_offer_ids = fixture.report.execution_offer_ids.map((offerId) => offerId === "2748" ? "2686" : offerId);
  fixture.report.review_rows[1] = { offer_id: "2748", decision: "REJECT", blockers: ["LISTING_OUT_OF_STOCK"], review_type: "IDENTITY_CONFLICT" };
  fixture.report.semantic_source_rows[1] = semantic("2686", "2872", { decision: "PASS", price: "20.99" });
  fixture.report.semantic_source_rows[2] = semantic("2748", "2934", { decision: "REJECT", price: "20.99", blockers: ["LISTING_OUT_OF_STOCK"] });
  fixture.report.source_row_fingerprints[1].scope = "EXECUTABLE";
  fixture.report.source_row_fingerprints[2].scope = "REVIEW";
  fixture.contract.review_offer_ids = ["2554", "2748"];
  fixture.contract.executable_offer_ids = ["2686"];
  writeJson(path.join(fixture.directory, "production-dry-run.json"), fixture.report);
  fixture.contract.report_sha256 = fileSha(path.join(fixture.directory, "production-dry-run.json"));
  writeJson(path.join(fixture.directory, "production-dry-run-contract.json"), fixture.contract);

  const source = verifySourceArtifact(sourceOptions(fixture.directory));
  assert.deepEqual(source.report.review_rows.map((row) => row.offer_id), ["2554", "2748"]);
});

test("source artifact verification derives the split dynamically and rejects count drift", () => {
  const fixture = writeFixture();
  assert.equal(verifySourceArtifact(sourceOptions(fixture.directory)).contract.review_row_count, 2);

  fixture.contract.review_row_count = 3;
  writeJson(path.join(fixture.directory, "production-dry-run-contract.json"), fixture.contract);
  assert.throws(() => verifySourceArtifact(sourceOptions(fixture.directory)), /scope count mismatch/);
});

test("review reconciliation dry-run uses shared publisher and computes CREATE/SUPERSEDE from current active rows", () => {
  const fixture = writeFixture();
  const options = sourceOptions(fixture.directory);
  const source = { ...verifySourceArtifact(options), options };
  const rows = buildManifestRows(source, activeRows(), activeRows());
  const rawCommercialUrl = source.report.semantic_source_rows[0].affiliate_url_returned;
  const protectedCommercialUrl = rows[0].proposed_state.offer.url;
  assert.notEqual(rawCommercialUrl, protectedCommercialUrl);
  assert.equal(rows[0].source_url, protectedCommercialUrl);
  assert.equal(rows[0].source_row_fingerprint, "2".repeat(64));
  assert.equal(rows[1].source_url, source.report.semantic_source_rows[1].affiliate_url_returned);
  assert.equal(rows[1].source_row_fingerprint, "3".repeat(64));
  const output = buildOutput(source, baseline(), rows, options.output, { GITHUB_RUN_ID: "999", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit, GITHUB_EVENT_NAME: "workflow_dispatch", GITHUB_REF: "refs/heads/main" });

  assert.equal(output.source.run_id, SOURCE.run);
  assert.equal(output.operations.CREATE, 2);
  assert.equal(output.operations.SUPERSEDE, 2);
  assert.equal(output.operations.REFRESH, 0);
  assert.equal(output.operations.RESOLVE_BY_SOURCE, 0);
  assert.equal(output.operations.EXPIRE, 0);
  assert.equal(output.expected.audit_delta, 4);
  assert.equal(output.expected.final_active_review_count_for_ebay, 2);
  assert.equal(output.expected.catalogue_writes, 0);
  assert.equal(output.request.expected_baseline.catalogue_hash_without_review_queue, "7adab698d33a3a08b9b304b4d0f23e7ebbb7d3df9df3013ab0d90b5112ad6a51");
  assert.equal(output.lifecycle_consistency.one_future_rpc, true);
  assert.equal(output.lifecycle_consistency.no_direct_rest_writes, true);
  assert.equal(output.offer_2748.included_in_manifest, false);
  assert.equal(output.offer_2748.in_review_scope, false);
  assert.equal(output.offer_2748.in_executable_scope, true);
  assert.match(output.reconciliation_manifest_sha256, /^[0-9a-f]{64}$/);
});

test("matching fingerprints become REFRESH and missing source baseline stays isolated before writes", () => {
  const fixture = writeFixture();
  const options = sourceOptions(fixture.directory);
  const source = { ...verifySourceArtifact(options), options };
  const rows = buildManifestRows(source, activeRows(), activeRows());
  const matchingActive = activeRows().map((row, index) => ({ ...row, source_row_fingerprint: rows[index].source_row_fingerprint }));
  const output = buildOutput(source, baseline(matchingActive), rows, options.output, {});

  assert.equal(output.operations.CREATE, 0);
  assert.equal(output.operations.SUPERSEDE, 0);
  assert.equal(output.operations.REFRESH, 2);
  assert.equal(output.production_writes, 0);
  assert.equal(output.direct_rest_writes, 0);
  const commercialRefresh = output.request.operations.find((operation) => operation.op === "REFRESH" && operation.expected.review_id === "548");
  assert.equal(commercialRefresh.row.execution_binding.source_url, commercialRefresh.row.execution_binding.proposed_state.offer.url);
});

test("eBay delivery drift becomes a non-executable policy card instead of an invalid commercial REFRESH", t => {
  const fixture = writeFixture();
  t.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  const options = sourceOptions(fixture.directory);
  const source = { ...verifySourceArtifact(options), options };
  const review = source.report.review_rows.find(row => row.offer_id === "2554");
  const semantic = source.report.semantic_source_rows.find(row => row.offer_id === review.offer_id);
  const evidence = { expected_offer: { price: "21.95", shipping_cost: "2.99", total_price: "24.94" },
    observed_offer: { price: "21.90", shipping_cost: "2.50", total_price: "24.40" } };
  Object.assign(review, { action: "MANUAL_REVIEW", review_type: "POLICY_REVIEW", reason: "SHIPPING_POLICY_DRIFT", source_record_evidence: evidence });
  semantic.review_reasons = [...semantic.review_reasons, review.reason];
  source.report.source_row_fingerprints.find(row => row.offer_id === review.offer_id).semantic_fingerprint = sha256(semantic);
  const rows = buildManifestRows(source, activeRows(), activeRows());
  const card = rows.find(row => row.offer_id === review.offer_id);
  assert.equal(card.review_kind, "POLICY_REVIEW");
  assert.equal(card.operation_type, "MANUAL_REVIEW");
  assert.equal(card.reason_codes, "POLICY_REVIEW");
  assert.deepEqual(card.proposed_state, { catalogue_action: "KEEP_UNCHANGED", review_only: true, automatic_action: false });
  assert.deepEqual(card.source_evidence.source_record_check, evidence);
  assert.notEqual(card.source_row_fingerprint, activeRows()[0].source_row_fingerprint);
  const initial = buildOutput(source, baseline(activeRows()), rows, options.output, {});
  assert.equal(initial.expected.catalogue_writes, 0);
  assert.ok(initial.request.operations.some(op => op.op === "CREATE" && op.row.review_kind === "POLICY_REVIEW"));
  assert.ok(initial.request.operations.some(op => op.op === "SUPERSEDE" && op.expected.review_id === "548"));
  assert.ok(initial.request.operations.every(op => !op.row?.execution_binding));
  const matching = rows.map((row, index) => ({ ...row, id: String(9000 + index) }));
  const repeated = buildOutput(source, baseline(matching), rows, options.output, {});
  assert.equal(repeated.operations.CREATE, 0);
  assert.equal(repeated.operations.SUPERSEDE, 0);
  assert.ok(repeated.request.operations.every(op => !op.row.execution_binding));
  assert.throws(() => operationForReview({ ...review, reason: "UNKNOWN_POLICY" }, semantic), /Unsupported eBay policy/);
});

test("exact eBay home-delivery unavailability stays manual and does not become an identity conflict", t => {
  const { MEMBERSHIP } = require("./lib/ebay-membership");
  const fixture = writeFixture();
  t.after(() => {
    const directory = fs.realpathSync(fixture.directory);
    assert.equal(path.dirname(directory), fs.realpathSync(os.tmpdir()));
    fs.rmSync(directory, { recursive: true });
  });
  const options = sourceOptions(fixture.directory);
  const source = { ...verifySourceArtifact(options), options };
  const review = source.report.review_rows.find(row => row.offer_id === "2554");
  const semantic = source.report.semantic_source_rows.find(row => row.offer_id === review.offer_id);
  const scope = MEMBERSHIP.scopes.find(row => row.offer_id === review.offer_id);
  const blockers = ["LISTING_OUT_OF_STOCK"];
  delete review.action;
  Object.assign(review, { review_type: "IDENTITY_CONFLICT", decision: "REJECT", blockers, review_reasons: [] });
  Object.assign(semantic, {
    decision: "REJECT", blockers, review_reasons: [], shipping_availability_status: "OUT_OF_STOCK",
    external_variant_id: scope.external_variant_id, external_product_id: scope.external_product_id,
    returned_item_id: scope.external_variant_id, returned_legacy_item_id: scope.external_product_id,
    returned_gtin: scope.gtin, price: "1.00", shipping: "0.00", total: "1.00",
  });
  source.report.source_row_fingerprints.find(row => row.offer_id === review.offer_id).semantic_fingerprint = sha256(semantic);
  const current = { ...beforeState(review.offer_id), external_product_id: scope.external_product_id,
    external_variant_id: scope.external_variant_id };
  const existing = [active("548", "2554", "a".repeat(64), "MANUAL_REVIEW_IDENTITY", "IDENTITY_CONFLICT"), activeRows()[1]];
  const rows = buildManifestRows(source, existing, [{ offer_id: review.offer_id, before_state: current }, activeRows()[1]]);
  const card = rows.find(row => row.offer_id === review.offer_id);
  assert.equal(card.review_kind, "POLICY_REVIEW");
  assert.equal(card.operation_type, "MANUAL_REVIEW");
  assert.equal(card.source_evidence.reason, "LISTING_OUT_OF_STOCK");
  assert.equal(card.source_evidence.shipping_availability_status, "OUT_OF_STOCK");
  assert.deepEqual(card.proposed_state, { catalogue_action: "KEEP_UNCHANGED", review_only: true, automatic_action: false });
  const output = buildOutput(source, baseline(existing), rows, options.output, {});
  assert.equal(output.expected.catalogue_writes, 0);
  assert.ok(output.request.operations.some(op => op.op === "CREATE" && op.row.offer_id === review.offer_id
    && op.row.operation_type === "MANUAL_REVIEW"));
  assert.ok(output.request.operations.some(op => op.op === "SUPERSEDE" && op.expected.review_id === "548"));
  assert.ok(output.request.operations.every(op => !op.row?.execution_binding));
  const matching = rows.map((row, index) => ({ ...row, id: String(9100 + index) }));
  const repeated = buildOutput(source, baseline(matching), rows, options.output, {});
  assert.equal(repeated.operations.CREATE, 0);
  assert.equal(repeated.operations.SUPERSEDE, 0);
  for (const drift of [
    { shipping_availability_status: null },
    { source_error: "SOURCE_READ_FAILED" },
    { returned_gtin: "different" },
    { returned_item_id: "different" },
    { review_reasons: ["SIZE_UNPROVEN"] },
    { shipping: "0.25", total: "1.25" },
  ]) {
    assert.notEqual(operationForReview(review, { ...semantic, ...drift }, current).review_kind, "POLICY_REVIEW");
  }
});

test("matching approved evidence stays immutable instead of becoming REFRESH", () => {
  const fixture = writeFixture();
  const options = sourceOptions(fixture.directory);
  const source = { ...verifySourceArtifact(options), options };
  const rows = buildManifestRows(source, activeRows(), activeRows());
  const matchingApproved = activeRows().map((row, index) => ({ ...row, review_status: "APPROVED", decision_actor: "authenticated-admin", source_row_fingerprint: rows[index].source_row_fingerprint }));
  const output = buildOutput(source, baseline(matchingApproved), rows, options.output, {});

  assert.equal(output.operations.CREATE, 0);
  assert.equal(output.operations.REFRESH, 0);
  assert.equal(output.operations.SUPERSEDE, 0);
  assert.equal(output.operations.RESOLVE_BY_SOURCE, 0);
  assert.equal(output.request.operations.length, 0);
  assert.equal(output.expected.final_active_review_count_for_ebay, 2);
});

test("eBay withholds both changed and resolved approved evidence while publishing unrelated rows", () => {
  const fixture = writeFixture();
  const options = sourceOptions(fixture.directory);
  const source = { ...verifySourceArtifact(options), options };
  const [changed, unaffected] = activeRows();
  const protectedChanged = { ...changed, review_status: "APPROVED" };
  const protectedResolved = {
    ...active("600", "2748", "c".repeat(64), "UPDATE_PRICE", "COMMERCIAL_CHANGE"),
    review_status: "APPROVED", expires_at: "2026-10-01T12:00:00Z",
  };
  const initial = [protectedChanged, unaffected, protectedResolved];
  const exactBefore = structuredClone(initial);
  const rows = buildManifestRows(source, initial, initial);
  const output = buildOutput(source, baseline(initial), rows, options.output, {});

  assert.deepEqual(output.lifecycle_consistency.deferred_approved_offer_ids, [changed.offer_id, "2748"]);
  assert.deepEqual(output.lifecycle_consistency.deferred_approved_review_ids, [changed.id, "600"]);
  assert.equal(output.lifecycle_consistency.manifest_row_count, 2);
  assert.equal(output.lifecycle_consistency.publication_review_row_count, 1);
  assert(output.request.operations.some(op => op.row?.offer_id === unaffected.offer_id));
  for (const operation of output.request.operations) {
    assert(![changed.id, "600"].includes(operation.expected.review_id));
    assert(![changed.offer_id, "2748"].includes(operation.row?.offer_id));
  }
  assert.deepEqual(initial, exactBefore);
  assert.equal(output.expected.catalogue_writes, 0);
});

test("one transaction can refresh unchanged evidence and supersede changed evidence", () => {
  const fixture = writeFixture();
  const options = sourceOptions(fixture.directory);
  const source = { ...verifySourceArtifact(options), options };
  const rows = buildManifestRows(source, activeRows(), activeRows());
  const mixedActive = activeRows().map((row, index) => index === 0 ? { ...row, source_row_fingerprint: rows[index].source_row_fingerprint } : row);
  const output = buildOutput(source, baseline(mixedActive), rows, options.output, {});

  assert.equal(output.operations.CREATE, 1);
  assert.equal(output.operations.REFRESH, 1);
  assert.equal(output.operations.SUPERSEDE, 1);
  assert.equal(output.expected.final_active_review_count_for_ebay, 2);
  assert.equal(output.production_writes, 0);
});

test("full 237-offer observation resolves an old review problem absent from the new review scope", () => {
  const fixture = writeFixture();
  const options = sourceOptions(fixture.directory);
  const source = { ...verifySourceArtifact(options), options };
  const rows = buildManifestRows(source, activeRows(), activeRows());
  const oldResolved = active("600", "2748", "c".repeat(64), "MANUAL_REVIEW_IDENTITY", "IDENTITY_CONFLICT");
  const output = buildOutput(source, baseline([...activeRows(), oldResolved]), rows, options.output, {});

  assert.equal(output.operations.RESOLVE_BY_SOURCE, 1);
  assert.equal(output.expected.final_active_review_count_for_ebay, 2);
  assert.equal(output.request.operations.find((operation) => operation.op === "RESOLVE_BY_SOURCE").expected.review_id, "600");
});

test("review row normalization uses current allowlisted operations", () => {
  assert.equal(operationForReview({ action: "UPDATE_PRICE" }).operation_type, "UPDATE_PRICE");
  assert.deepEqual(operationForReview({ action: "UPDATE_PRICE", reason: "HARD_PRICE_ANOMALY" }), { review_kind: "COMMERCIAL_CHANGE", operation_type: "UPDATE_PRICE", reason_codes: "HARD_PRICE_ANOMALY", confidence: "MEDIUM", suggested_action: "MANUAL_REVIEW" });
  assert.equal(operationForReview({ review_type: "SOURCE_FAILURE" }).operation_type, "SOURCE_MISSING");
  assert.equal(operationForReview({ review_type: "IDENTITY_CONFLICT" }).operation_type, "MANUAL_REVIEW_IDENTITY");
});

test("hard-price anomaly publishes one pending commercial review with exact before and proposed evidence", (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "ebay-hard-price-review-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const offerId = "2560", mappingId = "2745";
  const proposed = { price: "129.00", shipping_cost: "0.00", total_price: "129.00", in_stock: true, url: "https://www.ebay.co.uk/itm/generic-hard-price?campid=1&mkevt=1" };
  const semanticRow = semantic(offerId, mappingId, { decision: "REVIEW", price: "129.00", review_reasons: ["RETURNED_GTIN_UNPROVEN"] });
  semanticRow.affiliate_url_returned = "https://www.ebay.co.uk/itm/generic-hard-price?mkevt=1&campid=1";
  const before = { offer_id: offerId, retailer_product_id: mappingId, product_id: semanticRow.product_id, product_variant_id: semanticRow.product_variant_id, price: "149.00", shipping_cost: "0.00", total_price: "149.00", in_stock: true, url: proposed.url, external_url: semanticRow.external_url, external_product_id: semanticRow.external_product_id, external_variant_id: semanticRow.external_variant_id };
  writeJson(path.join(directory, `artifact-${offerId}-2026-10-28.json`), { plans: [{ resolved_plan: {
    offer: { action: "update", id: offerId, values: proposed },
    price_history: { action: "create" },
    expected_state: {
      offer: { id: before.offer_id, retailer_product_id: before.retailer_product_id, product_id: before.product_id, product_variant_id: before.product_variant_id, price: before.price, shipping_cost: before.shipping_cost, total_price: before.total_price, in_stock: before.in_stock, url: before.url },
      retailer_product: { id: before.retailer_product_id, product_id: before.product_id, product_variant_id: before.product_variant_id, external_url: before.external_url, external_product_id: before.external_product_id, external_variant_id: before.external_variant_id },
    },
  } }] });
  const source = {
    report: {
      captured_at: "2026-10-28T05:43:00.000Z",
      review_rows: [{ offer_id: offerId, action: "UPDATE_PRICE", review_type: "COMMERCIAL_CHANGE", reason: "HARD_PRICE_ANOMALY", price_change: { before_price: "149.00", proposed_price: "129.00", absolute_delta: "20.00", ratio: 20 / 149, ratio_hard_limit: 0.6, absolute_hard_limit: "20.00" } }],
      semantic_source_rows: [semanticRow],
      source_row_fingerprints: [{ offer_id: offerId, mapping_id: mappingId, semantic_fingerprint: "a".repeat(64), scope: "REVIEW" }],
    },
    contract: { created_at: "2026-10-28T05:43:00.000Z", expires_at: "2026-10-29T05:43:00.000Z", full_capture_fingerprint: "b".repeat(64), executable_source_fingerprint: "c".repeat(64), review_scope_fingerprint: "d".repeat(64), plan_fingerprint: "e".repeat(64) },
    options: { sourceArtifactDir: directory, sourceRunId: "40492923105", sourceArtifactId: "123", sourceArtifactDigest: "f".repeat(64), sourceContractSha256: "1".repeat(64), sourceReportSha256: "2".repeat(64), sourceArtifactContentSha256: "3".repeat(64) },
  };
  const rows = buildManifestRows(source, [], [{ offer_id: offerId, before_state: before }]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].primary_status, "PENDING");
  assert.equal(rows[0].review_status, "PENDING");
  assert.equal(rows[0].review_kind, "COMMERCIAL_CHANGE");
  assert.equal(rows[0].operation_type, "UPDATE_PRICE");
  assert.equal(rows[0].reason_codes, "HARD_PRICE_ANOMALY");
  assert.equal(rows[0].source_price, "129.00");
  assert.notEqual(semanticRow.affiliate_url_returned, proposed.url);
  assert.equal(rows[0].source_url, proposed.url);
  assert.deepEqual(rows[0].before_state, before);
  assert.deepEqual(rows[0].proposed_state, { offer: proposed });
  assert.ok(rows[0].source_evidence.review_reasons.includes("HARD_PRICE_ANOMALY"));
  assert.equal(rows[0].source_row_fingerprint, "a".repeat(64));
  assert.equal(rows[0].artifact_fingerprint, "d".repeat(64));
  assert.equal(rows[0].plan_fingerprint, "e".repeat(64));
  assert.deepEqual(rows[0].impact_summary, { catalogue_writes: 0, executable: false, review_only: true });
});

test("same semantic combined problem refreshes from exact DB/plan baseline and passes the protected worker contract", (t) => {
  const { assertCombinedPriceStockReviewExecution } = require("./automation-review-ebay-worker");
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "shared-pending-binding-refresh-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const offerId = "99002", mappingId = "88002", fingerprint = "8".repeat(64), planFingerprint = "9".repeat(64);
  const semanticRow = semantic(offerId, mappingId, { decision: "REVIEW", price: "11.00" });
  semanticRow.affiliate_url_returned = "https://example.test/generic-combined?mkevt=1&campid=1";
  const before = { offer_id: offerId, retailer_product_id: mappingId, product_id: semanticRow.product_id, product_variant_id: semanticRow.product_variant_id, price: "10.00", shipping_cost: "0.00", total_price: "10.00", in_stock: false, url: "https://example.test/generic-combined?campid=1&mkevt=1", external_url: semanticRow.external_url, external_product_id: semanticRow.external_product_id, external_variant_id: semanticRow.external_variant_id };
  const proposed = { price: "11.00", shipping_cost: "0.00", total_price: "11.00", in_stock: true, url: before.url };
  const plan = {
    product: { action: "existing", id: semanticRow.product_id },
    product_variant: { action: "existing", id: semanticRow.product_variant_id },
    retailer: { action: "existing", id: "12" },
    retailer_product: { action: "noop", id: mappingId },
    offer: { action: "update", id: offerId, values: proposed },
    price_history: { action: "create" },
    expected_state: {
      offer: { id: offerId, retailer_product_id: mappingId, product_id: semanticRow.product_id, product_variant_id: semanticRow.product_variant_id, price: before.price, shipping_cost: before.shipping_cost, total_price: before.total_price, in_stock: before.in_stock, url: before.url },
      retailer_product: { id: mappingId, retailer_id: "12", product_id: semanticRow.product_id, product_variant_id: semanticRow.product_variant_id, external_url: before.external_url, external_product_id: before.external_product_id, external_variant_id: before.external_variant_id },
    },
  };
  writeJson(path.join(directory, `artifact-${offerId}-fixture.json`), { plans: [{ resolved_plan: plan }] });
  const source = {
    report: {
      captured_at: "2026-11-05T08:00:00.000Z",
      execution_offer_ids: [],
      review_rows: [{ offer_id: offerId, action: "UPDATE_PRICE_AND_STOCK", reason: "PRICE_AND_STOCK_CHANGE", review_type: "COMMERCIAL_CHANGE" }],
      semantic_source_rows: [semanticRow],
      source_row_fingerprints: [{ offer_id: offerId, mapping_id: mappingId, semantic_fingerprint: fingerprint, scope: "REVIEW" }],
    },
    contract: { created_at: "2026-11-05T08:00:00.000Z", expires_at: "2026-11-06T08:00:00.000Z", full_capture_fingerprint: "a".repeat(64), executable_source_fingerprint: "b".repeat(64), review_scope_fingerprint: "c".repeat(64), plan_fingerprint: planFingerprint },
    options: { sourceArtifactDir: directory, sourceRunId: "fixture-run", sourceArtifactId: "fixture-artifact", sourceArtifactDigest: "d".repeat(64), sourceContractSha256: "e".repeat(64), sourceReportSha256: "f".repeat(64), sourceArtifactContentSha256: "1".repeat(64), sourceCommitSha: SOURCE.commit, output: path.join(directory, "output.json") },
  };
  const staleActive = {
    id: "700", retailer_id: "12", retailer: "eBay UK", retailer_product_id: mappingId, offer_id: offerId,
    current_product_id: semanticRow.product_id, current_variant_id: semanticRow.product_variant_id,
    proposed_product_id: null, proposed_variant_id: null, review_status: "PENDING", review_kind: "COMMERCIAL_CHANGE",
    operation_type: "UPDATE_PRICE_AND_STOCK", reason_codes: "PRICE_AND_STOCK_CHANGE",
    source_row_fingerprint: fingerprint, superseded_by_review_id: null,
    before_state: { ...before, in_stock: true }, proposed_state: { offer: { ...proposed, in_stock: true } },
  };
  const current = [{ offer_id: offerId, before_state: before }];
  const rows = buildManifestRows(source, [staleActive], current);
  assert.equal(rows[0].source_row_fingerprint, fingerprint);
  assert.notEqual(semanticRow.affiliate_url_returned, proposed.url);
  assert.equal(rows[0].source_url, proposed.url);
  assert.equal(rows[0].before_state.in_stock, false);
  assert.equal(rows[0].proposed_state.offer.in_stock, true);
  const output = buildOutput(source, baseline([staleActive]), rows, source.options.output, {});
  assert.equal(output.operations.REFRESH, 1);
  assert.equal(output.operations.CREATE, 0);
  const binding = output.request.operations[0].row.execution_binding;
  assert.equal(binding.before_state.in_stock, false);
  assert.equal(binding.proposed_state.offer.in_stock, true);
  assert.equal(binding.source_url, binding.proposed_state.offer.url);
  assert.equal(binding.plan_fingerprint, planFingerprint);
  assert.doesNotThrow(() => assertCombinedPriceStockReviewExecution(rows[0], plan, { item_price: { value: 11 }, uk_shipping: { value: 0 }, delivered_price: { value: 11 }, affiliate_url: proposed.url }, planFingerprint));

  assert.throws(() => buildManifestRows(source, [staleActive], [{ offer_id: offerId, before_state: { ...before, in_stock: true } }]), /before_state mismatch.*in_stock/);
  const sourceDrift = { ...source, report: { ...source.report, semantic_source_rows: [{ ...semanticRow, price: "12.00" }] } };
  assert.throws(() => buildManifestRows(sourceDrift, [staleActive], current), /proposed_state mismatch.*price/);
});

test("missing queue history uses exact current DB offer and mapping state", () => {
  const source = [semantic("2554", "2739", { decision: "REVIEW", price: "29.23" })];
  const rows = currentReviewStateRows(source, [{ id: "2554", retailer_id: "12", retailer_product_id: "2739", product_id: "67", product_variant_id: "1033", price: 20, shipping_cost: 0, total_price: 20, in_stock: true, url: "https://www.ebay.co.uk/itm/2554" }], [{ id: "2739", retailer_id: "12", product_id: "67", product_variant_id: "1033", external_product_id: "2554", external_variant_id: null, external_url: "https://www.ebay.co.uk/itm/2554" }]);
  assert.deepEqual(rows[0].before_state, { offer_id: "2554", retailer_product_id: "2739", product_id: "67", product_variant_id: "1033", price: "20", shipping_cost: "0", total_price: "20", in_stock: true, url: "https://www.ebay.co.uk/itm/2554", external_url: "https://www.ebay.co.uk/itm/2554", external_product_id: "2554", external_variant_id: null });
  assert.throws(() => currentReviewStateRows(source, [], []), /Missing current DB state/);
  assert.throws(() => currentReviewStateRows(source, [{ id: "2554", retailer_id: "12", retailer_product_id: "2739", product_id: "67", product_variant_id: "999", price: 20 }], [{ id: "2739", retailer_id: "12", product_id: "67", product_variant_id: "1033" }]), /identity drift/);
});

test("CLI parser requires immutable source binding inputs", () => {
  assert.throws(() => parseArgs(["--source-run-id=33409588643"]), /Missing --source-artifact-id/);
  const fixture = writeFixture();
  const options = sourceOptions(fixture.directory);
  const parsed = parseArgs([
    `--source-artifact-dir=${fixture.directory}`,
    `--source-run-id=${options.sourceRunId}`,
    `--source-artifact-id=${options.sourceArtifactId}`,
    `--source-commit-sha=${options.sourceCommitSha}`,
    `--source-artifact-digest=${options.sourceArtifactDigest}`,
    `--source-contract-sha256=${options.sourceContractSha256}`,
    `--source-report-sha256=${options.sourceReportSha256}`,
    `--source-artifact-content-sha256=${options.sourceArtifactContentSha256}`,
    `--source-review-scope-fingerprint=${options.sourceReviewScopeFingerprint}`,
  ]);

  assert.equal(parsed.sourceRunId, SOURCE.run);
  assert.equal(parsed.sourceArtifactId, SOURCE.artifact);

  const bound = parseArgs([
    `--source-artifact-dir=${fixture.directory}`,
    `--source-binding=${[
      options.sourceRunId,
      options.sourceArtifactId,
      options.sourceCommitSha,
      options.sourceArtifactDigest,
      options.sourceContractSha256,
      options.sourceReportSha256,
      options.sourceArtifactContentSha256,
      options.sourceReviewScopeFingerprint,
    ].join(":")}`,
  ]);
  assert.equal(bound.sourceRunId, SOURCE.run);
  assert.equal(bound.sourceReviewScopeFingerprint, SOURCE.reviewScope);
});

test("workflow exposes a dry-run-only Review Queue reconciliation path", () => {
  const workflow = fs.readFileSync(path.join(process.cwd(), ".github/workflows/ebay-offer-refresh.yml"), "utf8");
  assert.match(workflow, /options: \[catalogue-refresh, review-queue-reconciliation\]/);
  assert.match(workflow, /inputs\.operation == 'dry-run' && inputs\.execution_mode == 'review-queue-reconciliation'/);
  assert.match(workflow, /automation-review-reconciliation-dry-run\.js/);
  assert.match(workflow, /--download-source-artifact/);
  assert.match(workflow, /reconciliation_source_binding/);
  assert.doesNotMatch(workflow, /review-queue-reconciliation[\s\S]*publish_automation_review_queue_changes/);
});

test("normal catalogue refresh publishes its fresh review cards through the guarded queue RPC", () => {
  const workflow = fs.readFileSync(path.join(process.cwd(), ".github/workflows/ebay-offer-refresh.yml"), "utf8");
  assert.match(workflow, /refresh-review-queue:[\s\S]*needs: refresh/);
  const queueJobCondition = workflow.match(/refresh-review-queue:\s*\n\s*needs: refresh\s*\n\s*if: ([^\n]+)/)?.[1] || "";
  assert.match(queueJobCondition, /github\.event_name == 'workflow_dispatch' && inputs\.operation == 'apply'/);
  assert.match(queueJobCondition, /github\.event_name == 'schedule' && vars\.EBAY_REFRESH_ENABLED == 'true'/);
  assert.doesNotMatch(queueJobCondition, /inputs\.operation == 'dry-run'/);
  const idempotencyStep = workflow.match(
    /- name: Verify fresh no-op after apply[\s\S]*?run: npm run ebay:refresh[^\n]+/,
  )?.[0] || "";
  assert.match(idempotencyStep, /run: npm run ebay:refresh -- --target=production --mode=dry-run --emit-approval-contract=true/);
  assert.match(workflow, /refresh-review-queue:[\s\S]*?if: \$\{\{[^\n]*needs\.refresh\.outputs\.contract_sha256 != ''[^\n]*needs\.refresh\.outputs\.report_sha256 != ''[^\n]*needs\.refresh\.outputs\.content_sha256 != ''[^\n]*needs\.refresh\.outputs\.review_scope_fingerprint != ''/);
  assert.match(workflow, /source-run-id=\$\{\{ github\.run_id \}\}/);
  assert.match(workflow, /source-artifact-id=\$\{\{ needs\.refresh\.outputs\.artifact_id \}\}/);
  assert.match(workflow, /Publish fresh cards to Automation Review Queue/);
  assert.match(workflow, /automation-review-reconciliation-apply\.js/);
});

test("dry-run builder has no direct queue writes or publication RPC apply call", () => {
  const source = fs.readFileSync(path.join(process.cwd(), "scripts/automation-review-reconciliation-dry-run.js"), "utf8");
  assert.doesNotMatch(source, /\.from\s*\([^)]*\)\.insert\s*\(/);
  assert.doesNotMatch(source, /\.from\s*\([^)]*\)\.update\s*\(/);
  assert.doesNotMatch(source, /\.from\s*\([^)]*\)\.delete\s*\(/);
  assert.doesNotMatch(source, /publish_automation_review_queue_changes/);
  assert.match(source, /buildPublicationRpcRequest/);
});

function writeFitHouseFixture({ executableCount = 270, reviewCount = 14 } = {}) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "fit-house-review-source-"));
  const sourceFingerprint = "8".repeat(64);
  const baselineRows = Array.from({ length: 284 }, (_, index) => ({
    mapping_id: String(1001 + index),
    retailer_id: "9",
    mapping_product_id: String(2001 + index),
    mapping_variant_id: String(3001 + index),
    external_product_id: `product-${index + 1}`,
    external_variant_id: `variant-${index + 1}`,
    external_sku: null,
    external_gtin: null,
    external_options: null,
    external_url: `https://fithouse.uk/products/product-${index + 1}`,
    offer_id: String(index + 1),
    offer_product_id: String(2001 + index),
    offer_variant_id: String(3001 + index),
    price: "10.00",
    shipping_cost: "3.99",
    total_price: "13.99",
    in_stock: index % 2 === 0,
    url: `https://fithouse.uk/products/product-${index + 1}`,
    last_checked_at: "2026-10-05T09:00:00.000Z",
  }));
  const changedRows = baselineRows.slice(0, reviewCount).map((row) => ({
    offer_id: row.offer_id,
    retailer_product_id: row.mapping_id,
    external_product_id: row.external_product_id,
    external_variant_id: row.external_variant_id,
    action: "UPDATE_STOCK",
    changed_fields: { price: false, stock: true, url: false, blocked: false },
    old_price: row.price,
    new_price: row.price,
    old_stock: row.in_stock,
    new_stock: !row.in_stock,
  }));
  const reviewRows = changedRows.map((row, index) => ({
    ...row,
    reason: index === 0 ? "MASS_OOS" : "OWNER_DEFERRED_STOCK_REVIEW",
  }));
  const executionOfferIds = baselineRows.slice(reviewCount, reviewCount + executableCount).map((row) => row.offer_id);
  const report = {
    result: "PASS_WITH_REVIEW", mode: "dry-run", target: "production",
    source: { fingerprint: sourceFingerprint }, approved_mapping_count: 284,
    deferred_changed_offer_ids: reviewRows.filter((row) => row.reason === "OWNER_DEFERRED_STOCK_REVIEW").map((row) => row.offer_id), execution_offer_ids: executionOfferIds,
    verification_offer_ids: executionOfferIds, stock_change_offer_ids: [], executable_plan_count: executableCount,
    executed_plan_count: 0, review_row_count: reviewCount, blocked_row_count: 0,
    classification: { VERIFY_NO_CHANGE: executableCount },
    review_rows: reviewRows,
  };
  const diagnostic = { result: "PASS", timestamp: "2026-10-05T09:01:00.000Z", failure_stage: null, approved_mapping_count: 284, source: { fingerprint: sourceFingerprint }, database_writes_attempted: 0, database_writes_completed: 0, business_writes_completed: 0, control_writes_completed: 0, approvals_created: 0, approvals_consumed: 0, recovery_calls: 0, classifier_summary: { scope: { scope_row_ids: baselineRows.map((row) => row.offer_id), blocked_rows: 0, reconciled: true, reconciled_total: 284 }, action_counts: report.classification, changed_row_ids: [], changed_rows: [] } };
  const baseline = { schema_version: 1, kind: "retailer-offer-refresh-db-baseline", result: "PASS", profile: "fit-house", snapshot: { captured_at: "2026-10-05T09:00:59.000Z", retailer_id: "9", retailer_name: "Fit House", row_count: 284, rows: baselineRows }, evidence_hash: "a".repeat(64) };
  writeJson(path.join(directory, "production-dry-run.json"), report);
  writeJson(path.join(directory, "production-preflight-diagnostic.json"), diagnostic);
  writeJson(path.join(directory, "production-db-baseline.json"), baseline);
  return { directory, baselineRows, changedRows };
}

test("Fit House source adapter seals the fresh 270 safe plus 14 review classification before execution", () => {
  const fixture = writeFitHouseFixture();
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "37313299039", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit };
  const contract = buildFitHouseSourceContract(fixture.directory, env);
  assert.equal(contract.approved_mapping_count, 284);
  assert.equal(contract.executable_plan_count, 270);
  assert.equal(contract.review_row_count, 14);
  assert.equal(contract.blocked_row_count, 0);
  assert.equal(contract.catalogue_offer_ids.length, 284);
  assert.equal(contract.review_offer_ids.length, 14);
  assert.equal(contract.catalogue_writes, 0);
  assert.match(contract.review_scope_fingerprint, /^[0-9a-f]{64}$/);
  assert.match(contract.contract_fingerprint, /^[0-9a-f]{64}$/);
});

test("Fit House source adapter accepts the ordinary 270 safe confirmations plus 14 review rows", () => {
  const fixture = writeFitHouseFixture({ executableCount: 270, confirmationCount: 246 });
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "workflow_dispatch", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "37347458788", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit };
  const contract = buildFitHouseSourceContract(fixture.directory, env);
  assert.equal(contract.executable_plan_count, 270);
  assert.equal(contract.review_row_count, 14);
  assert.equal(contract.catalogue_writes, 0);

  const reportPath = path.join(fixture.directory, "production-dry-run.json");
  const report = JSON.parse(fs.readFileSync(reportPath, "utf8"));
  report.stock_change_offer_ids = [report.execution_offer_ids[0]];
  writeJson(reportPath, report);
  assert.throws(() => buildFitHouseSourceContract(fixture.directory, env), /confirmed-price execution scope drifted/);
});

test("Fit House source adapter accepts the exact natural 273 plus 11 isolated partition", () => {
  const fixture = writeFitHouseFixture({ executableCount: 273, reviewCount: 11 });
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "38039918378", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit };
  const contract = buildFitHouseSourceContract(fixture.directory, env);
  assert.equal(contract.executable_plan_count, 273);
  assert.equal(contract.review_row_count, 11);
  assert.equal(contract.catalogue_offer_ids.length, 284);
  assert.deepEqual(contract.review_offer_ids, fixture.changedRows.map((row) => row.offer_id));
});

test("Fit House source adapter keeps aggregate MASS_OOS review separate from owner-deferred IDs", () => {
  const fixture = writeFitHouseFixture({ executableCount: 273, reviewCount: 11 });
  const reportPath = path.join(fixture.directory, "production-dry-run.json");
  const report = JSON.parse(fs.readFileSync(reportPath, "utf8"));
  report.deferred_changed_offer_ids.push(fixture.changedRows[0].offer_id);
  writeJson(reportPath, report);
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "workflow_dispatch", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "38049959238", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit };
  assert.throws(() => buildFitHouseSourceContract(fixture.directory, env), /deferred review IDs drifted/);
});

test("Fit House source adapter rejects count-to-row drift and accepts an exact repartition", () => {
  const fixture = writeFitHouseFixture();
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "37313299039", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit };
  const reportPath = path.join(fixture.directory, "production-dry-run.json"), diagnosticPath = path.join(fixture.directory, "production-preflight-diagnostic.json");
  const report = JSON.parse(fs.readFileSync(reportPath, "utf8")), diagnostic = JSON.parse(fs.readFileSync(diagnosticPath, "utf8"));
  report.review_row_count = 13;
  writeJson(reportPath, report);
  assert.throws(() => buildFitHouseSourceContract(fixture.directory, env), /ordinary partition is incomplete/);
  const removedReview = report.review_rows.pop();
  if (removedReview.reason === "OWNER_DEFERRED_STOCK_REVIEW") report.deferred_changed_offer_ids.pop();
  const resolvedOfferId = fixture.changedRows.at(-1).offer_id;
  report.execution_offer_ids.push(resolvedOfferId);
  report.verification_offer_ids.push(resolvedOfferId);
  report.executable_plan_count += 1;
  report.classification.VERIFY_NO_CHANGE += 1;
  diagnostic.classifier_summary.action_counts = report.classification;
  writeJson(reportPath, report); writeJson(diagnosticPath, diagnostic);
  const contract = buildFitHouseSourceContract(fixture.directory, env);
  assert.equal(contract.review_row_count, 13);
  assert.equal(contract.review_offer_ids.length, 13);
});

test("Fit House source adapter rejects a classifier scope that omits one of the 284 approved offers", () => {
  const fixture = writeFitHouseFixture();
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "37442830504", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit };
  const diagnosticPath = path.join(fixture.directory, "production-preflight-diagnostic.json");
  const diagnostic = JSON.parse(fs.readFileSync(diagnosticPath, "utf8"));
  diagnostic.classifier_summary.scope.scope_row_ids.pop();
  writeJson(diagnosticPath, diagnostic);
  assert.throws(() => buildFitHouseSourceContract(fixture.directory, env), /preflight classifier IDs drifted/);
});

test("Fit House adapter builds one shared-publisher request with 14 review cards and no catalogue writes", () => {
  const fixture = writeFitHouseFixture();
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "37313299039", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit };
  const contract = buildFitHouseSourceContract(fixture.directory, env);
  writeJson(path.join(fixture.directory, "automation-review-source-contract.json"), contract);
  const options = { sourceArtifactDir: fixture.directory, sourceRunId: env.GITHUB_RUN_ID, sourceArtifactId: "11336730617", sourceCommitSha: env.GITHUB_SHA, sourceArtifactDigest: "c".repeat(64), sourceContractSha256: fileSha(path.join(fixture.directory, "automation-review-source-contract.json")), output: path.join(fixture.directory, "output.json") };
  const source = verifyFitHouseSourceContract(options, new Date("2026-10-05T10:00:00Z"));
  const reviewBaselineRows = fixture.baselineRows.slice(0, 14);
  const baseline = {
    catalogueCounts: { products: 1337, product_variants: 3632, retailer_products: 3758, offers: 3758, price_history: 27401 },
    activeRows: [{ id: "900", retailer_id: "9", offer_id: "200", review_status: "PENDING", review_kind: "IDENTITY_CONFLICT", operation_type: "MANUAL_REVIEW_IDENTITY", reason_codes: "IDENTITY_CONFLICT", source_row_fingerprint: "d".repeat(64), superseded_by_review_id: null }],
    offers: reviewBaselineRows.map((row) => ({ id: row.offer_id, retailer_id: "9", retailer_product_id: row.mapping_id, product_id: row.offer_product_id, product_variant_id: row.offer_variant_id, price: row.price, shipping_cost: row.shipping_cost, total_price: row.total_price, in_stock: row.in_stock, url: row.url })),
    mappings: reviewBaselineRows.map((row) => ({ id: row.mapping_id, retailer_id: "9", product_id: row.mapping_product_id, product_variant_id: row.mapping_variant_id, external_product_id: row.external_product_id, external_variant_id: row.external_variant_id, external_sku: null, external_gtin: null, external_url: row.external_url })),
    products: reviewBaselineRows.map((row) => ({ id: row.offer_product_id, name: `Product ${row.offer_id}` })),
    variants: reviewBaselineRows.map((row) => ({ id: row.offer_variant_id, display_name: `Variant ${row.offer_id}`, flavour_label: null, flavour_code: null })),
  };
  const rows = buildFitHouseManifestRows(source, baseline, options);
  const output = buildFitHouseOutput(source, baseline, rows, options, env);
  assert.equal(rows.length, 14);
  assert.equal(rows.every((row) => row.operation_type === "UPDATE_STOCK" && row.reason_codes === "STOCK_CHANGE"), true);
  assert.equal(output.operations.CREATE, 14);
  assert.equal(output.operations.RESOLVE_BY_SOURCE, 0);
  assert.equal(output.request.operations.length, 14);
  assert.equal(output.request.expected_baseline.active_review_count, 1);
  assert.equal(output.request.operations.some((operation) => operation.expected.review_id === "900"), false);
  assert.equal(output.expected.catalogue_writes, 0);
  assert.equal(output.production_writes, 0);
  assert.equal(output.direct_rest_writes, 0);
});

function writeTenRepsFixture({ profileKey = "10-reps", scopeRows = null, reviewIds = null } = {}) {
  const selectedProfile = profileFor(profileKey), retailer = selectedProfile.retailer;
  const approvedCount = selectedProfile.approvedMappingCount;
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "ten-reps-review-source-"));
  const sourceFingerprint = "9".repeat(64);
  const reviewOfferIds = new Set(reviewIds || ["2853", "2854", "2855", "2856", "2857", "2858", "2859", "2896", "2897", "2898", "2913", "2914", "3384", "3388", "3496", "3627"]);
  const executableCount = approvedCount - reviewOfferIds.size;
  const offerIds = scopeRows ? scopeRows.map(row => String(row.offer_id)) : [
    ...reviewOfferIds,
    ...Array.from({ length: executableCount }, (_, index) => String(4000 + index)),
  ];
  const baselineRows = offerIds.map((offerId, index) => ({
    mapping_id: String(scopeRows?.[index].mapping_id || 5001 + index),
    retailer_id: retailer.id,
    mapping_product_id: String(scopeRows?.[index].canonical_product_id || 6001 + index),
    mapping_variant_id: String(scopeRows?.[index].canonical_variant_id || 7001 + index),
    external_product_id: scopeRows?.[index].external_product_id || `ten-product-${index + 1}`,
    external_variant_id: scopeRows?.[index].external_variant_id || `ten-variant-${index + 1}`,
    external_sku: null,
    external_gtin: null,
    external_options: null,
    external_url: `https://www.10reps.co.uk/product-${index + 1}`,
    offer_id: offerId,
    offer_product_id: String(scopeRows?.[index].canonical_product_id || 6001 + index),
    offer_variant_id: String(scopeRows?.[index].canonical_variant_id || 7001 + index),
    price: "10.00",
    shipping_cost: "3.99",
    total_price: "13.99",
    in_stock: true,
    url: `https://www.10reps.co.uk/product-${index + 1}`,
    last_checked_at: "2026-10-05T17:00:00.000Z",
  }));
  const byOffer = new Map(baselineRows.map((row) => [row.offer_id, row]));
  const reviewRows = [...reviewOfferIds].map((offerId) => ({
    offer_id: offerId,
    reason: "SOURCE_VARIANT_MISSING",
    external_product_id: byOffer.get(offerId).external_product_id,
    external_variant_id: byOffer.get(offerId).external_variant_id,
  }));
  const executionOfferIds = baselineRows.filter((row) => !reviewOfferIds.has(row.offer_id)).map((row) => row.offer_id);
  const report = {
    result: "PASS_WITH_REVIEW", mode: "dry-run", target: "production",
    source: { fingerprint: sourceFingerprint }, approved_mapping_count: approvedCount,
    deferred_changed_offer_ids: [], execution_offer_ids: executionOfferIds,
    verification_offer_ids: executionOfferIds, stock_change_offer_ids: [], executable_plan_count: executableCount,
    executed_plan_count: 0, review_row_count: reviewOfferIds.size, blocked_row_count: 0,
    classification: { VERIFY_NO_CHANGE: executableCount },
    review_rows: reviewRows,
  };
  const diagnostic = {
    result: "PASS", timestamp: "2026-10-05T17:01:00.000Z", failure_stage: null,
    approved_mapping_count: approvedCount, source: { fingerprint: sourceFingerprint }, database_writes_attempted: 0, database_writes_completed: 0, business_writes_completed: 0, control_writes_completed: 0, approvals_created: 0, approvals_consumed: 0, recovery_calls: 0,
    classifier_summary: { scope: { scope_row_ids: executionOfferIds, blocked_rows: 0, reconciled: true, reconciled_total: executableCount }, action_counts: report.classification, changed_row_ids: [], changed_rows: [] },
  };
  if (profileKey === "10-reps") {
    report.source.diagnostic = { final_http_status: 200, pagination_completed: true };
    report.discovery = { missing_variants: reviewOfferIds.size, missing_variants_review_only: reviewOfferIds.size, missing_variants_marked_unavailable: 0, catalogue_creates: 0 };
    Object.assign(diagnostic.source, { http_status: 200, pagination_completed: true });
    diagnostic.validator_result = "PASS";
    diagnostic.guard_results = [
      { guard: "SOURCE_HEALTH", result: "PASS" }, { guard: "VALIDATOR", result: "PASS" },
      { guard: "APPROVED_MAPPING_COVERAGE", result: "REVIEW_ISOLATED", expected: approvedCount, matched: approvedCount - reviewOfferIds.size, source_absent_review_rows: reviewOfferIds.size, source_absent_marked_unavailable: 0 },
    ];
  }
  const baseline = { schema_version: 1, kind: "retailer-offer-refresh-db-baseline", result: "PASS", profile: selectedProfile.postflightProfile, snapshot: { captured_at: "2026-10-05T17:00:59.000Z", retailer_id: retailer.id, retailer_name: retailer.name, row_count: approvedCount, rows: baselineRows }, evidence_hash: "e".repeat(64) };
  writeJson(path.join(directory, "production-dry-run.json"), report);
  writeJson(path.join(directory, "production-preflight-diagnostic.json"), diagnostic);
  writeJson(path.join(directory, "production-db-baseline.json"), baseline);
  return { directory, baselineRows, reviewRows };
}

test("10 Reps source adapter seals the fresh 934 safe plus 16 review partition without inferring changes", () => {
  const fixture = writeTenRepsFixture();
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "workflow_dispatch", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "37357956664", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit };
  const contract = buildFitHouseSourceContract(fixture.directory, env, "10-reps");
  assert.equal(contract.profile, "10-reps");
  assert.equal(contract.approved_mapping_count, 950);
  assert.equal(contract.executable_plan_count, 934);
  assert.equal(contract.review_row_count, 16);
  assert.deepEqual(contract.review_offer_ids, fixture.reviewRows.map((row) => row.offer_id).sort((a, b) => Number(a) - Number(b)));
  assert.equal(contract.catalogue_writes, 0);
});

function addCanonicalReviewEvidence(fixture) {
  const reportFile = path.join(fixture.directory, "production-dry-run.json");
  const report = JSON.parse(fs.readFileSync(reportFile, "utf8"));
  for (let index = 0; index < 2; index++) {
    const row = report.review_rows[index];
    const before = fixture.baselineRows.find(before => before.offer_id === row.offer_id);
    Object.assign(row, {
      reason: "CANONICAL_IDENTITY_CONFLICT", action: "BLOCK_IDENTITY_DRIFT",
      retailer_product_id: before.mapping_id, old_price: before.price, new_price: null,
      old_stock: before.in_stock, new_stock: null, proposed_offer: null,
      changed_fields: { price: false, stock: false, url: false, blocked: true },
      source_record_evidence: { canonical_identity: {
        reason: "CANONICAL_IDENTITY_CONFLICT", product_id: before.offer_product_id,
        variant_id: before.offer_variant_id, default_variant: true,
        active_explicit_variant_ids: Array.from({ length: index === 0 ? 11 : 1 }, (_, i) => String(100000 + index * 100 + i)),
      } },
    });
  }
  writeJson(reportFile, report);
  return { reportFile, report };
}

test("shared publication preserves two independently evidenced canonical conflicts as non-executable manual reviews", () => {
  const fixture = writeTenRepsFixture();
  const { report } = addCanonicalReviewEvidence(fixture);
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "123456", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit };
  const first = buildFitHouseSourceContract(fixture.directory, env, "10-reps");
  assert.equal(first.executable_plan_count, 934);
  assert.equal(first.review_row_count, 16);
  assert.equal(first.catalogue_writes, 0);
  assert.deepEqual(buildFitHouseSourceContract(fixture.directory, env, "10-reps"), first);
  const source = loadFitHouseSource(fixture.directory, "10-reps");
  const canonical = source.changedRows.filter(row => row.evidence_reason === "CANONICAL_IDENTITY_CONFLICT");
  assert.equal(canonical.length, 2);
  for (const row of canonical) {
    assert.equal(row.old_price, row.new_price);
    assert.equal(row.old_stock, row.new_stock);
    const card = source.profile.reviewCard({}, row);
    assert.equal(card.operationType, "MANUAL_REVIEW_IDENTITY");
    assert.equal(card.reasonCodes, "IDENTITY_CONFLICT");
    assert.equal(card.proposedState.automatic_action, false);
    assert.equal(card.proposedState.catalogue_action, "KEEP_UNCHANGED");
    assert.deepEqual(card.sourceRecordEvidence, report.review_rows.find(review => review.offer_id === row.offer_id).source_record_evidence);
  }
  assert.deepEqual(source.profile.classifierReviewReasons, ["MASS_OOS", "MASS_PRICE", "MASS_CHANGE"]);
  writeJson(path.join(fixture.directory, "automation-review-source-contract.json"), first);
  const options = { profile: "10-reps", sourceArtifactDir: fixture.directory, sourceRunId: env.GITHUB_RUN_ID, sourceArtifactId: "999999", sourceCommitSha: env.GITHUB_SHA, sourceArtifactDigest: "c".repeat(64), sourceContractSha256: fileSha(path.join(fixture.directory, "automation-review-source-contract.json")), output: path.join(fixture.directory, "output.json") };
  const bound = verifyFitHouseSourceContract(options, new Date("2026-10-05T18:00:00Z"));
  const baseline = publicationBaseline(fixture, "14");
  const rows = buildFitHouseManifestRows(bound, baseline, options);
  const output = buildFitHouseOutput(bound, baseline, rows, options, env);
  assert.equal(rows.filter(row => row.reason_codes === "IDENTITY_CONFLICT").length, 2);
  assert.equal(output.operations.CREATE, 16);
  assert.equal(output.expected.catalogue_writes, 0);
  assert.equal(output.production_writes, 0);
  assert.deepEqual(buildFitHouseOutput(bound, baseline, rows, options, env).request, output.request);
  const existing = { ...baseline, activeRows: rows.map((row, index) => ({ ...row, id: String(index + 1) })) };
  const repeated = buildFitHouseOutput(bound, existing, rows, options, env);
  assert.equal(repeated.operations.CREATE || 0, 0);
});

test("canonical publication refuses incomplete evidence, wrong identity, commercial changes and unknown conflict classes", () => {
  const mutations = [
    row => { delete row.source_record_evidence; },
    row => { row.source_record_evidence.canonical_identity.product_id = "999999"; },
    row => { row.source_record_evidence.canonical_identity.variant_id = "999999"; },
    row => { row.source_record_evidence.canonical_identity.default_variant = false; },
    row => { row.source_record_evidence.canonical_identity.active_explicit_variant_ids = []; },
    row => { row.source_record_evidence.canonical_identity.active_explicit_variant_ids = [row.source_record_evidence.canonical_identity.variant_id]; },
    row => { row.source_record_evidence.canonical_identity.active_explicit_variant_ids = ["123", "123"]; },
    row => { row.source_record_evidence.canonical_identity.active_explicit_variant_ids = [Number(row.source_record_evidence.canonical_identity.variant_id)]; },
    row => { row.proposed_offer = { in_stock: false }; },
    row => { row.changed_fields.stock = true; },
    row => { row.reason = "SOURCE_IDENTITY_DRIFT"; },
  ];
  for (const mutate of mutations) {
    const fixture = writeTenRepsFixture();
    const { reportFile, report } = addCanonicalReviewEvidence(fixture);
    mutate(report.review_rows[0]); writeJson(reportFile, report);
    assert.throws(() => loadFitHouseSource(fixture.directory, "10-reps"), /canonical review|review (reason|action) drifted/);
  }
});

test("10 Reps source adapter accepts safe executable stock changes alongside isolated source-missing reviews", () => {
  const fixture = writeTenRepsFixture();
  const reportPath = path.join(fixture.directory, "production-dry-run.json");
  const diagnosticPath = path.join(fixture.directory, "production-preflight-diagnostic.json");
  const report = JSON.parse(fs.readFileSync(reportPath, "utf8"));
  const diagnostic = JSON.parse(fs.readFileSync(diagnosticPath, "utf8"));
  const stockChangeIds = report.execution_offer_ids.slice(0, 97);
  const verificationIds = report.execution_offer_ids.slice(97);
  const baselineByOffer = new Map(fixture.baselineRows.map((row) => [row.offer_id, row]));
  const changedRows = stockChangeIds.map((offerId) => {
    const row = baselineByOffer.get(offerId);
    return {
      offer_id: offerId,
      retailer_product_id: row.mapping_id,
      external_product_id: row.external_product_id,
      external_variant_id: row.external_variant_id,
      action: "UPDATE_STOCK",
      changed_fields: { price: false, stock: true, url: false, blocked: false },
      old_price: row.price,
      new_price: row.price,
      old_stock: row.in_stock,
      new_stock: !row.in_stock,
    };
  });
  report.stock_change_offer_ids = stockChangeIds;
  report.verification_offer_ids = verificationIds;
  report.classification = { UPDATE_STOCK: 97, VERIFY_NO_CHANGE: 837 };
  diagnostic.classifier_summary.action_counts = report.classification;
  diagnostic.classifier_summary.changed_row_ids = stockChangeIds;
  diagnostic.classifier_summary.changed_rows = changedRows;
  writeJson(reportPath, report);
  writeJson(diagnosticPath, diagnostic);

  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "workflow_dispatch", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "37886686256", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit };
  const contract = buildFitHouseSourceContract(fixture.directory, env, "10-reps");
  assert.equal(contract.executable_plan_count, 934);
  assert.equal(contract.review_row_count, 16);

  report.verification_offer_ids.push(stockChangeIds[0]);
  writeJson(reportPath, report);
  assert.throws(() => buildFitHouseSourceContract(fixture.directory, env, "10-reps"), /changed and verified scopes overlap/);
});

test("10 Reps source adapter binds executable rows with source-missing and classifier-isolated MASS_OOS reviews", () => {
  const fixture = writeTenRepsFixture();
  const reportPath = path.join(fixture.directory, "production-dry-run.json");
  const diagnosticPath = path.join(fixture.directory, "production-preflight-diagnostic.json");
  const report = JSON.parse(fs.readFileSync(reportPath, "utf8"));
  const diagnostic = JSON.parse(fs.readFileSync(diagnosticPath, "utf8"));
  const baselineByOffer = new Map(fixture.baselineRows.map((row) => [row.offer_id, row]));
  const newlyReviewedIds = report.execution_offer_ids.slice(0, 17);
  const addedMissingIds = newlyReviewedIds.slice(0, 6);
  const massOosIds = newlyReviewedIds.slice(6);
  const executionIds = report.execution_offer_ids.slice(17);
  const executableStockIds = executionIds.slice(0, 3);
  const verificationIds = executionIds.slice(3);
  const stockRow = (offerId, reason) => {
    const row = baselineByOffer.get(offerId);
    return {
      offer_id: offerId,
      retailer_product_id: row.mapping_id,
      external_product_id: row.external_product_id,
      external_variant_id: row.external_variant_id,
      reason,
      action: "UPDATE_STOCK",
      changed_fields: { price: false, stock: true, url: false, blocked: false },
      old_price: row.price,
      new_price: row.price,
      old_stock: true,
      new_stock: false,
    };
  };
  const executableStockRows = executableStockIds.map((offerId) => stockRow(offerId, null));
  const massOosRows = massOosIds.map((offerId) => stockRow(offerId, "MASS_OOS"));
  const addedMissingRows = addedMissingIds.map((offerId) => {
    const row = baselineByOffer.get(offerId);
    return { offer_id: offerId, reason: "SOURCE_VARIANT_MISSING", external_product_id: row.external_product_id, external_variant_id: row.external_variant_id };
  });

  report.execution_offer_ids = executionIds;
  report.verification_offer_ids = verificationIds;
  report.stock_change_offer_ids = executableStockIds;
  report.executable_plan_count = 917;
  report.review_rows = [...report.review_rows, ...addedMissingRows, ...massOosRows];
  report.review_row_count = 33;
  report.classification = { VERIFY_NO_CHANGE: 914, UPDATE_STOCK: 3 };
  diagnostic.classifier_summary.scope.scope_row_ids = [...executionIds, ...massOosIds].sort((a, b) => Number(a) - Number(b));
  diagnostic.classifier_summary.scope.reconciled_total = 928;
  diagnostic.classifier_summary.action_counts = report.classification;
  diagnostic.classifier_summary.changed_rows = executableStockRows;
  diagnostic.classifier_summary.changed_row_ids = executableStockIds;
  writeJson(reportPath, report);
  writeJson(diagnosticPath, diagnostic);

  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "38532219108", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit };
  const contract = buildFitHouseSourceContract(fixture.directory, env, "10-reps");
  assert.equal(contract.executable_plan_count, 917);
  assert.equal(contract.review_row_count, 33);
  assert.equal(contract.review_offer_ids.length, 33);
  assert.equal(massOosIds.every((offerId) => contract.review_offer_ids.includes(offerId)), true);
  assert.equal(contract.catalogue_writes, 0);
});

test("shared mixed review profile publishes a quarantined compound row without blocking its safe sibling", () => {
  const fixture = writeTenRepsFixture();
  const reportPath = path.join(fixture.directory, "production-dry-run.json");
  const diagnosticPath = path.join(fixture.directory, "production-preflight-diagnostic.json");
  const report = JSON.parse(fs.readFileSync(reportPath, "utf8"));
  const diagnostic = JSON.parse(fs.readFileSync(diagnosticPath, "utf8"));
  const baselineByOffer = new Map(fixture.baselineRows.map((row) => [row.offer_id, row]));
  const compoundOfferId = report.execution_offer_ids[0];
  const safeSiblingOfferId = report.execution_offer_ids[1];
  const compoundBefore = baselineByOffer.get(compoundOfferId);
  const compoundReview = {
    offer_id: compoundOfferId,
    retailer_product_id: compoundBefore.mapping_id,
    external_product_id: compoundBefore.external_product_id,
    external_variant_id: compoundBefore.external_variant_id,
    reason: "MASS_OOS",
    action: "UPDATE_PRICE_AND_STOCK",
    changed_fields: { price: true, stock: true, url: false, blocked: false },
    old_price: compoundBefore.price,
    new_price: "9.50",
    old_stock: true,
    new_stock: false,
  };
  fixture.reviewRows.push(compoundReview);
  report.execution_offer_ids = report.execution_offer_ids.filter((offerId) => offerId !== compoundOfferId);
  report.verification_offer_ids = [...report.execution_offer_ids];
  report.executable_plan_count = 933;
  report.review_rows = [...report.review_rows, compoundReview];
  report.review_row_count = 17;
  report.classification = { VERIFY_NO_CHANGE: 933 };
  diagnostic.classifier_summary.scope.scope_row_ids = [...report.execution_offer_ids, compoundOfferId]
    .sort((a, b) => Number(a) - Number(b));
  diagnostic.classifier_summary.scope.reconciled_total = 934;
  diagnostic.classifier_summary.action_counts = report.classification;
  writeJson(reportPath, report);
  writeJson(diagnosticPath, diagnostic);

  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "workflow_dispatch", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "40290104261", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit };
  const contract = buildFitHouseSourceContract(fixture.directory, env, "10-reps");
  assert.equal(contract.review_offer_ids.includes(compoundOfferId), true);
  assert.equal(contract.catalogue_offer_ids.includes(safeSiblingOfferId), true);
  assert.equal(contract.review_offer_ids.includes(safeSiblingOfferId), false);

  writeJson(path.join(fixture.directory, "automation-review-source-contract.json"), contract);
  const options = { profile: "10-reps", sourceArtifactDir: fixture.directory, sourceRunId: env.GITHUB_RUN_ID, sourceArtifactId: "121513913371", sourceCommitSha: env.GITHUB_SHA, sourceArtifactDigest: "c".repeat(64), sourceContractSha256: fileSha(path.join(fixture.directory, "automation-review-source-contract.json")), output: path.join(fixture.directory, "output.json") };
  const source = verifyFitHouseSourceContract(options, new Date("2026-10-05T18:00:00Z"));
  const rows = buildFitHouseManifestRows(source, publicationBaseline(fixture, "14"), options);
  const compoundCard = rows.find((row) => row.offer_id === compoundOfferId);
  assert.equal(compoundCard.operation_type, "UPDATE_PRICE_AND_STOCK");
  assert.equal(compoundCard.reason_codes, "PRICE_AND_STOCK_CHANGE");
  assert.equal(compoundCard.before_state.price, "10.00");
  assert.equal(compoundCard.before_state.in_stock, true);
  assert.equal(compoundCard.proposed_state.price, "9.50");
  assert.equal(compoundCard.proposed_state.in_stock, false);
  assert.equal(compoundCard.source_evidence.reason, "MASS_OOS");
  assert.equal(compoundCard.impact_summary.executable, false);
});

test("10 Reps mixed review profile reuses the existing identity and stock review card contracts", () => {
  const profile = profileFor("10-reps");
  const before = { price: "10.00", in_stock: true, url: "https://www.10reps.co.uk/product" };
  const missing = profile.reviewCard(before, { action: "SOURCE_MISSING", new_price: "10.00", new_stock: true });
  const stock = profile.reviewCard(before, { action: "UPDATE_STOCK", new_price: "10.00", new_stock: false });
  assert.equal(missing.operationType, "MANUAL_REVIEW_IDENTITY");
  assert.equal(missing.reasonCodes, "SOURCE_MISSING");
  assert.equal(stock.operationType, "UPDATE_STOCK");
  assert.equal(stock.reasonCodes, "STOCK_CHANGE");
  assert.equal(profile.matchesActiveReview({ review_kind: "IDENTITY_CONFLICT", operation_type: "MANUAL_REVIEW_IDENTITY", reason_codes: ["SOURCE_MISSING"] }), true);
  assert.equal(profile.matchesActiveReview({ review_kind: "COMMERCIAL_CHANGE", operation_type: "UPDATE_STOCK", reason_codes: ["STOCK_CHANGE"] }), true);
});

test("10 Reps adapter builds exactly 16 shared-publisher identity-review cards and zero catalogue writes", () => {
  const fixture = writeTenRepsFixture();
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "workflow_dispatch", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "37357956664", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit };
  const contract = buildFitHouseSourceContract(fixture.directory, env, "10-reps");
  writeJson(path.join(fixture.directory, "automation-review-source-contract.json"), contract);
  const options = { profile: "10-reps", sourceArtifactDir: fixture.directory, sourceRunId: env.GITHUB_RUN_ID, sourceArtifactId: "11366475556", sourceCommitSha: env.GITHUB_SHA, sourceArtifactDigest: "c".repeat(64), sourceContractSha256: fileSha(path.join(fixture.directory, "automation-review-source-contract.json")), output: path.join(fixture.directory, "output.json") };
  const source = verifyFitHouseSourceContract(options, new Date("2026-10-05T18:00:00Z"));
  const reviewBaselineRows = fixture.baselineRows.filter((row) => fixture.reviewRows.some((review) => review.offer_id === row.offer_id));
  const baseline = {
    catalogueCounts: { products: 1337, product_variants: 3632, retailer_products: 3758, offers: 3758, price_history: 27401 },
    activeRows: [],
    offers: reviewBaselineRows.map((row) => ({ id: row.offer_id, retailer_id: "14", retailer_product_id: row.mapping_id, product_id: row.offer_product_id, product_variant_id: row.offer_variant_id, price: row.price, shipping_cost: row.shipping_cost, total_price: row.total_price, in_stock: row.in_stock, url: row.url })),
    mappings: reviewBaselineRows.map((row) => ({ id: row.mapping_id, retailer_id: "14", product_id: row.mapping_product_id, product_variant_id: row.mapping_variant_id, external_product_id: row.external_product_id, external_variant_id: row.external_variant_id, external_sku: null, external_gtin: null, external_url: row.external_url })),
    products: reviewBaselineRows.map((row) => ({ id: row.offer_product_id, name: `Product ${row.offer_id}` })),
    variants: reviewBaselineRows.map((row) => ({ id: row.offer_variant_id, display_name: `Variant ${row.offer_id}` })),
  };
  const rows = buildFitHouseManifestRows(source, baseline, options);
  const output = buildFitHouseOutput(source, baseline, rows, options, env);
  assert.equal(rows.length, 16);
  assert.equal(rows.every((row) => row.operation_type === "MANUAL_REVIEW_IDENTITY" && row.reason_codes === "SOURCE_MISSING"), true);
  assert.equal(rows.every((row) => row.before_state.in_stock === row.proposed_state.in_stock || row.proposed_state.catalogue_action === "KEEP_UNCHANGED"), true);
  assert.equal(output.operations.CREATE, 16);
  assert.equal(output.expected.catalogue_writes, 0);
  assert.equal(output.production_writes, 0);
  assert.equal(output.direct_rest_writes, 0);
});

test("10 Reps review evidence survives a later partial execution failure", () => {
  const fixture = writeTenRepsFixture();
  const outputFile = path.join(fixture.directory, "github-output.txt");
  fs.writeFileSync(outputFile, "");
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "workflow_dispatch", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "37364486648", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit, GITHUB_OUTPUT: outputFile };
  const binding = bindSharedRetailerSource(fixture.directory, env, "10-reps");

  writeJson(path.join(fixture.directory, "production-dry-run.json"), { result: "OVERWRITTEN_AFTER_PARTIAL_APPLY" });
  writeJson(path.join(fixture.directory, "production-preflight-diagnostic.json"), { result: "FAIL", error_code: "QUERY_READ_TIMEOUT" });

  const options = { profile: "10-reps", sourceArtifactDir: fixture.directory, sourceRunId: env.GITHUB_RUN_ID, sourceArtifactId: "11368880858", sourceCommitSha: env.GITHUB_SHA, sourceArtifactDigest: "c".repeat(64), sourceContractSha256: binding.contract_sha256, output: path.join(fixture.directory, "output.json") };
  const source = verifyFitHouseSourceContract(options, new Date("2026-10-05T18:00:00Z"));
  assert.equal(source.contract.evidence_stage, "pre-execution-review-classification");
  assert.equal(source.contract.review_row_count, 16);
  assert.equal(source.contract.executable_plan_count, 934);
});

function preparedTenPublication(fixture) {
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "37364486648", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit };
  const contract = buildFitHouseSourceContract(fixture.directory, env, "10-reps");
  writeJson(path.join(fixture.directory, "automation-review-source-contract.json"), contract);
  const options = { profile: "10-reps", sourceArtifactDir: fixture.directory, sourceRunId: env.GITHUB_RUN_ID, sourceArtifactId: "11368880858", sourceCommitSha: env.GITHUB_SHA, sourceArtifactDigest: "c".repeat(64), sourceContractSha256: fileSha(path.join(fixture.directory, "automation-review-source-contract.json")), output: path.join(fixture.directory, "output.json") };
  const source = verifyFitHouseSourceContract(options, new Date("2026-10-05T18:00:00Z"));
  const baseline = publicationBaseline(fixture, "14");
  const rows = buildFitHouseManifestRows(source, baseline, options);
  return { source, baseline, rows, options, env, output: buildFitHouseOutput(source, baseline, rows, options, env) };
}

test("owner-authorized publication prepares all 259 operations without filtering a 950-offer partition", () => {
  const fixture = writeTenRepsFixture({ reviewIds: Array.from({ length: 114 }, (_, i) => String(2823 + i)) });
  const prepared = preparedTenPublication(fixture);
  const { source, baseline, rows, options, env } = prepared;
  baseline.activeRows = [
    ...rows.slice(0, 109).map((row, i) => ({ ...row, id: String(8000 + i), source_row_fingerprint: "f".repeat(64) })),
    ...fixture.baselineRows.slice(114, 150).map((before, i) => ({ ...rows[0], id: String(9000 + i), offer_id: before.offer_id, source_row_fingerprint: "e".repeat(64) })),
  ];
  const first = buildFitHouseOutput(source, baseline, rows, options, env);
  const second = buildFitHouseOutput(source, baseline, rows, options, env);
  assert.equal(source.contract.catalogue_offer_ids.length, 950);
  assert.equal(source.contract.executable_plan_count, 836);
  assert.equal(first.publication_mode, "OWNER_AUTHORIZED_ARTIFACT_ONLY");
  assert.deepEqual(first.operations, { CREATE: 114, REFRESH: 0, SUPERSEDE: 109, RESOLVE_BY_SOURCE: 36, EXPIRE: 0 });
  assert.equal(first.request.operations.length, 259);
  assert.deepEqual(first.request, second.request);
  assert.equal(first.expected.catalogue_writes, 0);
  assert.equal(new Set(first.request.operations.filter(op => op.expected.review_id).map(op => op.expected.review_id)).size, 145);
});

test("a complete real manifest keeps both canonical conflicts as REVIEW_ONLY without an identity executor", () => {
  const scope = require("../config/retailers/10reps-approved-offer-manifest.json");
  const fixture = writeTenRepsFixture({ scopeRows: scope.rows, reviewIds: ["3399", "3545"] });
  addCanonicalReviewEvidence(fixture);
  const { rows, output } = preparedTenPublication(fixture);
  assert.deepEqual(rows.map(row => row.offer_id), ["3399", "3545"]);
  for (const row of rows) {
    assert.equal(row.operation_type, "MANUAL_REVIEW_IDENTITY");
    assert.equal(row.proposed_state.automatic_action, false);
    assert.equal(row.proposed_state.catalogue_action, "KEEP_UNCHANGED");
    assert.equal(row.source_price, null);
    assert.equal(row.proposed_variant_id, null);
  }
  assert.equal(output.publication_mode, "OWNER_AUTHORIZED_ARTIFACT_ONLY");
});

test("partial, unhealthy or SQL-rejected source cannot resolve an old review even with 950 declared IDs", () => {
  for (const mutate of [
    (report) => { report.source.diagnostic.pagination_completed = false; },
    (report) => { report.source.diagnostic.final_http_status = 429; },
    (_, diagnostic) => { diagnostic.source.pagination_completed = false; },
    (_, diagnostic) => { diagnostic.guard_results[0].result = "BLOCK"; },
    (_, diagnostic) => { diagnostic.guard_results.push({ guard: "SOURCE_HEALTH", result: "BLOCK" }); },
    (_, diagnostic) => { diagnostic.validator_result = "FAIL"; },
    (_, diagnostic) => { diagnostic.guard_results[2].matched--; },
    (_, diagnostic) => { diagnostic.guard_results[2].source_absent_marked_unavailable = 1; },
    (report) => { report.execution_offer_ids.pop(); },
  ]) {
    const fixture = writeTenRepsFixture();
    const reportPath = path.join(fixture.directory, "production-dry-run.json");
    const diagnosticPath = path.join(fixture.directory, "production-preflight-diagnostic.json");
    const report = JSON.parse(fs.readFileSync(reportPath)), diagnostic = JSON.parse(fs.readFileSync(diagnosticPath));
    mutate(report, diagnostic); writeJson(reportPath, report); writeJson(diagnosticPath, diagnostic);
    assert.throws(() => preparedTenPublication(fixture), /complete healthy|full approved source coverage|executable offer IDs|scope|partition/);
  }
});

test("capture time alone preserves problem fingerprints; changed global source evidence still versions cards", () => {
  const fixture = writeTenRepsFixture();
  const first = preparedTenPublication(fixture);
  const diagnosticPath = path.join(fixture.directory, "production-preflight-diagnostic.json");
  const diagnostic = JSON.parse(fs.readFileSync(diagnosticPath));
  diagnostic.timestamp = "2026-10-05T17:31:00Z"; writeJson(diagnosticPath, diagnostic);
  const later = preparedTenPublication(fixture);
  assert.deepEqual(later.rows.map(r => r.source_row_fingerprint), first.rows.map(r => r.source_row_fingerprint));
  later.baseline.activeRows = first.rows.map((r, i) => ({ ...r, id: String(8000 + i) }));
  const refresh = buildFitHouseOutput(later.source, later.baseline, later.rows, later.options, later.env);
  assert.deepEqual(refresh.operations, { CREATE: 0, REFRESH: 16, SUPERSEDE: 0, RESOLVE_BY_SOURCE: 0, EXPIRE: 0 });
  const reportPath = path.join(fixture.directory, "production-dry-run.json");
  const report = JSON.parse(fs.readFileSync(reportPath));
  report.source.fingerprint = diagnostic.source.fingerprint = "d".repeat(64);
  writeJson(reportPath, report); writeJson(diagnosticPath, diagnostic);
  const changed = preparedTenPublication(fixture);
  assert.notEqual(changed.rows[0].source_row_fingerprint, first.rows[0].source_row_fingerprint);
});

test("shared action prepares owner-only profiles without stopping automatic publishers or commercial refresh", () => {
  const yaml = require("js-yaml");
  const action = yaml.load(fs.readFileSync(path.join(process.cwd(), ".github/actions/publish-automation-review-queue/action.yml"), "utf8"));
  assert.equal(action.runs.steps.find(s => s.id === "reconciliation").run.includes("--mode=reconcile"), true);
  const publish = action.runs.steps.find(s => s.run?.includes("automation-review-reconciliation-apply.js"));
  assert.equal(publish.if, "${{ steps.reconciliation.outputs.publication_mode == 'AUTOMATIC' }}");
  for (const key of ["fit-house", "gladiator-nutrition", "holland-barrett", "gym-high", "discount-supplements"]) {
    assert.equal(profileFor(key).publicationMode, "AUTOMATIC", key);
  }
  const workflow = yaml.load(fs.readFileSync(path.join(process.cwd(), ".github/workflows/fit-house-offer-refresh.yml"), "utf8"));
  const job = workflow.jobs["ten-reps-offer-refresh"];
  const apply = job.steps.find(s => s.name === "Apply all approved 10 Reps offer refresh");
  assert.match(apply.if, /github.event_name == 'schedule'/);
  assert.doesNotMatch(apply.if, /publication_mode|review-only/);
  assert.equal(workflow.concurrency.group, "retailer-offer-production-write");
  const retry = yaml.load(fs.readFileSync(path.join(process.cwd(), ".github/workflows/automation-review-publication-retry.yml"), "utf8"));
  assert.equal(retry.concurrency.group, workflow.concurrency.group);
});

function hollandBarrettPublication(fixture) {
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "workflow_dispatch", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "43943093822", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit };
  const contract = buildFitHouseSourceContract(fixture.directory, env, "holland-barrett");
  writeJson(path.join(fixture.directory, "automation-review-source-contract.json"), contract);
  const options = { profile: "holland-barrett", sourceArtifactDir: fixture.directory, sourceRunId: env.GITHUB_RUN_ID, sourceArtifactId: "121513913371", sourceCommitSha: env.GITHUB_SHA, sourceArtifactDigest: "c".repeat(64), sourceContractSha256: fileSha(path.join(fixture.directory, "automation-review-source-contract.json")), output: path.join(fixture.directory, "output.json") };
  const source = verifyFitHouseSourceContract(options, new Date("2026-10-05T18:00:00Z"));
  const baseline = publicationBaseline(fixture, "16");
  const rows = buildFitHouseManifestRows(source, baseline, options);
  return { contract, source, rows, output: buildFitHouseOutput(source, baseline, rows, options, env) };
}

function discountMixedPartitionFixture(withMassOos = false) {
  // Retained run 46038176892/artifact 15217783355: 72 executable, 34 mass-price
  // reviews and three canonical conflicts. Reuse synthetic states, not raw source.
  const scope = require("../config/retailers/discount-supplements-approved-offer-manifest.json");
  const canonicalIds = ["762", "2537", "2538"];
  const oosIds = withMassOos ? ["808", "810", "866", "1498"] : [];
  const massIds = ["763", "792", "793", "794", "795", "803", "804", "805", "806", "827", "828", "829", "830", "831", "832", "833", "866", "867", "874", "888", "889", "894", "895", "896", "904", "905", "906", "1498", "1499", "1500", "1501", "1503", "1504", "1505"].filter(id => !oosIds.includes(id));
  const fixture = writeTenRepsFixture({ profileKey: "discount-supplements", scopeRows: scope.rows, reviewIds: [...canonicalIds, ...massIds, ...oosIds] });
  const reportPath = path.join(fixture.directory, "production-dry-run.json");
  const diagnosticPath = path.join(fixture.directory, "production-preflight-diagnostic.json");
  const report = JSON.parse(fs.readFileSync(reportPath));
  report.review_rows = report.review_rows.map((row, index) => {
    const before = fixture.baselineRows.find(x => x.offer_id === row.offer_id);
    if (oosIds.includes(row.offer_id)) return { ...row, retailer_product_id: before.mapping_id,
      reason: "MASS_OOS", action: "UPDATE_STOCK", old_price: before.price, new_price: before.price,
      old_stock: true, new_stock: false, changed_fields: { price: false, stock: true, url: false, blocked: false } };
    if (canonicalIds.includes(row.offer_id)) return { ...row, reason: "CANONICAL_IDENTITY_CONFLICT", action: "BLOCK_IDENTITY_DRIFT",
      proposed_offer: null, new_price: null, new_stock: null,
      changed_fields: { price: false, stock: false, url: false, blocked: true },
      source_record_evidence: { canonical_identity: { reason: "CANONICAL_IDENTITY_CONFLICT", product_id: before.offer_product_id,
        variant_id: before.offer_variant_id, default_variant: true, active_explicit_variant_ids: [String(900000 + index)] } } };
    return { ...row, reason: "MASS_PRICE", action: index === 3 ? "UPDATE_PRICE_AND_STOCK" : "UPDATE_PRICE",
      old_price: before.price, new_price: "11.00", old_stock: true, new_stock: index !== 3,
      changed_fields: { price: true, stock: index === 3, url: false, blocked: false } };
  });
  const diagnostic = JSON.parse(fs.readFileSync(diagnosticPath));
  Object.assign(diagnostic.classifier_summary.scope, {
    scope_row_ids: fixture.baselineRows.filter(x => !canonicalIds.includes(x.offer_id)).map(x => x.offer_id),
    total: 106, no_change: report.executable_plan_count, changed: massIds.length + oosIds.length, reconciled_total: 106,
    action_counts: { VERIFY_NO_CHANGE: report.executable_plan_count, UPDATE_PRICE: massIds.length - 1, UPDATE_PRICE_AND_STOCK: 1, ...(oosIds.length ? { UPDATE_STOCK: oosIds.length } : {}) },
  });
  writeJson(reportPath, report); writeJson(diagnosticPath, diagnostic);
  return { ...fixture, reportPath, diagnosticPath, canonicalIds, massIds, oosIds };
}

test("Discount run 46498742746 partition keeps 70 executable, 32 MASS_PRICE, four MASS_OOS and three identity reviews", t => {
  const fixture = discountMixedPartitionFixture(true);
  t.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  const source = loadFitHouseSource(fixture.directory, "discount-supplements");
  assert.equal(source.report.execution_offer_ids.length, 70);
  assert.equal(source.diagnostic.classifier_summary.scope.reconciled_total, 106);
  assert.equal(source.changedRows.length, 39);
  assert.equal(source.changedRows.filter(row => row.evidence_reason === "MASS_PRICE").length, 32);
  assert.deepEqual(source.changedRows.filter(row => row.evidence_reason === "MASS_OOS").map(row => row.offer_id), fixture.oosIds);
  assert.ok(source.changedRows.every(row => !source.report.execution_offer_ids.includes(row.offer_id)));
});

test("Discount retained 72 executable plus 34 MASS_PRICE and three canonical conflicts reuse mixed publication", t => {
  const fixture = discountMixedPartitionFixture();
  t.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main",
    GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "46038176892", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit,
    GITHUB_OUTPUT: path.join(fixture.directory, "github-output") };
  const bound = bindSharedRetailerSource(fixture.directory, env, "discount-supplements");
  const options = { profile: "discount-supplements", sourceArtifactDir: fixture.directory,
    sourceRunId: env.GITHUB_RUN_ID, sourceArtifactId: "15217783355", sourceCommitSha: env.GITHUB_SHA,
    sourceArtifactDigest: "c".repeat(64), sourceContractSha256: bound.contract_sha256, output: path.join(fixture.directory, "output.json") };
  const source = verifyFitHouseSourceContract(options, new Date("2026-10-05T18:00:00Z"));
  assert.equal(source.report.approved_mapping_count, 109);
  assert.equal(source.report.execution_offer_ids.length, 72);
  assert.equal(source.changedRows.length, 37);
  assert.ok([...fixture.canonicalIds, ...fixture.massIds].every(id => !source.report.execution_offer_ids.includes(id)));
  const baseline = publicationBaseline(fixture, "4"), rows = buildFitHouseManifestRows(source, baseline, options);
  const output = buildFitHouseOutput(source, baseline, rows, options, env);
  assert.equal(rows.filter(x => x.review_kind === "POLICY_REVIEW").length, 34);
  assert.equal(rows.filter(x => x.review_kind === "IDENTITY_CONFLICT").length, 3);
  assert.equal(output.expected.catalogue_writes, 0);
  assert.ok(output.request.operations.every(x => !x.execution_binding && x.row.proposed_state.automatic_action === false));
});

test("Discount mixed publication rejects count, missing, extra, duplicate, identity, action and partition drift", t => {
  const mutations = [
    (_, d) => { d.classifier_summary.scope.reconciled_total--; },
    (_, d) => { d.classifier_summary.scope.scope_row_ids.pop(); },
    (_, d) => { d.classifier_summary.scope.scope_row_ids.push("999999"); },
    (_, d) => { d.classifier_summary.scope.scope_row_ids[0] = "999999"; },
    (_, d) => { d.classifier_summary.scope.scope_row_ids.push(d.classifier_summary.scope.scope_row_ids[0]); },
    (r) => { r.review_rows[3].reason = "UNKNOWN_POLICY"; },
    (r) => { r.review_rows[3].offer_id = "999999"; },
    (r) => { r.review_rows[4] = structuredClone(r.review_rows[3]); },
    (r) => { r.execution_offer_ids[0] = r.review_rows[0].offer_id; r.verification_offer_ids = [...r.execution_offer_ids]; },
    (r) => { r.execution_offer_ids[0] = r.review_rows[3].offer_id; r.verification_offer_ids = [...r.execution_offer_ids]; },
    (_, d) => { d.classifier_summary.action_counts.VERIFY_NO_CHANGE--; },
    (r) => { r.executable_plan_count--; },
    (r) => { r.review_rows[3].external_variant_id = "changed-native-id"; },
  ];
  for (const mutate of mutations) {
    const fixture = discountMixedPartitionFixture(true);
    t.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
    const r = JSON.parse(fs.readFileSync(fixture.reportPath)), d = JSON.parse(fs.readFileSync(fixture.diagnosticPath));
    mutate(r, d); writeJson(fixture.reportPath, r); writeJson(fixture.diagnosticPath, d);
    assert.throws(() => loadFitHouseSource(fixture.directory, "discount-supplements"), /scope|IDs|partition|review|classification|actions|identity/);
  }
});

test("shared mixed publication rejects duplicate classifier IDs across its existing consumers", t => {
  for (const profileKey of ["discount-supplements", "fit-house", "gladiator-nutrition", "holland-barrett", "10-reps"]) {
    const fixture = writeTenRepsFixture({ profileKey });
    t.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
    assert.doesNotThrow(() => loadFitHouseSource(fixture.directory, profileKey), profileKey);
    const diagnosticPath = path.join(fixture.directory, "production-preflight-diagnostic.json");
    const diagnostic = JSON.parse(fs.readFileSync(diagnosticPath));
    diagnostic.classifier_summary.scope.scope_row_ids.push(diagnostic.classifier_summary.scope.scope_row_ids[0]);
    writeJson(diagnosticPath, diagnostic);
    assert.throws(() => loadFitHouseSource(fixture.directory, profileKey), /classifier IDs drifted/, profileKey);
  }
});

function gladiatorAggregateFixture(reason = "MASS_PRICE") {
  const scope = require("../config/retailers/gladiator-nutrition-approved-offer-manifest.json");
  // Natural run 44923097560: 187 unchanged offers and 416 isolated price changes.
  const fixture = writeTenRepsFixture({ profileKey: "gladiator-nutrition", scopeRows: scope.rows,
    reviewIds: scope.rows.slice(0, 416).map(row => String(row.offer_id)) });
  const reportPath = path.join(fixture.directory, "production-dry-run.json");
  const diagnosticPath = path.join(fixture.directory, "production-preflight-diagnostic.json");
  const report = JSON.parse(fs.readFileSync(reportPath, "utf8"));
  const beforeById = new Map(fixture.baselineRows.map(row => [row.offer_id, row]));
  report.review_rows = report.review_rows.map(row => ({ ...row, reason,
    retailer_product_id: beforeById.get(row.offer_id).mapping_id, action: "UPDATE_PRICE",
    changed_fields: { price: true, stock: false, url: false, blocked: false },
    old_price: "10.00", new_price: "11.00", old_stock: true, new_stock: true }));
  const diagnostic = JSON.parse(fs.readFileSync(diagnosticPath, "utf8"));
  Object.assign(diagnostic.classifier_summary.scope, {
    scope_row_ids: scope.rows.map(row => String(row.offer_id)), reconciled_total: 603,
  });
  writeJson(reportPath, report);
  writeJson(diagnosticPath, diagnostic);
  return { ...fixture, reportPath, diagnosticPath };
}

test("Gladiator natural 187/416 aggregate partition binds and publishes review-only cards without price authority", t => {
  for (const reason of ["MASS_PRICE", "MASS_CHANGE"]) {
    const fixture = gladiatorAggregateFixture(reason);
    t.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
    const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main",
      GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "44923097560", GITHUB_RUN_ATTEMPT: "1",
      GITHUB_SHA: SOURCE.commit, GITHUB_OUTPUT: path.join(fixture.directory, "github-output") };
    const bound = bindSharedRetailerSource(fixture.directory, env, "gladiator-nutrition");
    const contract = JSON.parse(fs.readFileSync(path.join(fixture.directory, "automation-review-source-contract.json"), "utf8"));
    assert.equal(contract.executable_plan_count, 187);
    assert.equal(contract.review_row_count, 416);
    assert.equal(contract.catalogue_offer_ids.length, 603);
    const options = { profile: "gladiator-nutrition", sourceArtifactDir: fixture.directory,
      sourceRunId: env.GITHUB_RUN_ID, sourceArtifactId: "999999", sourceCommitSha: env.GITHUB_SHA,
      sourceArtifactDigest: "c".repeat(64), sourceContractSha256: bound.contract_sha256,
      output: path.join(fixture.directory, "output.json") };
    const source = verifyFitHouseSourceContract(options, new Date("2026-10-05T18:00:00Z"));
    const baseline = publicationBaseline(fixture, "15");
    const rows = buildFitHouseManifestRows(source, baseline, options);
    const output = buildFitHouseOutput(source, baseline, rows, options, env);
    assert.equal(rows.length, 416);
    for (const card of rows) {
      assert.equal(card.review_kind, "POLICY_REVIEW");
      assert.equal(card.operation_type, "MANUAL_REVIEW");
      assert.equal(card.source_evidence.reason, reason);
      assert.equal(card.proposed_state.catalogue_action, "KEEP_UNCHANGED");
      assert.equal(card.proposed_state.automatic_action, false);
      assert.equal(card.source_price, null);
      assert.equal(card.proposed_state.price, undefined);
      assert.equal(card.proposed_state.offer, undefined);
    }
    assert.equal(output.operations.CREATE, 416);
    assert.equal(output.expected.catalogue_writes, 0);
    assert.ok(output.request.operations.every(operation => !operation.execution_binding));
    const repeated = buildFitHouseOutput(source, { ...baseline, activeRows: rows.map((row, index) => ({ ...row, id: String(index + 1) })) }, rows, options, env);
    assert.equal(repeated.operations.CREATE || 0, 0);
  }
});

test("Gladiator aggregate binding still rejects scope, identity, fingerprint, writes and unknown review drift", t => {
  const changes = [
    fixture => { const d = JSON.parse(fs.readFileSync(fixture.diagnosticPath)); d.classifier_summary.scope.reconciled_total = 187; writeJson(fixture.diagnosticPath, d); },
    fixture => { const r = JSON.parse(fs.readFileSync(fixture.reportPath)); r.review_rows[0].external_variant_id = "999999"; writeJson(fixture.reportPath, r); },
    fixture => { const d = JSON.parse(fs.readFileSync(fixture.diagnosticPath)); d.source.fingerprint = "0".repeat(64); writeJson(fixture.diagnosticPath, d); },
    fixture => { const d = JSON.parse(fs.readFileSync(fixture.diagnosticPath)); d.database_writes_completed = 1; writeJson(fixture.diagnosticPath, d); },
    fixture => { const r = JSON.parse(fs.readFileSync(fixture.reportPath)); r.review_rows[0].reason = "UNKNOWN_POLICY"; writeJson(fixture.reportPath, r); },
  ];
  for (const change of changes) {
    const fixture = gladiatorAggregateFixture();
    t.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
    change(fixture);
    assert.throws(() => loadFitHouseSource(fixture.directory, "gladiator-nutrition"), /drifted|identity drift|contains writes/);
  }
});

for (const reason of ["HARD_PRICE_ANOMALY", "CANONICAL_IDENTITY_CONFLICT"]) {
  test(`Gladiator ${reason} reuses non-executable cards and preserves exact evidence`, t => {
    const scope = require("../config/retailers/gladiator-nutrition-approved-offer-manifest.json");
    const fixture = writeTenRepsFixture({ profileKey: "gladiator-nutrition", scopeRows: scope.rows,
      reviewIds: scope.rows.slice(0, 2).map(row => String(row.offer_id)) });
    t.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
    const reportPath = path.join(fixture.directory, "production-dry-run.json");
    if (reason === "CANONICAL_IDENTITY_CONFLICT") addCanonicalReviewEvidence(fixture);
    else {
      const report = JSON.parse(fs.readFileSync(reportPath, "utf8"));
      report.review_rows = report.review_rows.map((row, index) => ({ ...row, reason,
        retailer_product_id: fixture.baselineRows[index].mapping_id, action: "BLOCK_SOURCE_ANOMALY",
        changed_fields: { price: true, stock: false, url: false, blocked: true },
        old_price: "10.00", new_price: "20.00", old_stock: true, new_stock: true }));
      writeJson(reportPath, report);
    }
    const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main",
      GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "123456", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit,
      GITHUB_OUTPUT: path.join(fixture.directory, "github-output") };
    const bound = bindSharedRetailerSource(fixture.directory, env, "gladiator-nutrition");
    const options = { profile: "gladiator-nutrition", sourceArtifactDir: fixture.directory,
      sourceRunId: env.GITHUB_RUN_ID, sourceArtifactId: "999999", sourceCommitSha: env.GITHUB_SHA,
      sourceArtifactDigest: "c".repeat(64), sourceContractSha256: bound.contract_sha256,
      output: path.join(fixture.directory, "output.json") };
    const source = verifyFitHouseSourceContract(options, new Date("2026-10-05T18:00:00Z"));
    const baseline = publicationBaseline(fixture, "15");
    const rows = buildFitHouseManifestRows(source, baseline, options);
    const output = buildFitHouseOutput(source, baseline, rows, options, env);
    assert.equal(source.contract.executable_plan_count, 601);
    assert.equal(rows.length, 2);
    for (const card of rows) {
      assert.equal(card.review_kind, reason === "HARD_PRICE_ANOMALY" ? "POLICY_REVIEW" : "IDENTITY_CONFLICT");
      assert.equal(card.operation_type, reason === "HARD_PRICE_ANOMALY" ? "MANUAL_REVIEW" : "MANUAL_REVIEW_IDENTITY");
      assert.equal(card.proposed_state.catalogue_action, "KEEP_UNCHANGED");
      assert.equal(card.proposed_state.review_only, true);
      assert.equal(card.proposed_state.automatic_action, false);
      assert.equal(card.source_price, null);
      assert.equal(card.proposed_state.offer, undefined);
      assert.equal(card.source_evidence.reason, reason);
      assert.equal(profileFor("gladiator-nutrition").matchesActiveReview(card), true);
    }
    assert.equal(output.expected.catalogue_writes, 0);
    assert.ok(output.request.operations.every(operation => !operation.execution_binding));
    const repeated = buildFitHouseOutput(source, { ...baseline, activeRows: rows.map((row, index) => ({ ...row, id: String(index + 1) })) }, rows, options, env);
    assert.equal(repeated.operations.CREATE || 0, 0);
    if (reason === "CANONICAL_IDENTITY_CONFLICT") {
      const report = JSON.parse(fs.readFileSync(reportPath, "utf8"));
      report.review_rows[0].source_record_evidence.canonical_identity.variant_id = "999999";
      writeJson(reportPath, report);
      assert.throws(() => loadFitHouseSource(fixture.directory, "gladiator-nutrition"), /canonical review evidence is incomplete/);
    }
  });
}

test("H&B reuses the complete shared publication contract for 217 safe and two missing-source rows", () => {
  const scope = require("../config/retailers/holland-barrett-existing-offer-manifest.json");
  const fixture = writeTenRepsFixture({ profileKey: "holland-barrett", scopeRows: scope.rows, reviewIds: ["4661", "4678"] });
  const { contract, rows, output } = hollandBarrettPublication(fixture);
  assert.equal(contract.approved_mapping_count, 219);
  assert.equal(contract.executable_plan_count, 217);
  assert.equal(contract.review_row_count, 2);
  assert.equal(rows.length, 2);
  assert.equal(output.request.retailer.id, "16");
  assert.equal(output.expected.catalogue_writes, 0);
  assert.ok(rows.every(row => row.review_kind === "IDENTITY_CONFLICT" && row.operation_type === "MANUAL_REVIEW_IDENTITY" && row.proposed_state.catalogue_action === "KEEP_UNCHANGED"));
  assert.ok(output.request.operations.every(operation => !operation.execution_binding));
});

test("H&B source, identity and price/delivery policy reviews retain evidence without executable offers", () => {
  const scope = require("../config/retailers/holland-barrett-existing-offer-manifest.json");
  const expected = { SOURCE_RECORD_INVALID: "SOURCE_FAILURE", SOURCE_IDENTITY_DRIFT: "IDENTITY_CONFLICT", SHIPPING_POLICY_DRIFT: "POLICY_REVIEW", HARD_PRICE_ANOMALY: "POLICY_REVIEW", MASS_PRICE: "POLICY_REVIEW", MASS_CHANGE: "POLICY_REVIEW" };
  for (const [reason, kind] of Object.entries(expected)) {
    const reviewId = String(scope.rows[0].offer_id);
    const fixture = writeTenRepsFixture({ profileKey: "holland-barrett", scopeRows: scope.rows, reviewIds: [reviewId] });
    const reportPath = path.join(fixture.directory, "production-dry-run.json"), diagnosticPath = path.join(fixture.directory, "production-preflight-diagnostic.json");
    const report = JSON.parse(fs.readFileSync(reportPath, "utf8"));
    const evidence = { validation: { status: reason === "SOURCE_RECORD_INVALID" ? "INVALID" : "VALID", identity_status: reason === "SOURCE_IDENTITY_DRIFT" ? "DRIFT" : "VERIFIED" }, expected_offer: { price: "10.00", in_stock: true }, observed_offer: { price: "20.00", shipping_cost: null, in_stock: null } };
    Object.assign(report.review_rows[0], { reason, action: "BLOCK_SOURCE_ANOMALY", old_price: "10.00", new_price: null, old_stock: true, new_stock: null, source_record_evidence: evidence });
    writeJson(reportPath, report);
    if (["MASS_PRICE", "MASS_CHANGE"].includes(reason)) {
      const diagnostic = JSON.parse(fs.readFileSync(diagnosticPath, "utf8"));
      diagnostic.classifier_summary.scope.scope_row_ids = scope.rows.map(row => String(row.offer_id));
      diagnostic.classifier_summary.scope.reconciled_total = 219;
      writeJson(diagnosticPath, diagnostic);
    }
    const { rows, output } = hollandBarrettPublication(fixture);
    assert.equal(rows.length, 1, reason);
    const card = rows[0];
    assert.equal(card.review_kind, kind, reason);
    assert.equal(card.review_status, "PENDING", reason);
    assert.equal(card.proposed_state.catalogue_action, "KEEP_UNCHANGED", reason);
    assert.equal(card.proposed_state.automatic_action, false, reason);
    assert.equal(card.source_price, null, reason);
    assert.equal(card.proposed_state.price, undefined, reason);
    assert.equal(card.proposed_state.in_stock, undefined, reason);
    assert.equal(card.proposed_state.offer, undefined, reason);
    assert.deepEqual(card.source_evidence.source_record_check, evidence, reason);
    assert.ok(output.request.operations.every(operation => !operation.execution_binding), reason);
    assert.equal(profileFor("holland-barrett").matchesActiveReview(card), true, reason);
  }
});

test("preparation-only H&B blocks both publication modes before any database or credential access", async t => {
  const filename = path.join(process.cwd(), "scripts/automation-review-reconciliation-apply.js");
  const fixtureModule = { exports: {} }, localRequire = require("node:module").createRequire(filename);
  const profiles = require("./lib/automation-review-publication-profiles");
  require("node:vm").runInNewContext(fs.readFileSync(filename, "utf8"), {
    module: fixtureModule, exports: fixtureModule.exports, __filename: filename, __dirname: path.dirname(filename),
    require(name) { return name === "./lib/automation-review-publication-profiles"
      ? { ...profiles, profileForRetailerId(id) { const profile = profiles.profileForRetailerId(id); return profile ? { ...profile, publicationEnabled: false } : profile; } }
      : localRequire(name); },
    process, console, Buffer, URL,
  }, { filename });
  const { run } = fixtureModule.exports;
  const file = path.join(process.cwd(), "tmp", `hb-publication-disabled-${process.pid}.json`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ request: { retailer: { id: "16" } } }), { flag: "wx" });
  t.after(() => fs.unlinkSync(file));
  for (const mode of ["same-run", "authorized-artifact-retry"]) {
    await assert.rejects(run({ input: file, output: file + ".output", mode }, { client: new Proxy({}, { get() { assert.fail("Database access before preparation guard"); } }) }), /REVIEW_PUBLICATION_PROFILE_NOT_ACTIVATED/);
  }
});

function writeWheyOkayFixture() {
  const { canonicalHash } = require("./jons-offer-refresh");
  const { sealImmutablePreflight } = require("./whey-okay-offer-refresh");
  const wheyConfig = require("../config/retailers/whey-okay-offer-sync.json");
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "whey-okay-review-source-"));
  const sourceFingerprint = "7".repeat(64);
  const commit = "6".repeat(40);
  const capturedAt = "2026-10-06T10:00:00.000Z";
  const reviewOfferIds = new Set(Array.from({ length: 10 }, (_, index) => String(5100 + index)));
  const offerIds = [...reviewOfferIds, ...Array.from({ length: 579 }, (_, index) => String(6000 + index))];
  const baselineRows = offerIds.map((offerId, index) => ({
    mapping_id: String(8000 + index), retailer_id: "3",
    mapping_product_id: String(9000 + index), mapping_variant_id: String(10000 + index),
    external_product_id: `whey-product-${index + 1}`, external_variant_id: `whey-variant-${index + 1}`,
    external_sku: null, external_gtin: null, external_options: null,
    external_url: `https://wheyokay.com/item-${index + 1}-p.asp`, offer_id: offerId,
    offer_product_id: String(9000 + index), offer_variant_id: String(10000 + index),
    price: "19.99", shipping_cost: "3.99", total_price: "23.98", in_stock: true,
    url: `https://wheyokay.com/item-${index + 1}-p.asp`, last_checked_at: capturedAt,
  }));
  const byOffer = new Map(baselineRows.map((row) => [row.offer_id, row]));
  const reviewRows = [...reviewOfferIds].map((offerId) => ({
    offer_id: offerId, reason: "SOURCE_VARIANT_MISSING",
    external_product_id: byOffer.get(offerId).external_product_id,
    external_variant_id: byOffer.get(offerId).external_variant_id,
  }));
  const executableRows = baselineRows.filter((row) => !reviewOfferIds.has(row.offer_id)).map((row) => ({
    offer_id: row.offer_id, action: "VERIFY_NO_CHANGE",
    atomic_plan: { meta: { source_snapshot_sha256: sourceFingerprint, source_captured_at: capturedAt } },
  }));
  const artifactCore = { source_snapshot_fingerprint: sourceFingerprint, source_captured_at: capturedAt, rows: executableRows };
  const run = {
    target: "production", capturedAt, feed: { semantic_fingerprint: sourceFingerprint },
    artifacts: [{ ...artifactCore, artifact_fingerprint: canonicalHash(artifactCore) }],
    approvedManifestSha256: wheyConfig.manifest_sha256, manifestFingerprint: "5".repeat(64),
    reviewedMassOos: null, isolateUnsafe: true, head: commit, approvedMappingCount: 589,
    classification: {
      rows: executableRows,
      quarantined_rows: reviewRows,
    },
    discovery: { missing_rows: reviewRows.map((row) => ({ offer_id: row.offer_id })) },
  };
  const report = {
    result: "PASS_WITH_REVIEW", mode: "dry-run", target: "production",
    source: { semantic_fingerprint: sourceFingerprint }, approved_mapping_count: 589,
    executable_plan_count: 579, executed_plan_count: 0, review_row_count: 10,
    blocked_row_count: 0, classification: { VERIFY_NO_CHANGE: 579 }, review_rows: reviewRows,
  };
  const diagnostic = {
    result: "PASS", timestamp: capturedAt, completed_at: "2026-10-06T10:01:00.000Z", failure_stage: null,
    commit, approved_mapping_count: 589, source: { semantic_fingerprint: sourceFingerprint },
    database_writes_attempted: 0, database_writes_completed: 0, business_writes_completed: 0,
    control_writes_completed: 0, approvals_created: 0, approvals_consumed: 0, recovery_calls: 0,
  };
  const baseline = { schema_version: 1, kind: "retailer-offer-refresh-db-baseline", result: "PASS", profile: "whey-okay", snapshot: { captured_at: capturedAt, retailer_id: "3", retailer_name: "Whey Okay", row_count: 589, rows: baselineRows }, evidence_hash: "4".repeat(64) };
  writeJson(path.join(directory, "production-preflight-dry-run.json"), report);
  writeJson(path.join(directory, "production-preflight-diagnostic.json"), diagnostic);
  writeJson(path.join(directory, "production-db-baseline.json"), baseline);
  writeJson(path.join(directory, "production-preflight-immutable.json"), sealImmutablePreflight(run));
  return { directory, baselineRows, reviewRows, commit };
}

test("Whey Okay profile seals exactly 579 executable rows plus 10 source-missing reviews", () => {
  const fixture = writeWheyOkayFixture();
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "workflow_dispatch", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "37440000001", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: fixture.commit };
  const contract = buildFitHouseSourceContract(fixture.directory, env, "whey-okay");
  assert.equal(contract.profile, "whey-okay");
  assert.equal(contract.workflow, ".github/workflows/whey-okay-offer-refresh.yml");
  assert.equal(contract.executable_plan_count, 579);
  assert.equal(contract.review_row_count, 10);
  assert.deepEqual(contract.review_offer_ids, fixture.reviewRows.map((row) => row.offer_id));
  assert.equal(contract.catalogue_writes, 0);
});

test("Whey Okay profile creates review-only source-missing cards and rejects immutable scope drift", () => {
  const fixture = writeWheyOkayFixture();
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "workflow_dispatch", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "37440000001", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: fixture.commit };
  const contract = buildFitHouseSourceContract(fixture.directory, env, "whey-okay");
  writeJson(path.join(fixture.directory, "automation-review-source-contract.json"), contract);
  const options = { profile: "whey-okay", sourceArtifactDir: fixture.directory, sourceRunId: env.GITHUB_RUN_ID, sourceArtifactId: "11400000001", sourceCommitSha: env.GITHUB_SHA, sourceArtifactDigest: "3".repeat(64), sourceContractSha256: fileSha(path.join(fixture.directory, "automation-review-source-contract.json")), output: path.join(fixture.directory, "output.json") };
  const source = verifyFitHouseSourceContract(options, new Date("2026-10-06T11:00:00Z"));
  const reviewBaselineRows = fixture.baselineRows.filter((row) => fixture.reviewRows.some((review) => review.offer_id === row.offer_id));
  const baseline = {
    catalogueCounts: { products: 1337, product_variants: 3632, retailer_products: 3758, offers: 3758, price_history: 27401 }, activeRows: [],
    offers: reviewBaselineRows.map((row) => ({ id: row.offer_id, retailer_id: "3", retailer_product_id: row.mapping_id, product_id: row.offer_product_id, product_variant_id: row.offer_variant_id, price: row.price, shipping_cost: row.shipping_cost, total_price: row.total_price, in_stock: row.in_stock, url: row.url })),
    mappings: reviewBaselineRows.map((row) => ({ id: row.mapping_id, retailer_id: "3", product_id: row.mapping_product_id, product_variant_id: row.mapping_variant_id, external_product_id: row.external_product_id, external_variant_id: row.external_variant_id, external_sku: null, external_gtin: null, external_url: row.external_url })),
    products: reviewBaselineRows.map((row) => ({ id: row.offer_product_id, name: `Product ${row.offer_id}` })),
    variants: reviewBaselineRows.map((row) => ({ id: row.offer_variant_id, display_name: `Variant ${row.offer_id}` })),
  };
  const rows = buildFitHouseManifestRows(source, baseline, options);
  const output = buildFitHouseOutput(source, baseline, rows, options, env);
  assert.equal(rows.length, 10);
  assert.equal(rows.every((row) => row.operation_type === "MANUAL_REVIEW_IDENTITY" && row.reason_codes === "SOURCE_MISSING" && row.proposed_state.catalogue_action === "KEEP_UNCHANGED"), true);
  assert.equal(output.operations.CREATE, 10);
  assert.equal(output.expected.catalogue_writes, 0);

  // Incident: historical SOURCE_MISSING cards outside the sealed 589 offers
  // must remain visible and untouched, without extending this publisher's scope.
  const protectedRows = [
    { ...rows[0], id: "685", offer_id: "119" },
    { ...rows[0], id: "870", offer_id: "428" },
  ].map(row => ({ ...row, review_kind: "SOURCE_FAILURE", operation_type: "SOURCE_MISSING" }));
  assert.equal(protectedRows.every(row => !contract.catalogue_offer_ids.includes(row.offer_id)), true);
  baseline.activeRows = protectedRows;
  const scopedOutput = buildFitHouseOutput(source, baseline, rows, options, env);
  assert.equal(scopedOutput.operations.CREATE, 10);
  assert.equal(scopedOutput.request.expected_baseline.active_review_count, 2);
  assert.equal(scopedOutput.expected.final_active_review_count, 12);
  assert.deepEqual(scopedOutput.lifecycle_consistency.outside_catalogue_review_ids, ["685", "870"]);
  assert.equal(scopedOutput.request.operations.some(op => ["685", "870"].includes(op.expected.review_id)), false);
  assert.throws(() => buildFitHouseOutput(source, baseline, [{ ...rows[0], offer_id: "119" }], options, env), /outside the fresh catalogue scope/);
  baseline.activeRows.push({ ...rows[0], id: "999", review_kind: "SOURCE_FAILURE", operation_type: "MANUAL_REVIEW", reason_codes: "SOURCE_FAILURE" });
  assert.throws(() => buildFitHouseOutput(source, baseline, rows, options, env), /outside this lifecycle/);

  const immutablePath = path.join(fixture.directory, "production-preflight-immutable.json");
  const immutable = JSON.parse(fs.readFileSync(immutablePath, "utf8"));
  immutable.run.classification.rows.pop();
  writeJson(immutablePath, immutable);
  assert.throws(() => buildFitHouseSourceContract(fixture.directory, env, "whey-okay"), /payload hash mismatch/);
});

function publicationBaseline(fixture, retailerId) {
  const reviewIds = new Set(fixture.reviewRows.map((row) => String(row.offer_id)));
  const selected = fixture.baselineRows.filter((row) => reviewIds.has(String(row.offer_id)));
  return {
    catalogueCounts: { products: 1337, product_variants: 3632, retailer_products: 3758, offers: 3758, price_history: 27401 },
    activeRows: [],
    offers: selected.map((row) => ({ id: row.offer_id, retailer_id: retailerId, retailer_product_id: row.mapping_id, product_id: row.offer_product_id, product_variant_id: row.offer_variant_id, price: row.price, shipping_cost: row.shipping_cost, total_price: row.total_price, in_stock: row.in_stock, url: row.url })),
    mappings: selected.map((row) => ({ id: row.mapping_id, retailer_id: retailerId, product_id: row.mapping_product_id, product_variant_id: row.mapping_variant_id, external_product_id: row.external_product_id, external_variant_id: row.external_variant_id, external_sku: null, external_gtin: null, external_url: row.external_url })),
    products: selected.map((row) => ({ id: row.offer_product_id, name: `Product ${row.offer_id}` })),
    variants: selected.map((row) => ({ id: row.offer_variant_id, display_name: `Variant ${row.offer_id}` })),
  };
}

function writeSimplyReviewFixture(reviewIds = ["1001", "1002", "1003"]) {
  const scopeRows = Array.from({ length: profileFor("simply-supplements").approvedMappingCount }, (_, index) => ({ offer_id: String(1001 + index) }));
  const fixture = writeTenRepsFixture({ profileKey: "simply-supplements", scopeRows, reviewIds });
  const reportFile = path.join(fixture.directory, "production-dry-run.json");
  const diagnosticFile = path.join(fixture.directory, "production-preflight-diagnostic.json");
  const baselineFile = path.join(fixture.directory, "production-db-baseline.json");
  const report = JSON.parse(fs.readFileSync(reportFile, "utf8"));
  const diagnostic = JSON.parse(fs.readFileSync(diagnosticFile, "utf8"));
  const baseline = JSON.parse(fs.readFileSync(baselineFile, "utf8"));
  report.result = reviewIds.length ? "PASS_WITH_REVIEW" : "PASS";
  report.approved_manifest_sha256 = require("../config/retailers/simply-supplements-offer-sync.json").manifest_sha256;
  for (const row of baseline.snapshot.rows) {
    row.url = row.external_url = `https://www.simplysupplements.co.uk/products/test-${row.offer_id}?variant=${row.external_variant_id}`;
  }
  fixture.baselineRows = baseline.snapshot.rows;
  report.source.diagnostic = { pagination_completed: true, final_http_status: 200 };
  Object.assign(diagnostic.source, { http_status: 200, pagination_completed: true });
  report.discovery = { catalogue_creates: 0, missing_variants: reviewIds.length, missing_variants_review_only: reviewIds.length, missing_variants_marked_unavailable: 0 };
  for (const row of report.review_rows) Object.assign(row, {
    retailer_product_id: baseline.snapshot.rows.find(before => before.offer_id === row.offer_id).mapping_id,
    old_price: "10.00", old_stock: true,
    action: "BLOCK_SOURCE_ANOMALY", changed_fields: { price: false, stock: false, url: false, blocked: true },
    new_price: null, new_stock: null, proposed_offer: null,
  });
  diagnostic.guard_results = [
    { guard: "SOURCE_HEALTH", result: "PASS" },
    { guard: "APPROVED_MAPPING_COVERAGE", result: reviewIds.length ? "REVIEW_ISOLATED" : "PASS", expected: scopeRows.length, matched: scopeRows.length - reviewIds.length, source_absent_review_rows: reviewIds.length, source_absent_marked_unavailable: 0 },
    { guard: "VALIDATOR", result: "PASS" },
  ];
  diagnostic.validator_result = "PASS";
  writeJson(reportFile, report); writeJson(diagnosticFile, diagnostic); writeJson(baselineFile, baseline);
  return { ...fixture, report, diagnostic, reportFile, diagnosticFile, baselineFile };
}

test("Simply publication policy v3 retains 117 executable and three missing-source manual reviews without changing BLOCK/0", async () => {
  const fixture = writeSimplyReviewFixture();
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "123456", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit, DURABLE_SEALED_ARTIFACTS_ENFORCEMENT: "ON" };
  const contract = buildFitHouseSourceContract(fixture.directory, env, "simply-supplements");
  assert.equal(contract.approved_mapping_count, 120);
  assert.equal(contract.executable_plan_count, 117);
  assert.equal(contract.review_row_count, 3);
  writeJson(path.join(fixture.directory, "automation-review-source-contract.json"), contract);
  const options = { profile: "simply-supplements", sourceArtifactDir: fixture.directory, sourceRunId: env.GITHUB_RUN_ID, sourceArtifactId: "999999", sourceCommitSha: env.GITHUB_SHA, sourceArtifactDigest: "c".repeat(64), sourceContractSha256: fileSha(path.join(fixture.directory, "automation-review-source-contract.json")), output: path.join(fixture.directory, "output.json") };
  const source = verifyFitHouseSourceContract(options, new Date("2026-10-05T18:00:00Z"));
  const baseline = publicationBaseline(fixture, "7");
  const rows = buildFitHouseManifestRows(source, baseline, options);
  for (const mode of [undefined, "OFF"]) {
    const prepared = buildFitHouseOutput(source, baseline, rows, options, { ...env, DURABLE_SEALED_ARTIFACTS_ENFORCEMENT: mode });
    assert.equal(prepared.publication_mode, "AUTOMATIC");
    assert.equal(prepared.durable_sealed_artifact_contract, undefined);
    assert.equal(prepared.production_writes, 0);
  }
  const output = buildFitHouseOutput(source, baseline, rows, options, env);
  assert.equal(output.publication_mode, "AUTOMATIC");
  assert.equal(output.durable_sealed_artifact_contract.requirement, "DURABLE_REQUIRED");
  assert.equal(output.durable_sealed_artifact_contract.artifact_kind, "REVIEW_REGISTRATION");
  assert.equal(output.operations.CREATE, 3);
  assert.equal(output.expected.catalogue_writes, 0);
  assert.equal(output.production_writes, 0);
  assert.ok(rows.every(row => row.reason_codes === "SOURCE_MISSING"
    && row.operation_type === "MANUAL_REVIEW_IDENTITY" && row.source_price === null
    && row.proposed_state.catalogue_action === "KEEP_UNCHANGED" && row.proposed_state.automatic_action === false));
  assert.deepEqual(buildFitHouseOutput(source, baseline, rows, options, env).request, output.request);
  const existing = { ...baseline, activeRows: rows.map((row, index) => ({ ...row, id: String(index + 1) })) };
  assert.equal(buildFitHouseOutput(source, existing, rows, options, env).operations.CREATE || 0, 0);
  const { guardDependentMutation, createSealedArtifactsService } = require("./lib/sealed-artifacts");
  const { createInMemorySealedArtifactAdapters } = require("./lib/sealed-artifacts/testing");
  for (const failure of [{ failWrite: true }, { failRegistryInsert: true }]) {
    let mutationCalls = 0;
    const adapters = createInMemorySealedArtifactAdapters(failure);
    await assert.rejects(guardDependentMutation({ artifact: output, exactBytes: Buffer.from(JSON.stringify(output)), serviceFactory: () => createSealedArtifactsService(adapters), mutation: () => { mutationCalls++; } }), /injected/);
    assert.equal(mutationCalls, 0);
  }
  const adapters = createInMemorySealedArtifactAdapters();
  const verifyBeforeMutation = () => guardDependentMutation({ artifact: output, exactBytes: Buffer.from(JSON.stringify(output)), serviceFactory: () => createSealedArtifactsService(adapters), mutation: ({ durableIdentity }) => {
    assert.equal(durableIdentity.status, "DURABLY_SEALED");
    assert.equal(adapters.controls.registryCount(), 1);
  } });
  await verifyBeforeMutation(); await verifyBeforeMutation();
  assert.equal(adapters.controls.objectCount(), 1);
  assert.equal(adapters.controls.registryCount(), 1);
  const policy = require("../config/retailers/simply-supplements-offer-sync.json").discovery_policy;
  assert.equal(policy.missing_mapped_variant_mode, "BLOCK");
  assert.equal(policy.maximum_missing_mapped_variants, 0);
  assert.equal(policy.maximum_missing_mapped_variant_ratio, 0);
});

test("Simply publication refuses incomplete or unhealthy sources, synthetic OOS, changed scope and unverified conflict types", () => {
  const mutations = [
    f => { f.report.source.diagnostic.pagination_completed = false; },
    f => { f.report.source.diagnostic.final_http_status = 429; },
    f => { f.diagnostic.guard_results[0].result = "BLOCK"; },
    f => { f.diagnostic.validator_result = "FAIL"; },
    f => { f.diagnostic.guard_results.pop(); },
    f => { f.report.discovery.missing_variants_marked_unavailable = 1; },
    f => { f.report.discovery.catalogue_creates = 1; },
    f => { f.diagnostic.guard_results[1].matched = 116; },
    f => { f.report.review_rows[0].reason = "CANONICAL_IDENTITY_CONFLICT"; },
    f => { f.report.review_rows.pop(); },
    f => { f.diagnostic.database_writes_attempted = 1; },
    f => { f.report.approved_manifest_sha256 = "f".repeat(64); },
    f => { f.report.execution_offer_ids.pop(); },
    f => { f.report.execution_offer_ids.push("999999"); },
    f => { f.report.execution_offer_ids[0] = f.report.review_rows[0].offer_id; },
    f => { f.report.review_rows[1] = structuredClone(f.report.review_rows[0]); },
    f => { f.report.review_rows[0].external_variant_id = "changed-native-id"; },
    f => { f.diagnostic.classifier_summary.scope.scope_row_ids.push(f.diagnostic.classifier_summary.scope.scope_row_ids[0]); },
    f => { f.diagnostic.classifier_summary.action_counts.VERIFY_NO_CHANGE--; },
    f => { f.report.executable_plan_count--; },
    f => { f.report.discovery.missing_variants--; },
  ];
  for (const mutate of mutations) {
    const fixture = writeSimplyReviewFixture(); mutate(fixture);
    writeJson(fixture.reportFile, fixture.report); writeJson(fixture.diagnosticFile, fixture.diagnostic);
    assert.throws(() => buildFitHouseSourceContract(fixture.directory, { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "123456", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit }, "simply-supplements"), /publication requires|source-missing|review (reason|row count) drifted|contains writes|binding drifted|IDs|scope|identity|partition|actions/);
  }
});

test("complete source validation is independent of authority and preserves every existing capture guard", async t => {
  const fixture = writeSimplyReviewFixture();
  t.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  const policy = profileFor("simply-supplements");
  assert.equal(policy.requireCompleteSourceValidation, true);
  assert.equal(policy.requireBoundPublicationAuthority, true);
  assert.equal(profileFor("10-reps").requireCompleteSourceValidation, true);
  for (const key of ["discount-supplements", "fit-house", "gladiator-nutrition", "holland-barrett", "jons-supplements", "whey-okay", "six-pack-supplements", "gym-high"]) assert.equal(profileFor(key).requireCompleteSourceValidation, false, key);
  const mutations = {
    result: f => { f.report.result = "PASS"; },
    mode: f => { f.report.mode = "apply"; },
    target: f => { f.report.target = "staging"; },
    scope: f => { f.report.approved_mapping_count--; },
    manifest: f => { f.report.approved_manifest_sha256 = "f".repeat(64); },
    blocked: f => { f.report.blocked_row_count = 1; },
    diagnosticScope: f => { f.diagnostic.approved_mapping_count--; },
    fingerprint: f => { f.diagnostic.source.fingerprint = "e".repeat(64); },
    reportHttp: f => { f.report.source.diagnostic.final_http_status = 500; },
    reportPagination: f => { f.report.source.diagnostic.pagination_completed = false; },
    diagnosticHttp: f => { f.diagnostic.source.http_status = 429; },
    diagnosticPagination: f => { f.diagnostic.source.pagination_completed = false; },
    healthFail: f => { f.diagnostic.guard_results[0].result = "FAIL"; },
    healthMissing: f => { f.diagnostic.guard_results.shift(); },
    healthDuplicate: f => { f.diagnostic.guard_results.push(f.diagnostic.guard_results[0]); },
    validatorFail: f => { f.diagnostic.guard_results[2].result = "FAIL"; },
    validatorMissing: f => { f.diagnostic.guard_results.pop(); },
    validatorDuplicate: f => { f.diagnostic.guard_results.push(f.diagnostic.guard_results[2]); },
    diagnosticValidator: f => { f.diagnostic.validator_result = "FAIL"; },
    coverageMissing: f => { f.diagnostic.guard_results.splice(1, 1); },
    coverageDuplicate: f => { f.diagnostic.guard_results.push(f.diagnostic.guard_results[1]); },
    coverageStatus: f => { f.diagnostic.guard_results[1].result = "FAIL"; },
    coverageExpected: f => { f.diagnostic.guard_results[1].expected--; },
    coveragePartition: f => { f.diagnostic.guard_results[1].matched--; },
    absentCount: f => { f.diagnostic.guard_results[1].source_absent_review_rows--; },
    absentUnavailable: f => { f.diagnostic.guard_results[1].source_absent_marked_unavailable = 1; },
    reviewOnly: f => { f.report.discovery.missing_variants_review_only--; },
    unavailable: f => { f.report.discovery.missing_variants_marked_unavailable = 1; },
    creates: f => { f.report.discovery.catalogue_creates = 1; },
    missingPartition: f => { f.report.review_row_count--; },
  };
  for (const publicationMode of ["OWNER_AUTHORIZED_ARTIFACT_ONLY", "AUTOMATIC"]) {
    const configured = { ...policy, publicationMode };
    const validate = f => configured.validateCapture(configured, { ...f, invariant: (ok, message) => assert.ok(ok, message) });
    await t.test(`${publicationMode} valid source`, () => validate(fixture));
    for (const [name, mutate] of Object.entries(mutations)) await t.test(`${publicationMode} rejects ${name}`, () => {
      const changed = { report: structuredClone(fixture.report), diagnostic: structuredClone(fixture.diagnostic) };
      mutate(changed); assert.throws(() => validate(changed));
    });
  }
});

test("Simply rejects previous OWNER authority contracts and legacy pre-transition fingerprints", t => {
  for (const legacy of [false, true]) {
    const fixture = writeSimplyReviewFixture(); t.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
    const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "123456", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit };
    const contract = buildFitHouseSourceContract(fixture.directory, env, "simply-supplements");
    assert.equal(contract.publication_mode, "AUTOMATIC");
    contract.publication_mode = "OWNER_AUTHORIZED_ARTIFACT_ONLY";
    if (legacy) {
      delete contract.publication_mode;
      const capture = loadFitHouseSource(fixture.directory, "simply-supplements");
      contract.review_scope_fingerprint = sha256({ contract: "simply-supplements-automation-review-source-v1", retailer_id: "7", source_fingerprint: capture.sourceFingerprint, changed_rows: capture.changedRows });
    }
    contract.contract_fingerprint = sha256(Object.fromEntries(Object.entries(contract).filter(([key]) => key !== "contract_fingerprint")));
    const file = path.join(fixture.directory, "automation-review-source-contract.json"); writeJson(file, contract);
    const options = { profile: "simply-supplements", sourceArtifactDir: fixture.directory, sourceRunId: env.GITHUB_RUN_ID, sourceArtifactId: "999999", sourceCommitSha: env.GITHUB_SHA, sourceArtifactDigest: "c".repeat(64), sourceContractSha256: fileSha(file) };
    assert.throws(() => verifyFitHouseSourceContract(options, new Date("2026-10-05T18:00:00Z")), /authority mismatch|review scope fingerprint mismatch/);
  }
});

test("Simply uses shared CREATE, REFRESH, SUPERSEDE and RESOLVE_BY_SOURCE for changing and empty review partitions", t => {
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "123456", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit };
  let activeRows = [];
  for (const reviewIds of [["1001", "1002", "1003"], ["1001", "1002"], []]) {
    const fixture = writeSimplyReviewFixture(reviewIds);
    t.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
    const bound = bindSharedRetailerSource(fixture.directory, { ...env, GITHUB_OUTPUT: path.join(fixture.directory, "github-output") }, "simply-supplements");
    assert.equal(bound.publication_mode, "AUTOMATIC");
    assert.match(fs.readFileSync(path.join(fixture.directory, "github-output"), "utf8"), /publication_mode=AUTOMATIC/);
    const options = { profile: "simply-supplements", sourceArtifactDir: fixture.directory, sourceRunId: env.GITHUB_RUN_ID, sourceArtifactId: "999999", sourceCommitSha: env.GITHUB_SHA, sourceArtifactDigest: "c".repeat(64), sourceContractSha256: bound.contract_sha256, output: path.join(fixture.directory, "output.json") };
    // Apply/idempotency overwrite the mutable report; verification must use the sealed pre-execution files.
    writeJson(fixture.reportFile, { overwritten_by: "idempotency" });
    const source = verifyFitHouseSourceContract(options, new Date("2026-10-05T18:00:00Z"));
    assert.equal(source.report.execution_offer_ids.length + source.changedRows.length, 120);
    const baseline = { ...publicationBaseline(fixture, "7"), activeRows };
    const rows = buildFitHouseManifestRows(source, baseline, options);
    if (reviewIds.length) {
      const rebound = structuredClone(baseline);
      rebound.offers.find(row => row.id === reviewIds[0]).product_variant_id = "999999";
      assert.throws(() => buildFitHouseManifestRows(source, rebound, options), /drift|mismatch|binding/);
    }
    const output = buildFitHouseOutput(source, baseline, rows, options, env);
    assert.equal(output.publication_mode, "AUTOMATIC");
    assert.equal(output.expected.catalogue_writes, 0);
    assert.equal(output.operations.RESOLVE_BY_SOURCE, Math.max(0, activeRows.length - reviewIds.length));
    assert.ok(output.request.operations.every(op => !op.row?.execution_binding && !op.replacement_row?.execution_binding));
    if (reviewIds.length === 3) {
      assert.equal(output.operations.CREATE, 3);
      const matching = rows.map((row, index) => ({ ...row, id: String(index + 1) }));
      assert.equal(buildFitHouseOutput(source, { ...baseline, activeRows: matching }, rows, options, env).operations.REFRESH, 3);
      const changed = matching.map(row => ({ ...row, source_row_fingerprint: "f".repeat(64) }));
      assert.equal(buildFitHouseOutput(source, { ...baseline, activeRows: changed }, rows, options, env).operations.SUPERSEDE, 3);
      const otherKind = { ...matching[0], id: "unrelated", review_kind: "POLICY_REVIEW", operation_type: "MANUAL_REVIEW", reason_codes: "POLICY_REVIEW", source_row_fingerprint: "e".repeat(64) };
      assert.throws(() => buildFitHouseOutput(source, { ...baseline, activeRows: [...matching, otherKind] }, rows, options, env), /conflicting active review/);
      otherKind.offer_id = fixture.baselineRows.find(row => !reviewIds.includes(row.offer_id)).offer_id;
      const isolated = buildFitHouseOutput(source, { ...baseline, activeRows: [...matching, otherKind] }, rows, options, env);
      assert.equal(isolated.request.expected_baseline.active_review_count, 4);
      assert.equal(isolated.operations.REFRESH, 3);
      assert.ok(isolated.request.operations.every(op => op.expected.review_id !== "unrelated"));
    }
    activeRows = rows.map((row, index) => ({ ...row, id: String(index + 1) }));
  }
});

test("Simply sealed source rejects changed evidence, absent contracts, expired capture and wrong commit", t => {
  for (const failure of ["changed-report", "changed-baseline", "missing-contract", "expired", "commit", "authority-missing", "authority-null", "authority-empty", "authority-owner", "authority-unknown"]) {
    const fixture = writeSimplyReviewFixture();
    t.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
    const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "123456", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit, GITHUB_OUTPUT: path.join(fixture.directory, "github-output") };
    const bound = bindSharedRetailerSource(fixture.directory, env, "simply-supplements");
    const options = { profile: "simply-supplements", sourceArtifactDir: fixture.directory, sourceRunId: env.GITHUB_RUN_ID, sourceArtifactId: "999999", sourceCommitSha: env.GITHUB_SHA, sourceArtifactDigest: "c".repeat(64), sourceContractSha256: bound.contract_sha256 };
    if (failure === "changed-report") fs.appendFileSync(path.join(fixture.directory, "automation-review-classification.json"), " ");
    if (failure === "changed-baseline") fs.appendFileSync(path.join(fixture.directory, "automation-review-db-baseline.json"), " ");
    if (failure === "missing-contract") fs.unlinkSync(path.join(fixture.directory, "automation-review-source-contract.json"));
    if (failure === "commit") options.sourceCommitSha = "f".repeat(40);
    if (failure.startsWith("authority-")) {
      const file = path.join(fixture.directory, "automation-review-source-contract.json"), contract = JSON.parse(fs.readFileSync(file, "utf8"));
      if (failure === "authority-missing") delete contract.publication_mode;
      else contract.publication_mode = { "authority-null": null, "authority-empty": "", "authority-owner": "OWNER_AUTHORIZED_ARTIFACT_ONLY", "authority-unknown": "UNKNOWN" }[failure];
      contract.contract_fingerprint = sha256(Object.fromEntries(Object.entries(contract).filter(([key]) => key !== "contract_fingerprint")));
      writeJson(file, contract); options.sourceContractSha256 = fileSha(file);
    }
    assert.throws(() => verifyFitHouseSourceContract(options, new Date(failure === "expired" ? "2026-10-08T18:00:00Z" : "2026-10-05T18:00:00Z")), /hash|digest|ENOENT|expir|commit|mismatch/);
  }
});

test("existing v1 source contracts retain absent authority metadata without changing profile authority", t => {
  const fixture = writeTenRepsFixture(); t.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  const prepared = preparedTenPublication(fixture), contract = { ...prepared.source.contract };
  delete contract.publication_mode;
  contract.contract_fingerprint = sha256(Object.fromEntries(Object.entries(contract).filter(([key]) => key !== "contract_fingerprint")));
  const file = path.join(fixture.directory, "automation-review-source-contract.json"); writeJson(file, contract);
  const source = verifyFitHouseSourceContract({ ...prepared.options, sourceContractSha256: fileSha(file) }, new Date("2026-10-05T18:00:00Z"));
  assert.equal(Object.hasOwn(source.contract, "publication_mode"), false);
  assert.equal(source.profile.publicationMode, "OWNER_AUTHORIZED_ARTIFACT_ONLY");
});

test("Shopify unknown stock produces a read-only source card without blocking other approved offers", () => {
  const cases = [
    { profile: "fit-house", retailerId: "9", count: 283, fixture: writeFitHouseFixture({ executableCount: 283, reviewCount: 1 }) },
    { profile: "jons-supplements", retailerId: "10", count: 505, fixture: writeJonsFixture(1) },
  ];
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main",
    GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "37457004820", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit };
  for (const { profile, retailerId, count, fixture } of cases) {
    const reportPath = path.join(fixture.directory, "production-dry-run.json");
    const diagnosticPath = path.join(fixture.directory, "production-preflight-diagnostic.json");
    const report = JSON.parse(fs.readFileSync(reportPath, "utf8"));
    const diagnostic = JSON.parse(fs.readFileSync(diagnosticPath, "utf8"));
    const [row] = report.review_rows;
    Object.assign(row, { reason: "SOURCE_RECORD_INVALID", action: "BLOCK_SOURCE_ANOMALY",
      new_price: null, new_stock: null, proposed_offer: null,
      changed_fields: { price: false, stock: false, url: false, blocked: true },
      source_record_evidence: { validation: null, observed_offer: { price: row.old_price, in_stock: null } } });
    const { scope } = diagnostic.classifier_summary;
    scope.scope_row_ids = scope.scope_row_ids.filter(offerId => offerId !== row.offer_id);
    scope.reconciled_total = count;
    diagnostic.classifier_summary.quarantined_rows = report.review_rows;
    writeJson(reportPath, report);
    writeJson(diagnosticPath, diagnostic);
    const contract = buildFitHouseSourceContract(fixture.directory, env, profile);
    const file = path.join(fixture.directory, "automation-review-source-contract.json");
    writeJson(file, contract);
    const options = { profile, sourceArtifactDir: fixture.directory, sourceRunId: env.GITHUB_RUN_ID,
      sourceArtifactId: "11409956021", sourceCommitSha: env.GITHUB_SHA, sourceArtifactDigest: "a".repeat(64),
      sourceContractSha256: fileSha(file), output: path.join(fixture.directory, "output.json") };
    const source = verifyFitHouseSourceContract(options, new Date(Date.parse(contract.created_at) + 1000));
    const baseline = publicationBaseline({ ...fixture, reviewRows: report.review_rows }, retailerId);
    const rows = buildFitHouseManifestRows(source, baseline, options);
    assert.equal(contract.executable_plan_count, count);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].review_kind, "SOURCE_FAILURE");
    assert.equal(rows[0].operation_type, "MANUAL_REVIEW");
    assert.equal(rows[0].proposed_state.catalogue_action, "KEEP_UNCHANGED");
    assert.equal(rows[0].impact_summary.executable, false);
    assert.equal(buildFitHouseOutput(source, baseline, rows, options, env).expected.catalogue_writes, 0);
    row.new_stock = false;
    writeJson(reportPath, report);
    assert.throws(() => buildFitHouseSourceContract(fixture.directory, env, profile), /unknown stock must preserve/);
  }
});

function writeJonsFixture(reviewCount = 5) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "jons-review-source-"));
  const capturedAt = "2026-10-07T04:48:00.000Z";
  const sourceFingerprint = "8".repeat(64);
  const knownReviewIds = ["1197", "1209", "1453", "1456", "1457", "1458"];
  const reviewIds = new Set(knownReviewIds.slice(0, reviewCount));
  const executableCount = 506 - reviewIds.size;
  const offerIds = [...reviewIds, ...Array.from({ length: executableCount }, (_, index) => String(5000 + index))];
  const baselineRows = offerIds.map((offerId, index) => ({
    mapping_id: String(6000 + index), retailer_id: "10", mapping_product_id: String(7000 + index), mapping_variant_id: String(8000 + index),
    external_product_id: `jons-product-${index}`, external_variant_id: `jons-variant-${index}`, external_sku: null, external_gtin: null, external_options: null,
    external_url: `https://jonssupplements.co.uk/products/${index}`, offer_id: offerId, offer_product_id: String(7000 + index), offer_variant_id: String(8000 + index),
    price: "19.99", shipping_cost: "0.00", total_price: "19.99", in_stock: true, url: `https://jonssupplements.co.uk/products/${index}`, last_checked_at: capturedAt,
  }));
  const byOffer = new Map(baselineRows.map((row) => [row.offer_id, row]));
  const reviewRows = [...reviewIds].map((offerId) => ({ offer_id: offerId, retailer_product_id: byOffer.get(offerId).mapping_id, external_product_id: byOffer.get(offerId).external_product_id, external_variant_id: byOffer.get(offerId).external_variant_id, reason: "SOURCE_VARIANT_MISSING", old_price: "19.99", new_price: null, old_stock: true, new_stock: null }));
  const executionIds = baselineRows.filter((row) => !reviewIds.has(row.offer_id)).map((row) => row.offer_id);
  const report = { result: "PASS_WITH_REVIEW", mode: "dry-run", target: "production", approved_mapping_count: 506, executable_plan_count: executableCount, executed_plan_count: 0, review_row_count: reviewIds.size, blocked_row_count: 0, source: { fingerprint: sourceFingerprint }, classification: { VERIFY_NO_CHANGE: executableCount }, review_rows: reviewRows };
  const diagnostic = { result: "PASS", timestamp: capturedAt, completed_at: capturedAt, failure_stage: null, approved_mapping_count: 506, source: { pagination_completed: true }, database_writes_attempted: 0, database_writes_completed: 0, business_writes_completed: 0, control_writes_completed: 0, approvals_created: 0, approvals_consumed: 0, recovery_calls: 0, classifier_summary: { scope: { scope_row_ids: executionIds, blocked_rows: 0, reconciled: true, reconciled_total: executableCount }, action_counts: report.classification, changed_row_ids: [], changed_rows: [], quarantined_rows: reviewRows } };
  const baseline = { schema_version: 1, kind: "retailer-offer-refresh-db-baseline", result: "PASS", profile: "jons-supplements", snapshot: { captured_at: capturedAt, retailer_id: "10", retailer_name: "Jon's Supplements", row_count: 506, rows: baselineRows }, evidence_hash: "7".repeat(64) };
  writeJson(path.join(directory, "production-dry-run.json"), report);
  writeJson(path.join(directory, "production-preflight-diagnostic.json"), diagnostic);
  writeJson(path.join(directory, "production-db-baseline.json"), baseline);
  return { directory, baselineRows, reviewRows };
}

test("Jon's profile publishes the exact five isolated source-missing rows through the shared queue", () => {
  const fixture = writeJonsFixture();
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "37457004820", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit };
  const contract = buildFitHouseSourceContract(fixture.directory, env, "jons-supplements");
  writeJson(path.join(fixture.directory, "automation-review-source-contract.json"), contract);
  const options = { profile: "jons-supplements", sourceArtifactDir: fixture.directory, sourceRunId: env.GITHUB_RUN_ID, sourceArtifactId: "11409956021", sourceCommitSha: env.GITHUB_SHA, sourceArtifactDigest: "a".repeat(64), sourceContractSha256: fileSha(path.join(fixture.directory, "automation-review-source-contract.json")), output: path.join(fixture.directory, "output.json") };
  const source = verifyFitHouseSourceContract(options, new Date("2026-10-07T05:00:00Z"));
  const baseline = publicationBaseline(fixture, "10");
  const rows = buildFitHouseManifestRows(source, baseline, options);
  assert.equal(contract.executable_plan_count, 501);
  assert.equal(rows.length, 5);
  assert.equal(rows.every((row) => row.operation_type === "MANUAL_REVIEW_IDENTITY" && row.reason_codes === "SOURCE_MISSING" && row.impact_summary.executable === false), true);
  assert.equal(buildFitHouseOutput(source, baseline, rows, options, env).expected.catalogue_writes, 0);
});

test("Jon's profile accepts a grown no-write review partition without a retailer count patch", () => {
  const fixture = writeJonsFixture(6);
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "37771317361", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit };
  const contract = buildFitHouseSourceContract(fixture.directory, env, "jons-supplements");
  assert.equal(contract.executable_plan_count, 500);
  assert.equal(contract.review_row_count, 6);
  assert.equal(contract.review_offer_ids.length, 6);
  assert.deepEqual(contract.review_offer_ids, fixture.reviewRows.map((row) => row.offer_id).sort((a, b) => Number(a) - Number(b)));
});

function writeSixPackFixture(capturedAt = "2026-10-07T03:18:00.000Z") {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "six-pack-review-source-"));
  const sourceFingerprint = "6".repeat(64);
  const offerIds = Array.from({ length: 504 }, (_, index) => String(9000 + index));
  const reviewIds = new Set(offerIds.slice(0, 14));
  const baselineRows = offerIds.map((offerId, index) => ({
    mapping_id: String(10000 + index), retailer_id: "11", mapping_product_id: String(11000 + index), mapping_variant_id: String(12000 + index),
    external_product_id: String(13000 + index), external_variant_id: String(14000 + index), external_sku: null, external_gtin: null, external_options: null,
    external_url: `https://6pack-supplements.co.uk/product/${index}`, offer_id: offerId, offer_product_id: String(11000 + index), offer_variant_id: String(12000 + index),
    price: index === 1 ? "12" : "19.99", shipping_cost: "4.99", total_price: index === 1 ? "16.99" : "24.98", in_stock: true, url: `https://6pack-supplements.co.uk/product/${index}`, last_checked_at: capturedAt,
  }));
  const reviewRows = baselineRows.slice(0, 14).map((row, index) => ({
    offer_id: row.offer_id, mapping_id: row.mapping_id, external_product_id: row.external_product_id, external_variant_id: row.external_variant_id,
    reason: index === 0 ? "SOURCE_VARIANT_MISSING" : index === 1 ? "HARD_PRICE_ANOMALY" : "MASS_OOS",
    source_failure: index === 0 ? { disposition: "SOURCE_PRODUCT_NOT_FOUND" } : null,
    original_action: index < 2 ? null : "UPDATE_STOCK",
    current_offer: { price: index === 1 ? "12.00" : row.price, in_stock: row.in_stock, url: row.url },
    proposed_offer: index === 0 ? null : { price: index === 1 ? "44.99" : row.price, in_stock: index === 1 ? true : false, url: row.url, source_captured_at: capturedAt },
  }));
  const executableRows = baselineRows.filter((row) => !reviewIds.has(row.offer_id));
  const report = { schema_version: 1, kind: "six-pack-approved-offer-refresh-dry-run", result: "PASS_WITH_REVIEW", source_snapshot_fingerprint: sourceFingerprint, source_captured_at: capturedAt, approved_mapping_count: 504, executable_plan_count: 490, executed_plan_count: 0, review_row_count: 14, blocked_row_count: 0, classification_state: "DRY_RUN_READY_WITH_REVIEW", review_rows: reviewRows, action_counts: { VERIFY_NO_CHANGE: 490 }, database_writes: 0 };
  const artifact = { artifact_version: 1, created_at: capturedAt, row_count: "490", plans: executableRows.map(() => ({ retailer_id: "11", operation_type: "verify_offer_no_change" })), source_rows: executableRows.map((row) => ({ normalized_source_row: { source_snapshot_sha256: sourceFingerprint, source_captured_at: capturedAt, target: { offer: { id: row.offer_id } } } })), blocked_rows: [] };
  const baseline = { schema_version: 1, kind: "retailer-offer-refresh-db-baseline", result: "PASS", profile: "six-pack-supplements", snapshot: { captured_at: capturedAt, retailer_id: "11", retailer_name: "6 Pack Supplements", row_count: 504, rows: baselineRows }, evidence_hash: "5".repeat(64) };
  writeJson(path.join(directory, "production-preflight-report.json"), report);
  writeJson(path.join(directory, "production-preflight-artifact.json"), artifact);
  writeJson(path.join(directory, "production-db-baseline.json"), baseline);
  return { directory, baselineRows, reviewRows };
}

test("6 Pack profile publishes 14 mixed rows as non-executable shared review cards", () => {
  const fixture = writeSixPackFixture();
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "37448175548", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit };
  const contract = buildFitHouseSourceContract(fixture.directory, env, "six-pack-supplements");
  assert.equal(contract.profile, "6-pack-supplements");
  writeJson(path.join(fixture.directory, "automation-review-source-contract.json"), contract);
  const options = { profile: "six-pack-supplements", sourceArtifactDir: fixture.directory, sourceRunId: env.GITHUB_RUN_ID, sourceArtifactId: "11407901475", sourceCommitSha: env.GITHUB_SHA, sourceArtifactDigest: "b".repeat(64), sourceContractSha256: fileSha(path.join(fixture.directory, "automation-review-source-contract.json")), output: path.join(fixture.directory, "output.json") };
  const source = verifyFitHouseSourceContract(options, new Date("2026-10-07T04:00:00Z"));
  const baseline = publicationBaseline(fixture, "11");
  const rows = buildFitHouseManifestRows(source, baseline, options);
  assert.equal(contract.executable_plan_count, 490);
  assert.equal(rows.length, 14);
  assert.deepEqual([...new Set(rows.map((row) => row.operation_type))].sort(), ["MANUAL_REVIEW", "MANUAL_REVIEW_IDENTITY"]);
  assert.equal(rows.every((row) => row.impact_summary.catalogue_writes === 0 && row.impact_summary.executable === false), true);
  assert.equal(buildFitHouseOutput(source, baseline, rows, options, env).expected.catalogue_writes, 0);
});

test("6 Pack binds an atomic restock with the same canonical capture instant", () => {
  const fixture = writeSixPackFixture("2026-10-07T03:18:00.160Z");
  const artifactPath = path.join(fixture.directory, "production-preflight-artifact.json");
  const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
  artifact.plans[0].operation_type = "standard_import";
  const row = artifact.source_rows[0].normalized_source_row;
  row.source_captured_at = "2026-10-07T03:18:00.16Z";
  writeJson(artifactPath, artifact);
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main",
    GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "49370033084",
    GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit };
  const contract = buildFitHouseSourceContract(fixture.directory, env, "six-pack-supplements");
  assert.equal(contract.executable_plan_count, 490);
  assert.equal(contract.review_row_count, 14);
  assert.equal(contract.catalogue_writes, 0);
  row.source_captured_at = "2026-10-07T03:18:00.160000001Z";
  writeJson(artifactPath, artifact);
  assert.throws(() => buildFitHouseSourceContract(fixture.directory, env, "six-pack-supplements"), /executable source binding drifted/);
  row.source_captured_at = "2026-10-07T03:18:00.16Z";
  row.source_snapshot_sha256 = "e".repeat(64);
  writeJson(artifactPath, artifact);
  assert.throws(() => buildFitHouseSourceContract(fixture.directory, env, "six-pack-supplements"), /executable source binding drifted/);
});

test("6 Pack identity conflicts retain evidence and create only deduplicated noncommercial cards", () => {
  const fixture=writeSixPackFixture(),file=path.join(fixture.directory,"production-preflight-report.json");
  const report=JSON.parse(fs.readFileSync(file,"utf8")),row=report.review_rows[2];
  const evidence={offer_id:row.offer_id,mapping_id:row.mapping_id,product_id:row.external_product_id,
    external_variant_id:row.external_variant_id,disposition:"SOURCE_IDENTITY_CONFLICT",
    identity:{reason_code:"INVALID_APPROVED_GTIN",commercial_identity:"UNVERIFIED",authority:"MANUAL_REVIEW_ONLY"},
    source_provenance:{http_status:200,body_complete:true,html_sha256:"a".repeat(64),html_bytes:320000}};
  Object.assign(row,{reason:"IDENTITY_CONFLICT",proposed_offer:null,source_failure:evidence,
    changed_fields:{price:false,stock:false,url:false,blocked:true}});
  report.normalization_review_rows=[evidence];writeJson(file,report);
  const env={GITHUB_ACTIONS:"true",GITHUB_EVENT_NAME:"schedule",GITHUB_REF:"refs/heads/main",
    GITHUB_REPOSITORY:"SupplementScout/supplementscout",GITHUB_RUN_ID:"37448175548",GITHUB_RUN_ATTEMPT:"1",GITHUB_SHA:SOURCE.commit};
  const contract=buildFitHouseSourceContract(fixture.directory,env,"six-pack-supplements");
  writeJson(path.join(fixture.directory,"automation-review-source-contract.json"),contract);
  const options={profile:"six-pack-supplements",sourceArtifactDir:fixture.directory,sourceRunId:env.GITHUB_RUN_ID,
    sourceArtifactId:"11407901475",sourceCommitSha:env.GITHUB_SHA,sourceArtifactDigest:"b".repeat(64),
    sourceContractSha256:fileSha(path.join(fixture.directory,"automation-review-source-contract.json")),output:path.join(fixture.directory,"output.json")};
  const source=verifyFitHouseSourceContract(options,new Date("2026-10-07T04:00:00Z")),baseline=publicationBaseline(fixture,"11");
  const rows=buildFitHouseManifestRows(source,baseline,options),card=rows.find(r=>String(r.offer_id)===row.offer_id);
  assert.equal(contract.approved_mapping_count,504);assert.equal(contract.executable_plan_count,490);
  assert.equal(card.review_kind,"IDENTITY_CONFLICT");assert.equal(card.operation_type,"MANUAL_REVIEW_IDENTITY");
  assert.equal(card.reason_codes,"IDENTITY_CONFLICT");assert.equal(card.proposed_state.catalogue_action,"KEEP_UNCHANGED");
  assert.equal(card.proposed_state.price,undefined);assert.equal(card.proposed_state.in_stock,undefined);
  assert.equal(card.impact_summary.executable,false);
  assert.equal(card.source_evidence.identity_check.identity.reason_code,"INVALID_APPROVED_GTIN");
  baseline.activeRows=rows.map((r,i)=>({...r,id:String(50000+i)}));
  const repeated=buildFitHouseOutput(source,baseline,rows,options,env);
  assert.equal(repeated.operations.CREATE,0);assert.equal(repeated.operations.REFRESH,14);

  const laterOptions = { ...options, sourceRunId: "37448175549", sourceArtifactId: "11407901476" };
  const laterEnv = { ...env, GITHUB_RUN_ID: laterOptions.sourceRunId };
  const laterSource = {
    ...source,
    contract: {
      ...source.contract,
      created_at: "2026-10-07T03:28:00.000Z",
      expires_at: "2026-10-07T04:28:00.000Z",
      source_fingerprint: "7".repeat(64),
    },
    changedRows: structuredClone(source.changedRows),
  };
  const laterEvidence = laterSource.changedRows.find(item => item.offer_id === row.offer_id).identity_evidence;
  laterEvidence.source_provenance.html_sha256 = "b".repeat(64);
  laterEvidence.source_provenance.html_bytes = 320123;
  const laterRows = buildFitHouseManifestRows(laterSource, baseline, laterOptions);
  const refreshed = buildFitHouseOutput(laterSource, baseline, laterRows, laterOptions, laterEnv);
  assert.equal(refreshed.operations.CREATE, 0);
  assert.equal(refreshed.operations.SUPERSEDE, 0);
  assert.equal(refreshed.operations.REFRESH, 14);
  assert.deepEqual(card.source_evidence.identity_check.source_provenance, { http_status: 200, body_complete: true });
  assert.equal(laterEvidence.source_provenance.html_sha256, "b".repeat(64));
  assert.equal(laterEvidence.source_provenance.html_bytes, 320123);

  laterEvidence.identity.observed_gtin = "5015044142337";
  const changedRows = buildFitHouseManifestRows(laterSource, baseline, laterOptions);
  const replaced = buildFitHouseOutput(laterSource, baseline, changedRows, laterOptions, laterEnv);
  assert.equal(replaced.operations.CREATE, 1);
  assert.equal(replaced.operations.SUPERSEDE, 1);
  assert.equal(replaced.expected.catalogue_writes, 0);

  for(const mutate of [r=>{r.review_rows[2].proposed_offer={price:"1.00",in_stock:false};},
    r=>{r.normalization_review_rows=[];},r=>{r.review_rows[2].source_failure.identity.commercial_identity="VERIFIED";},
    r=>{r.review_rows[2].source_failure.source_provenance.body_complete=false;},r=>{r.approved_mapping_count=506;}]){
    const bad=structuredClone(report);mutate(bad);writeJson(file,bad);
    assert.throws(()=>buildFitHouseSourceContract(fixture.directory,env,"six-pack-supplements"));
  }
});

test("Jon's and 6 Pack workflows reuse the publisher but receive no execution adapter", () => {
  const jons = fs.readFileSync(path.join(process.cwd(), ".github/workflows/jons-offer-refresh.yml"), "utf8");
  const sixPack = fs.readFileSync(path.join(process.cwd(), ".github/workflows/six-pack-offer-refresh.yml"), "utf8");
  assert.match(jons, /Capture Jon's Supplements DB baseline read-only[\s\S]*Bind fresh Jon's Review Queue source[\s\S]*Apply all approved Jon's offer refresh/);
  assert.match(jons, /refresh-review-queue:[\s\S]*--profile=jons-supplements[\s\S]*Publish fresh Jon's cards to Automation Review Queue/);
  assert.match(sixPack, /Capture 6 Pack DB baseline read-only[\s\S]*Bind fresh 6 Pack Review Queue source[\s\S]*Apply exact approved manifest/);
  assert.match(sixPack, /refresh-review-queue:[\s\S]*--profile=six-pack-supplements[\s\S]*Publish fresh 6 Pack cards to Automation Review Queue/);
  const adapters = JSON.parse(fs.readFileSync(path.join(process.cwd(), "config/automation-review-execution-adapters.json"), "utf8"));
  assert.equal(adapters.adapters.some((adapter) => ["10", "11"].includes(String(adapter.retailer_id))), false);
});

test("shared retailer workflow publishes all registered profiles through one generic queue unit", () => {
  const workflow = fs.readFileSync(path.join(process.cwd(), ".github/workflows/fit-house-offer-refresh.yml"), "utf8")
    .replaceAll("${{ env.RETAILER_DISPLAY_NAME }}", "Gladiator Nutrition");
  const action = fs.readFileSync(path.join(process.cwd(), ".github/actions/publish-automation-review-queue/action.yml"), "utf8");
  const queueJob = workflow.slice(workflow.indexOf("\n  refresh-review-queue:"), workflow.indexOf("\n  expired-control-plan-recovery:"));
  assert.match(workflow, /Bind fresh Fit House Review Queue source/);
  assert.match(workflow, /Bind fresh 10 Reps Review Queue source/);
  assert.match(workflow, /Validate fresh Gladiator Nutrition Review Queue binding/);
  assert.match(workflow, /refresh-review-queue:[\s\S]*needs: \[fit-house-offer-refresh, ten-reps-offer-refresh, gladiator-nutrition-offer-refresh, holland-barrett-offer-refresh, pplabs-offer-refresh\]/);
  assert.doesNotMatch(workflow, /needs\.fit-house-offer-refresh\.result == 'success'/);
  assert.doesNotMatch(workflow, /needs\.ten-reps-offer-refresh\.result == 'success'/);
  assert.match(workflow, /Capture Fit House DB baseline read-only[\s\S]*Bind fresh Fit House Review Queue source[\s\S]*Apply all approved Fit House offer refresh/);
  assert.match(workflow, /Capture 10 Reps DB baseline read-only[\s\S]*Bind fresh 10 Reps Review Queue source[\s\S]*Apply all approved 10 Reps offer refresh/);
  assert.match(workflow, /- review-only/);
  const tenRepsApply = workflow.match(/- name: Apply all approved 10 Reps offer refresh[\s\S]*?run: node scripts\/fit-house-offer-refresh\.js --target=production --mode=apply --isolate-unsafe=true/)?.[0] || "";
  assert.doesNotMatch(tenRepsApply, /review-only/);
  assert.match(workflow, /refresh-review-queue:[\s\S]*inputs\.operation == 'review-only'/);
  assert.match(workflow, /github\.event_name == 'schedule'|inputs\.operation == 'apply'/);
  assert.equal((queueJob.match(/uses: \.\/\.github\/actions\/publish-automation-review-queue/g) || []).length, 5);
  for (const profile of ["fit-house", "10-reps", "gladiator-nutrition", "holland-barrett", "precision-performance-labs"]) {
    assert.match(queueJob, new RegExp(`profile: ${profile}`));
  }
  assert.doesNotMatch(queueJob, /shared-retailer-automation-review-source\.js|automation-review-reconciliation-apply\.js|actions\/download-artifact@v8/);
  assert.equal((action.match(/actions\/download-artifact@v8/g) || []).length, 1);
  assert.equal((action.match(/shared-retailer-automation-review-source\.js/g) || []).length, 1);
  assert.equal((action.match(/automation-review-reconciliation-apply\.js/g) || []).length, 1);
  assert.match(action, /--mode=reconcile[\s\S]*--profile=\$\{\{ inputs\.profile \}\}/);
  assert.match(action, /durable-sealed-artifacts-enforcement:\s*\n\s*description:[^\n]+\n\s*required: false\s*\n\s*default: ""/);
  assert.doesNotMatch(action, /vars\.DURABLE_SEALED_ARTIFACTS_ENFORCEMENT/);
  assert.equal((action.match(/DURABLE_SEALED_ARTIFACTS_ENFORCEMENT: \$\{\{ inputs\.durable-sealed-artifacts-enforcement \}\}/g) || []).length, 2);
  assert.equal((queueJob.match(/durable-sealed-artifacts-enforcement: \$\{\{ vars\.DURABLE_SEALED_ARTIFACTS_ENFORCEMENT \}\}/g) || []).length, 5);
  assert.doesNotMatch(action, /fit-house|10reps|gladiator-nutrition|holland-barrett|--mode=apply|register_|APPROVER_DATABASE_URL|EXECUTOR_DATABASE_URL/);
  for (const displayName of ["Fit House", "10 Reps", "Gladiator Nutrition", "Holland & Barrett", "Precision Performance Labs"]) {
    const publication = queueJob.match(new RegExp(`- name: Reconcile and publish fresh ${displayName} Review Queue source[\\s\\S]*?(?=\\n      - name:)`))?.[0] || "";
    assert.match(publication, /uses: \.\/\.github\/actions\/publish-automation-review-queue/);
    assert.match(publication, /durable-sealed-artifacts-enforcement: \$\{\{ vars\.DURABLE_SEALED_ARTIFACTS_ENFORCEMENT \}\}/);
  }
  const gladiatorPublication = queueJob.match(/- name: Reconcile and publish fresh Gladiator Nutrition Review Queue source[\s\S]*?(?=\n      - name: Upload shared queue refresh evidence)/)?.[0] || "";
  assert.match(gladiatorPublication, /inputs\.operation == 'review-only'/);
  assert.match(gladiatorPublication, /inputs\.retailer == 'gladiator-nutrition'/);
  assert.match(gladiatorPublication, /github\.event_name == 'schedule'[\s\S]*github\.event\.schedule == '17 8 \* \* \*'/);
  assert.doesNotMatch(gladiatorPublication, /inputs\.operation == 'dry-run'/);
  assert.match(gladiatorPublication, /inputs\.operation == 'apply'/);
  const source = fs.readFileSync(path.join(process.cwd(), "scripts/shared-retailer-automation-review-source.js"), "utf8");
  assert.match(source, /buildPublicationRpcRequest/);
  assert.doesNotMatch(source, /publish_automation_review_queue_changes/);
  assert.doesNotMatch(source, /\.from\s*\([^)]*\)\.insert\s*\(/);
  assert.doesNotMatch(source, /\.from\s*\([^)]*\)\.update\s*\(/);
  assert.doesNotMatch(source, /\.from\s*\([^)]*\)\.delete\s*\(/);
  assert.doesNotMatch(source, /profile\.key\s*===/);
});

test("Whey Okay reuses the shared queue publisher without a retailer branch in shared core", () => {
  const workflow = fs.readFileSync(path.join(process.cwd(), ".github/workflows/whey-okay-offer-refresh.yml"), "utf8");
  assert.match(workflow, /- review-only/);
  assert.match(workflow, /run_review_publication/);
  assert.match(workflow, /Capture Whey Okay DB baseline read-only[\s\S]*Bind fresh Whey Okay Review Queue source[\s\S]*Apply all approved Whey Okay offer refreshes/);
  assert.match(workflow, /refresh-review-queue:[\s\S]*needs: \[route-operation, whey-okay-offer-refresh\]/);
  assert.match(workflow, /Test shared Whey Okay Review Queue publication contracts[\s\S]*automation-review-reconciliation-dry-run\.test\.js/);
  assert.match(workflow, /shared-retailer-automation-review-source\.js[\s\S]*--profile=whey-okay/);
  assert.match(workflow, /Publish fresh Whey Okay cards to Automation Review Queue[\s\S]*automation-review-reconciliation-apply\.js/);
  const standardJob = workflow.slice(workflow.indexOf("\n  whey-okay-offer-refresh:"), workflow.indexOf("\n  refresh-review-queue:"));
  assert.doesNotMatch(standardJob, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(standardJob, /production-preflight-immutable\.json/);
  const sharedSource = fs.readFileSync(path.join(process.cwd(), "scripts/shared-retailer-automation-review-source.js"), "utf8");
  assert.doesNotMatch(sharedSource, /profile\.key\s*===|profile\.key\s*!==/);
});


test("shared commercial cards bind a consistent delivered proposal to the protected affiliate URL", t => {
  const fixture = writeTenRepsFixture({ profileKey: "gladiator-nutrition", reviewIds: ["1001"] });
  t.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  const reportPath = path.join(fixture.directory, "production-dry-run.json");
  const report = JSON.parse(fs.readFileSync(reportPath));
  const before = fixture.baselineRows.find(row => row.offer_id === "1001");
  before.url += "?sca_ref=protected&other=meaningful";
  before.external_url = before.url.split("?")[0];
  const baselineFile = path.join(fixture.directory, "production-db-baseline.json");
  const captured = JSON.parse(fs.readFileSync(baselineFile));
  Object.assign(captured.snapshot.rows.find(row => row.offer_id === "1001"), before);
  writeJson(baselineFile, captured);
  report.review_rows = [{ offer_id: before.offer_id, retailer_product_id: before.mapping_id,
    external_product_id: before.external_product_id, external_variant_id: before.external_variant_id,
    reason: "MASS_OOS", action: "UPDATE_PRICE_AND_STOCK", old_price: "10.00", new_price: "11.00",
    old_stock: true, new_stock: false, changed_fields: { price: true, stock: true, url: false } }];
  report.review_rows[0].proposed_offer = require("./fit-house-offer-refresh").reviewReportRow({
    ...report.review_rows[0], target: before,
    source: { price: "11.00", shipping_cost: "3.99", in_stock: false, url: before.external_url },
  }).proposed_offer;
  writeJson(reportPath, report);
  const diagnosticPath = path.join(fixture.directory, "production-preflight-diagnostic.json");
  const diagnostic = JSON.parse(fs.readFileSync(diagnosticPath));
  diagnostic.classifier_summary.scope.scope_row_ids.push(before.offer_id);
  diagnostic.classifier_summary.scope.reconciled_total++;
  writeJson(diagnosticPath, diagnostic);
  const source = loadFitHouseSource(fixture.directory, "gladiator-nutrition");
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "123456", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: SOURCE.commit };
  source.contract = buildFitHouseSourceContract(fixture.directory, env, "gladiator-nutrition");
  const options = { sourceRunId: "123456", sourceArtifactId: "999999", sourceCommitSha: SOURCE.commit,
    sourceArtifactDigest: "c".repeat(64), sourceContractSha256: "d".repeat(64), output: path.join(fixture.directory, "output.json") };
  const baseline = publicationBaseline(fixture, "15");
  const rows = buildFitHouseManifestRows(source, baseline, options);
  const proposed = rows[0].proposed_state;
  assert.equal(proposed.price, "11.00"); assert.equal(Number(proposed.total_price), 14.99);
  assert.equal(proposed.shipping_cost, "3.99"); assert.equal(proposed.in_stock, false);
  assert.equal(rows[0].source_url, before.url); assert.equal(proposed.url, before.url);
  assert.equal(rows[0].before_state.external_url, before.external_url);
  assert.equal(rows[0].before_state.total_price, "13.99");
  const repeated = buildFitHouseOutput(source, { ...baseline, activeRows: [{ ...rows[0], id: "123" }] }, rows, options);
  assert.deepEqual(repeated.request.operations[0].row.execution_binding.proposed_state, proposed);
  assert.equal(repeated.request.operations[0].row.execution_binding.source_url, before.url);
  const numeric = structuredClone(baseline);
  numeric.offers[0].shipping_cost = Number(numeric.offers[0].shipping_cost);
  numeric.offers[0].total_price = Number(numeric.offers[0].total_price);
  assert.doesNotThrow(() => buildFitHouseManifestRows(source, numeric, options));
  for (const field of ["shipping_cost", "total_price", "url", "product_variant_id"]) {
    const drifted = structuredClone(baseline);
    drifted.offers[0][field] = field === "url" ? before.url + "&changed=1" : "999";
    assert.throws(() => buildFitHouseManifestRows(source, drifted, options), /drift/);
  }
  for (const field of ["price", "total_price", "url", "in_stock", "product_id", "offer"]) {
    const invalid = structuredClone(report);
    invalid.review_rows[0].proposed_offer[field] = field === "in_stock" ? true : "999";
    writeJson(reportPath, invalid);
    assert.throws(() => loadFitHouseSource(fixture.directory, "gladiator-nutrition"), /proposal drifted/);
  }
  // A real delivery change must retain the source proposal, never synthesize
  // an unchanged-shipping commercial approval from it.
  report.review_rows[0].proposed_offer.shipping_cost = "0.00";
  report.review_rows[0].proposed_offer.total_price = "11.00";
  writeJson(reportPath, report);
  const deliverySource = loadFitHouseSource(fixture.directory, "gladiator-nutrition");
  deliverySource.contract = buildFitHouseSourceContract(fixture.directory, env, "gladiator-nutrition");
  const deliveryCard = buildFitHouseManifestRows(deliverySource, baseline, options)[0];
  assert.equal(deliveryCard.review_kind, "POLICY_REVIEW");
  assert.equal(deliveryCard.operation_type, "MANUAL_REVIEW");
  assert.equal(deliveryCard.source_evidence.reason, "SHIPPING_POLICY_DRIFT");
  assert.equal(deliveryCard.proposed_state.automatic_action, false);
  assert.equal(deliveryCard.source_evidence.source_record_check.observed_offer.shipping_cost, "0.00");
  assert.equal(deliverySource.profile.matchesActiveReview(deliveryCard), true);
});

test("source-missing lifecycle owns compatible legacy cards but never unrelated source failures", t => {
  const fixture = writeSimplyReviewFixture(["1001"]);
  t.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  const source = loadFitHouseSource(fixture.directory, "simply-supplements");
  source.contract = buildFitHouseSourceContract(fixture.directory, { GITHUB_ACTIONS:"true", GITHUB_REPOSITORY:"SupplementScout/supplementscout", GITHUB_EVENT_NAME:"schedule", GITHUB_REF:"refs/heads/main", GITHUB_RUN_ID:"123456", GITHUB_RUN_ATTEMPT:"1", GITHUB_SHA:SOURCE.commit }, "simply-supplements");
  const options = { sourceRunId:"123456", sourceArtifactId:"999999", sourceCommitSha:SOURCE.commit, sourceArtifactDigest:"c".repeat(64), sourceContractSha256:"d".repeat(64), output:path.join(fixture.directory,"output.json") };
  const baseline = publicationBaseline(fixture, "7");
  const rows = buildFitHouseManifestRows(source, baseline, options);
  const legacy = { ...rows[0], id:"1030", review_kind:"SOURCE_FAILURE", operation_type:"SOURCE_MISSING", source_row_fingerprint:"e".repeat(64), expires_at:"2020-01-01T00:00:00Z" };
  assert.equal(source.profile.matchesActiveReview(legacy), true);
  assert.equal(source.profile.matchesActiveReview({ ...legacy, reason_codes:"SOURCE_FAILURE" }), false);
  assert.equal(source.profile.matchesActiveReview({ ...legacy, operation_type:"MANUAL_REVIEW" }), false);
  baseline.activeRows = [legacy];
  assert.deepEqual(buildFitHouseOutput(source, baseline, rows, options).request.operations.map(op=>op.op), ["CREATE","SUPERSEDE"]);
  baseline.activeRows.push({ ...rows[0], id:"12614" });
  const output = buildFitHouseOutput(source, baseline, rows, options);
  assert.deepEqual(output.request.operations.map(op=>op.op), ["REFRESH","SUPERSEDE"]);
  assert.equal(output.request.operations[1].replacement_row.id, "12614");
  assert.equal(output.expected.final_active_review_count, 1);
  legacy.review_status = "APPROVED";
  assert.throws(() => buildFitHouseOutput(source, baseline, rows, options), /Approved decision/);
});
