const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const {
  APPLIED_EXCLUSIONS,
  derivePostApplyMigrationBinding,
  migrationBinding,
} = require("./lib/environment-migrations");
const {
  CONTRACTS,
  ledgerRowsFingerprint,
  loadCredentialEnvironment,
  materializeSelectedWorkdir,
  parseArgs,
  sha256File,
  validateActivationManifest,
  validateDatabaseOwner,
  validateSelection,
} = require("./supabase-migration-selector");

const ROOT = path.resolve(__dirname, "..");
const SOURCE = path.join(ROOT, "supabase", "migrations");
const CONFIG = path.join(ROOT, "supabase", "config.toml");
const CONTRACT = CONTRACTS.STAGING;
const TARGET = Object.freeze({
  target_environment: "STAGING",
  project_ref: CONTRACT.projectRef,
  database_identity: CONTRACT.databaseIdentity,
});
const REVIEWED_STATE_MIGRATION = "20261017130000_add_reviewed_catalogue_bounded_state.sql";
const REVIEWED_STATE_SHA256 = "b87256d9cbd4bb6e7533961ea2000af51b268fc0b3239926ce5e992d98480654";
const REVIEWED_V3_MIGRATION = "20261018120000_add_reviewed_catalogue_v3_boundary.sql";
const REVIEWED_V3_SHA256 = "28e6ae565780e86cebe6f0aed487af79c56903f370d12b7d09a9aa7389c7dc10";
const STAGING_REVIEWED_SIZE_PROJECTION = "20261209120000_project_reviewed_v3_existing_physical_size.sql";
const STAGING_REVIEWED_SIZE_PROJECTION_SHA256 =
  "45479a59b91d9f0830f90dd4c551e69071bb6c595d2484e9430bd2f5db0e6afd";
const REVIEWED_V3_OPTION_ROLE_MIGRATION = "20261018190000_fix_reviewed_catalogue_v3_apply_option_roles.sql";
const REVIEWED_V3_OPTION_ROLE_SHA256 = "566114c4a2d312dece3618dc0dd0f54f08186d29921ce38928032417485376a1";
const ENVIRONMENT_SAFE_REVIEWED_STATE_MIGRATION = "20261017131000_add_environment_safe_reviewed_catalogue_bounded_state.sql";
const ENVIRONMENT_SAFE_REVIEWED_STATE_SHA256 = "255190dafd76732dc67f8c98f6acbd3e4707f0492c633dc4c4b9aae1eeaa7dc6";
const ENVIRONMENT_SAFE_REVIEWED_V3_MIGRATION = "20261018121000_add_environment_safe_reviewed_catalogue_v3_boundary.sql";
const ENVIRONMENT_SAFE_REVIEWED_V3_SHA256 = "30c563420ed0bcb02e4d38b2ec74dc997bff16df52cb07991557aa53e6adb279";
const ENVIRONMENT_SAFE_REVIEWED_V3_OPTION_ROLE_MIGRATION = "20261018191000_fix_environment_safe_reviewed_v3_apply_option_roles.sql";
const ENVIRONMENT_SAFE_REVIEWED_V3_OPTION_ROLE_SHA256 = "2813af060d0cc09a987f8df5c208383971439db716cdf1cf19fc7ace74da9d76";
const REVIEWED_V3_POST_CREATE_OPTION_ROLE_MIGRATION = "20261019100000_fix_reviewed_v3_post_create_option_roles.sql";
const REVIEWED_V3_POST_CREATE_OPTION_ROLE_SHA256 = "bcf85fac13e737857350a24d4d267b5bb2e0a70e9cfa205ba2d58345bc79ff87";
const REVIEWED_V3_PARENT_POLICY_MIGRATION = "20261019120000_bridge_trusted_v3_reviewed_parent_policy.sql";
const REVIEWED_V3_PARENT_POLICY_SHA256 = "2ac0e653f0e4f82f517ed93d1a5dd20ef78a74aa848bae57bd2a2addba0c9d28";
const REVIEWED_V3_PLURAL_FLAVOUR_MIGRATION = "20261019130000_fix_reviewed_v3_plural_flavour_compatibility.sql";
const REVIEWED_V3_PLURAL_FLAVOUR_SHA256 = "6787556be4c02be0f805b177e6a03bbad11c76b48cb9c336ba69c69cd5544a4d";
const REVIEWED_V3_ROLE_AWARE_SIZE_MIGRATION = "20261020180000_fix_reviewed_v3_role_aware_legacy_size_projection.sql";
const REVIEWED_V3_ROLE_AWARE_SIZE_SHA256 = "6bcbf7d8996a806f7f2c4659511ff96c63970ca52d5d6f0ff357688107c0b56c";
const REVIEWED_V3_PARENT_FORMAT_MIGRATION = "20261021120000_align_trusted_v3_reviewed_parent_format_policy.sql";
const REVIEWED_V3_PARENT_FORMAT_SHA256 = "e04745296ae0984f99f498f7816867c6dee8ebddb1032acd9378ec16de80e6ba";
const GHOST_LIFESTYLE_METADATA_MIGRATION = "20261021190000_correct_ghost_lifestyle_energy_drink_metadata.sql";
const GHOST_LIFESTYLE_METADATA_SHA256 = "74f3b7bd5baf337bceece57f40b19dd57435f074dc65528ba7c8d9bd38ddb8c1";
const REVIEWED_V3_EXISTING_VARIANT_ALIAS_MIGRATION = "20261022080000_allow_reviewed_v3_existing_variant_flavour_alias_projection.sql";
const REVIEWED_V3_EXISTING_VARIANT_ALIAS_SHA256 = "a0e6be56558ea8ce2a36152b8a0cd31e38f0cb905a447940485af495cc8b09ff";
const REVIEWED_V3_EXISTING_VARIANT_ALIAS_ROLLBACK = "20261022080000_allow_reviewed_v3_existing_variant_flavour_alias_projection_rollback.sql";
const REVIEWED_V3_EXISTING_VARIANT_ALIAS_ROLLBACK_SHA256 = "6c7e4887e9a2e80ba07880c35a03044819975e870d02393a7220b35c57739dbc";
const REVIEWED_V3_EVIDENCE_PARITY_MIGRATION = "20261022120000_fix_reviewed_v3_apply_evidence_parity.sql";
const REVIEWED_V3_EVIDENCE_PARITY_SHA256 = "c6d9fc2c5f39d731a36f73ed53e7f9cd85a9e14057dac029e6e33f5789fb0793";
const REVIEWED_V3_EVIDENCE_PARITY_ROLLBACK = "20261022120000_fix_reviewed_v3_apply_evidence_parity_rollback.sql";
const REVIEWED_V3_EVIDENCE_PARITY_ROLLBACK_SHA256 = "0d90f1aa613d9fada46bfeef9d72716e7f7f6cb5def26bcfe994e21453211662";
const REVIEWED_V3_COMPOSITE_CREATE_SIZE_MIGRATION = "20261024120000_fix_reviewed_v3_create_product_composite_size_projection.sql";
const REVIEWED_V3_COMPOSITE_CREATE_SIZE_SHA256 = "5536ffd43d89110cd91cbc003ff77e2e54c19c725e87bec78f796f0ad0f57af0";
const REVIEWED_V3_COMPOSITE_CREATE_SIZE_ROLLBACK = "20261024120000_fix_reviewed_v3_create_product_composite_size_projection_rollback.sql";
const REVIEWED_V3_COMPOSITE_CREATE_SIZE_ROLLBACK_SHA256 = "e6ee5ae251c0c2d332f12297d614e776a34d5425362bed82a1296d5bfc8f511a";
const REVIEWED_V3_CANONICAL_EVIDENCE_MIGRATION = "20261025120000_add_reviewed_v3_canonical_identity_evidence.sql";
const REVIEWED_V3_CANONICAL_EVIDENCE_SHA256 = "21cbebf49d6eb9499c4a9bb6f0fe8c24f1e3c70818fba75220b7241fc9ba134d";
const REVIEWED_V3_CANONICAL_EVIDENCE_ROLLBACK = "20261025120000_add_reviewed_v3_canonical_identity_evidence_rollback.sql";
const REVIEWED_V3_CANONICAL_EVIDENCE_ROLLBACK_SHA256 = "7ca2a600144a7047718b6744340ceeff98489835af9e4dca6840c190c91a6d60";
const REVIEWED_V3_CANONICAL_EVIDENCE_APPLY_PROJECTION_MIGRATION = "20261026120000_fix_reviewed_v3_canonical_evidence_apply_projection.sql";
const REVIEWED_V3_CANONICAL_EVIDENCE_APPLY_PROJECTION_SHA256 = "e8d5b7c408a5f6dc2df77fb2d507d5dd49c940ab984b90cc887ea1b9260d4edb";
const REVIEWED_V3_CANONICAL_EVIDENCE_APPLY_PROJECTION_ROLLBACK = "20261026120000_fix_reviewed_v3_canonical_evidence_apply_projection_rollback.sql";
const REVIEWED_V3_CANONICAL_EVIDENCE_APPLY_PROJECTION_ROLLBACK_SHA256 = "d579607b31ba73dcd8539dcb278177c33c2da4d066304bd1d8941032aaba733b";
const REVIEWED_V3_1_CONSOLIDATION_MIGRATION = "20261027120000_consolidate_reviewed_catalogue_v3_owned_runtime.sql";
const REVIEWED_V3_1_CONSOLIDATION_SHA256 = "dc0334dcd79217705a44533349a3e65f56d517716cebc6cd016345d1694acbd2";
const REVIEWED_V3_1_CONSOLIDATION_ROLLBACK = "20261027120000_consolidate_reviewed_catalogue_v3_owned_runtime_rollback.sql";
const REVIEWED_V3_1_CONSOLIDATION_ROLLBACK_SHA256 = "49c0ef4faf2861fc7448fd94f1463a1f0ac5425cdf7e5f5c4c6982d7206254d7";
const GLADIATOR_REGISTRATION_MIGRATION = "20261027130000_add_gladiator_nutrition_offer_sync_registration.sql";
const GLADIATOR_REGISTRATION_SHA256 = "88342c090c8c3e78d9c8413d1182972820cce5b588ed55ca4205f24a82d262c4";
const GLADIATOR_PARENT_APPROVAL_MIGRATION = "20261027150000_extend_sequential_parent_approval_to_gladiator.sql";
const GLADIATOR_PARENT_APPROVAL_SHA256 = "6a1b8934404950cd716675e7c7a5fe9d97714d4957054ad50c21ea6c83d804ec";
const PRODUCT_PACK_CORRECTION_MIGRATION = "20261028210000_add_reviewed_product_pack_correction.sql";
const PRODUCT_PACK_CORRECTION_SHA256 = "37322f9172aeb841a8d4ce2e2594cb057929346e9e0041838d6c14f3c950df7e";
const PRODUCT_PACK_CORRECTION_REISSUE_MIGRATION = "20261029061000_reissue_reviewed_product_pack_correction_production_safe.sql";
const PRODUCT_PACK_CORRECTION_REISSUE_SHA256 = "76572576ff7fa19efa2ab29feec47bca9586b8374573d4bc54def2f2dd900aa9";
const SEALED_ARTIFACTS_REGISTRY_MIGRATION = "20261030120000_create_sealed_artifacts_registry.sql";
const VERIFIED_REVIEW_STOCK_TRANSITION_READER_MIGRATION =
  "20261031120000_add_verified_automation_review_stock_transition_reader.sql";
const VERIFIED_REVIEW_STOCK_TRANSITION_READER_SHA256 =
  "9d1f9c004d58926101c4adc60e7515d8040bc9b6102213180538113e1c925608";
const SEALED_ARTIFACTS_REGISTRY_SHA256 = "23ebd020e712074719f7e2a35930ec061f1d7e019b35a3e302e7b8e5f8a676cc";
const HARD_PRICE_ANOMALY_MIGRATION = "20261104120000_allow_automation_review_hard_price_anomaly.sql";
const HARD_PRICE_ANOMALY_MIGRATION_SHA256 = "26a7aa2155bebc49313e8827fe0377b4676af455b7aa964c293db0f30d5fce6d";
const HARD_PRICE_ANOMALY_PENDING = Object.freeze([
  Object.freeze({ filename: HARD_PRICE_ANOMALY_MIGRATION, sha256: HARD_PRICE_ANOMALY_MIGRATION_SHA256 }),
]);
const PENDING_REFRESH_BINDING_MIGRATION = "20261105100000_refresh_pending_review_execution_binding.sql";
const PENDING_REFRESH_BINDING_MIGRATION_SHA256 = "015f0de7448c10fcca10174e74dfbf7ca9e3150951f49090d01cd6eee869024c";
const PENDING_REFRESH_BINDING = Object.freeze({ filename: PENDING_REFRESH_BINDING_MIGRATION, sha256: PENDING_REFRESH_BINDING_MIGRATION_SHA256 });
const PLANNED_CONTROL_CLOSE_PENDING = Object.freeze({ filename: "20261107190000_extend_never_approved_planned_control_close.sql", sha256: "0c6a7ef27021c0ba2dc5ef38eea3289b8238e4dc3220ede03de6210336263ddf" });
const QUEUE_READER_PENDING = Object.freeze({filename:"20261119150000_read_automation_review_queue_page.sql",sha256:"062865129b774e8ff79631b241ee43a44a8a5b334640a91c7e51a5953eb187aa"});
const DEFERRED_STAGING_REVIEW_QUEUE = Object.freeze([...HARD_PRICE_ANOMALY_PENDING, PENDING_REFRESH_BINDING, QUEUE_READER_PENDING]);
const STAGING_PER_ITEM_PACK = Object.freeze({
  filename: "20261219074000_align_staging_reviewed_v3_per_item_pack_size.sql",
  sha256: "f9a1cab1e5c38773edd680cfa0f590bda5db3a7e8981c6635807071577f9db51",
  preflight_required: true,
});
const STAGING_MASS_SERVINGS = Object.freeze({
  filename: "20261218205000_align_staging_reviewed_v3_mass_servings.sql",
  sha256: "31ad0e34b3bba626eed81baa6b96b6286886601d1a37fc80743b0ab80793016e",
  preflight_required: true,
});
const STAGING_SACHET_COUNT = Object.freeze({
  filename: "20261219081000_align_staging_reviewed_v3_sachet_count.sql",
  sha256: "84838f7bc60de671ae0934eb2195c8a0589b0e1a32fa525f5fd0ad2bd3d83f9a",
  preflight_required: true,
});
const STAGING_DIMENSIONS = Object.freeze({
  filename: "20261219093000_unify_reviewed_v3_sellable_dimensions.sql",
  sha256: "8d8457b4031a801daf1e1ea49de0dc4d601390b50ec2471886645f279cd7dd7c",
  preflight_required: true,
});
const STAGING_PENDING = DEFERRED_STAGING_REVIEW_QUEUE;
const STAGING_COUNT_PARITY = Object.freeze({
  filename: "20261218182500_align_staging_reviewed_v3_container_count.sql",
  sha256: "fd72f818f788a55dcf2d2d07a7a6d5f42a3936a6e66f549b8c454ced0ebfaa79",
});
const STAGING_EXECUTOR_REPAIR = Object.freeze({
  filename: "20261216103000_restore_staging_mixed_batch_executor_target.sql",
  sha256: "bffdcfc805a050ab54454d1ff712aecac67c8119573af956c9427cf70349b8f0",
  preflight_required: true,
});
const CURRENT_STAGING_LEDGER_COUNT = 127;
const CURRENT_STAGING_LEDGER_FINGERPRINT = "c519d6bee0a244e0306d91a06752de7f51f5b6b49ae240ac0a223990cdcfecc0";
const CATALOG_HEALTH_COUNTS_PENDING = Object.freeze({filename:"20261120150000_add_catalog_health_review_counts.sql",sha256:"09d941a26ac97791dde4e5690f97b7cc97ea16630297b1637aa02373c3695072"});
const CURRENT_PRODUCTION_LEDGER_COUNT = 291;
const CURRENT_PRODUCTION_LEDGER_FINGERPRINT = "c9e536b1a7f4a597bc8afd3def0abfb9e6f5c53701010e54fa24e69b8ec84b79";
const REVIEWED_V4_PHYSICAL_COUNT_MIGRATION = "20261210175500_reviewed_v4_product_physical_count";
const PPLABS_DISABLED_REGISTRATION = "20261211120000_register_pplabs_existing_offer_scope";
const PPLABS_CONFIRMED_PRICE_MIGRATION = "20261213150000_enable_pplabs_confirmed_price_policy";
const PUBLISHER_EVIDENCE_REFRESH_MIGRATION = "20261213231000_refresh_unchanged_pending_review_evidence";
const HB_OBSERVATIONS_MIGRATION = "20261213203000_enable_holland_barrett_price_observations";
const HB_CONFIRMED_PRICE_MIGRATION = "20261214010000_allow_holland_barrett_confirmed_price_registration";
const SEASONAL_PRICE_MIGRATION = "20261214023000_validate_mixed_seasonal_price_evidence";
const SEASONAL_RECEIPT_MIGRATION = "20261214190000_enable_receipt_backed_seasonal_anchors";
const PPLABS_OBSERVATIONS_MIGRATION = "20261215002400_enable_pplabs_scheduled_price_observations";
const GLADIATOR_SEASONAL_MIGRATION = "20261215043000_enable_gladiator_seasonal_price_evidence";
const WHEY_OKAY_SEASONAL_MIGRATION = "20261215021500_enable_whey_okay_seasonal_price_evidence";
const SIX_PACK_OBSERVATIONS_MIGRATION = "20261214214000_enable_six_pack_scheduled_price_observations";
const EXPIRED_SUFFIX_CLOSE_MIGRATION = "20261217204407_extend_partial_unapproved_suffix_close";
const PRODUCTION_PENDING = Object.freeze([]);
const SHARED_RELEASE_RECEIPT = JSON.parse(fs.readFileSync(path.join(ROOT, "docs/retailer-automation/evidence/SHARED-IMPORT-CONTRACTS-PRODUCTION-273-CLOSEOUT-2026-11-27.json"), "utf8"));
const SHARED_RELEASE_PENDING = SHARED_RELEASE_RECEIPT.consumed_pending.ordered_filenames.map((filename, index) => ({ filename, sha256: SHARED_RELEASE_RECEIPT.consumed_pending.ordered_sha256[index] }));
function sharedReleaseInput(sourceDir = SOURCE) { const c = CONTRACTS.PRODUCTION; return { environment: "PRODUCTION", projectRef: c.projectRef, sourceDir, databaseTarget: { target_environment: "PRODUCTION", project_ref: c.projectRef, database_identity: c.databaseIdentity }, remoteLedger: migrationBinding("PRODUCTION").versions.map(id => ({ version: id.slice(0, 14), name: id.slice(15) })) }; }
test("shared contract closeout stays applied alongside the receipt-bound publication expiry", () => {
    const input = sharedReleaseInput(), selected = validateSelection(input);
    assert.equal(input.remoteLedger.length, CURRENT_PRODUCTION_LEDGER_COUNT);
    assert.deepEqual(selected.pending_files, PRODUCTION_PENDING.map(p=>p.filename));
    assert.deepEqual(selected.pending_sha256s, Object.fromEntries(PRODUCTION_PENDING.map(p=>[p.filename,p.sha256])));
    assert.equal(selected.ledger_fingerprint, CONTRACTS.PRODUCTION.ledgerFingerprint);
    const staging = validateSelection(validInput());
    assert.deepEqual(staging.pending_files, STAGING_PENDING.map(x => x.filename));
    assert.equal(SHARED_RELEASE_PENDING.length, 3);
    for (const p of SHARED_RELEASE_PENDING) {
        assert.equal(sha256File(path.join(SOURCE, p.filename)), p.sha256);
        assert.ok(selected.selected_files.includes(p.filename));
        assert.equal(CONTRACTS.STAGING.excluded[p.filename], p.sha256);
        assert.ok(!staging.selected_files.includes(p.filename));
    }
});
test("shared receipt retains missing/modified SQL and unauthorized fourth-migration guards", () => {
    const missing = sourceCopy();
    fs.unlinkSync(path.join(missing, SHARED_RELEASE_PENDING[1].filename));
    assert.throws(() => derivePostApplyMigrationBinding("PRODUCTION", { sourceDir: missing, pendingMigrations: SHARED_RELEASE_PENDING }), /expected pending migration is missing/);
    const changed = sourceCopy();
    fs.appendFileSync(path.join(changed, SHARED_RELEASE_PENDING[0].filename), "\n-- TEST ONLY mutation\n");
    assert.throws(() => derivePostApplyMigrationBinding("PRODUCTION", { sourceDir: changed, pendingMigrations: SHARED_RELEASE_PENDING }), /pending migration SHA-256 mismatch/);
    const extra = sourceCopy();
    fs.writeFileSync(path.join(extra, "20261125103000_unauthorized_fourth.sql"), "begin;select 1;commit;");
    assert.throws(() => validateSelection(sharedReleaseInput(extra)), /pending migration count mismatch/);
});
test("shared receipt preserves exact270-to273 derivation and rejects applying the consumed set again", () => {
    const { validatePostApplyReadback, repositoryCloseoutForAttempt } = require("./apply-selected-migrations"), files = fs.readdirSync(SOURCE).filter(file=>file<=SHARED_RELEASE_PENDING.at(-1).filename), names = new Set(SHARED_RELEASE_PENDING.map(x => x.filename)), base = files.filter(x => !names.has(x));
    const fingerprints = ["5d50dd04eaaa94e0c0839650fb4c1fedac1f77ad0bee6f90febafccc09958495", "361f76f835c7dc25fd40855caa21db59cecda52ebd46748ce9a5aa54ae16067b", SHARED_RELEASE_RECEIPT.post_state.ledger_fingerprint];
    for (let i = 0; i < 3; i++) {
        const pending = SHARED_RELEASE_PENDING.slice(0, i + 1), d = derivePostApplyMigrationBinding("PRODUCTION", { pendingMigrations: pending, migrationFiles: [...base, ...pending.map(x => x.filename)] });
        assert.equal(d.pre_ledger_count, 270);
        assert.equal(d.post_ledger_count, 271 + i);
        assert.equal(d.post_ledger_fingerprint, fingerprints[i]);
    }
    const historicalContract={...CONTRACTS.PRODUCTION,ledgerCount:SHARED_RELEASE_RECEIPT.post_state.ledger_count,ledgerFingerprint:SHARED_RELEASE_RECEIPT.post_state.ledger_fingerprint,pending:[]};
    const current = derivePostApplyMigrationBinding("PRODUCTION",{pendingMigrations:[],migrationFiles:files}), historical = derivePostApplyMigrationBinding("PRODUCTION", { pendingMigrations: SHARED_RELEASE_PENDING,migrationFiles:files }), rows = current.post_identifiers.map(id => ({ version: id.slice(0, 14), name: id.slice(15) }));
    assert.equal(validatePostApplyReadback(historical, rows).ledger_count, 273);
    assert.equal(current.status, "ALREADY_CLOSED");
    assert.equal(current.pending_count, 0);
    assert.equal(repositoryCloseoutForAttempt({ mode: "apply", committed: true, derivation: current, contract: historicalContract, projectRef: historicalContract.projectRef, remoteLedger: rows }).evidence, null);
    assert.throws(() => validateSelection({ ...sharedReleaseInput(), remoteLedger: rows.slice(0, 270) }), /remote ledger count mismatch/);
    assert.deepEqual(CONTRACTS.PRODUCTION.pending, PRODUCTION_PENDING);
});
test("shared receipt rejects reordered history, fingerprint drift, wrong environment and partial ledgers", () => {
    const { validatePostApplyReadback } = require("./apply-selected-migrations");
    assert.throws(() => derivePostApplyMigrationBinding("PRODUCTION", { pendingMigrations: [...SHARED_RELEASE_PENDING].reverse() }), /deterministic order/);
    const d = derivePostApplyMigrationBinding("PRODUCTION", { pendingMigrations: SHARED_RELEASE_PENDING,migrationFiles:fs.readdirSync(SOURCE).filter(file=>file<=SHARED_RELEASE_PENDING.at(-1).filename) }), rows = d.post_identifiers.map(id => ({ version: id.slice(0, 14), name: id.slice(15) }));
    assert.throws(() => validatePostApplyReadback(d, rows, "0".repeat(64)), /fingerprint mismatch/);
    const reversed = [...rows];
    [reversed[270], reversed[271]] = [reversed[271], reversed[270]];
    assert.throws(() => validatePostApplyReadback(d, reversed), /identity sequence mismatch/);
    const input = sharedReleaseInput();
    assert.throws(() => validateSelection({ ...input, remoteLedger: input.remoteLedger.slice(1) }), /remote ledger count mismatch/);
    assert.throws(() => validateSelection({ ...input, environment: "STAGING" }), /project ref mismatch/);
});

const NEW_PRODUCT_IDENTITY_MIGRATION = "20261114213000_enforce_reviewed_new_product_identity.sql";
const NEW_PRODUCT_IDENTITY_SHA256 = "343425521c09d402e7dd59f4d49964ad3803630481864fcc02adccf0e118c590";
const REVIEWED_GTIN_MIGRATION = "20261112130000_align_reviewed_catalogue_gtin_identity.sql";
const OWNER_WITHDRAWAL_MIGRATION = "20261109120000_add_owner_withdrawal_terminal_preflight.sql";
const REVIEWED_URL_MIGRATION = "20261110170000_align_reviewed_catalogue_affiliate_url_contract.sql";

test("production-only planned-close migration is applied in production and excluded from staging", () => {
  assert.equal(CONTRACTS.STAGING.excluded[PLANNED_CONTROL_CLOSE_PENDING.filename], PLANNED_CONTROL_CLOSE_PENDING.sha256);
  assert.ok(!CONTRACTS.STAGING.pending.some(({ filename }) => filename === PLANNED_CONTROL_CLOSE_PENDING.filename));
  assert.ok(!migrationBinding("STAGING").versions.includes(PLANNED_CONTROL_CLOSE_PENDING.filename.slice(0, -4)));
  assert.ok(migrationBinding("PRODUCTION").versions.includes(PLANNED_CONTROL_CLOSE_PENDING.filename.slice(0, -4)));
});
const RA004_CONTROL_STATE_MIGRATION = "20260924100000_add_transactional_retailer_control_state_interface.sql";
const RA004_PREFLIGHT_MIGRATION = "20260925100000_add_ra004_staging_preflight_metadata_interface.sql";
const RA004_FORWARD_CONTROL_STATE_MIGRATION = "20260927100000_reissue_transactional_retailer_control_state_interface.sql";
const RA004_FORWARD_PREFLIGHT_MIGRATION = "20260927101000_reissue_ra004_staging_preflight_metadata_interface.sql";
const RA004_COMPATIBILITY_MIGRATION = "20260926110000_add_ra004_staging_interface_compatibility.sql";
const RA004_CORRECTED_PREFLIGHT_MIGRATION = "20260927102000_correct_ra004_staging_preflight_ledger_contract.sql";
const RA004_CONSOLIDATED_OWNERSHIP_MIGRATION = "20260927103000_consolidate_ra004_supabase_ownership_interfaces.sql";
const RA004_ACL_RLS_CORRECTION_MIGRATION = "20260928100000_diagnose_ra004_preflight_acl_rls.sql";
const RA004_CONTROL_PROVIDER_IDENTITY_MIGRATION = "20260928101000_align_ra004_control_export_provider_identity.sql";
const RA004_ACTIVATION_FILE = path.join(
  ROOT,
  "docs/retailer-automation/evidence/RA-004-staging-migration-activation.json",
);
const RA004_ACTIVATION = JSON.parse(fs.readFileSync(RA004_ACTIVATION_FILE, "utf8"));
const RA004_FORWARD_ACTIVATION_FILE = path.join(
  ROOT,
  "docs/retailer-automation/evidence/RA-004-forward-staging-migration-activation.json",
);
const RA004_FORWARD_ACTIVATION = JSON.parse(
  fs.readFileSync(RA004_FORWARD_ACTIVATION_FILE, "utf8"),
);
const RA004_CORRECTED_ACTIVATION_FILE = path.join(
  ROOT,
  "docs/retailer-automation/evidence/RA-004-corrected-staging-migration-activation.json",
);
const RA004_CORRECTED_ACTIVATION = JSON.parse(
  fs.readFileSync(RA004_CORRECTED_ACTIVATION_FILE, "utf8"),
);
const RA004_FINAL_ACTIVATION_FILE = path.join(
  ROOT,
  "docs/retailer-automation/evidence/RA-004-final-staging-migration-activation.json",
);
const RA004_FINAL_ACTIVATION = JSON.parse(
  fs.readFileSync(RA004_FINAL_ACTIVATION_FILE, "utf8"),
);
const RA004_CONSOLIDATED_ACTIVATION_FILE = path.join(
  ROOT,
  "docs/retailer-automation/evidence/RA-004-consolidated-ownership-activation.json",
);
const RA004_CONSOLIDATED_ACTIVATION = JSON.parse(
  fs.readFileSync(RA004_CONSOLIDATED_ACTIVATION_FILE, "utf8"),
);
const RA004_ACL_ACTIVATION_FILE = path.join(
  ROOT,
  "docs/retailer-automation/evidence/RA-004-acl-rls-correction-activation.json",
);
const RA004_ACL_ACTIVATION = JSON.parse(fs.readFileSync(RA004_ACL_ACTIVATION_FILE, "utf8"));
const RA004_ACL_REACTIVATION_FILE = path.join(
  ROOT,
  "docs/retailer-automation/evidence/RA-004-acl-rls-authenticated-reactivation.json",
);
const RA004_ACL_REACTIVATION = JSON.parse(fs.readFileSync(RA004_ACL_REACTIVATION_FILE, "utf8"));
const RA004_PROVIDER_IDENTITY_ACTIVATION_FILE = path.join(
  ROOT,
  "docs/retailer-automation/evidence/RA-004-provider-identity-staging-activation.json",
);
const RA004_PROVIDER_IDENTITY_ACTIVATION = JSON.parse(
  fs.readFileSync(RA004_PROVIDER_IDENTITY_ACTIVATION_FILE, "utf8"),
);
function preparedFinalActivation() {
  const manifest = JSON.parse(JSON.stringify(RA004_FINAL_ACTIVATION));
  manifest.status = "OWNER_AUTHORIZED_PREPARED_NOT_EXECUTED";
  manifest.execution = {
    runtime_activation_id: null,
    started: false,
    application_attempt_count: 0,
    preflight_attempt_count: 0,
    canary_attempt_count: 0,
    migrations_applied: 0,
    closed: false,
    retry_authorized: false,
    replayable: false,
  };
  return manifest;
}
function preparedConsolidatedActivation() {
  const manifest = JSON.parse(JSON.stringify(RA004_CONSOLIDATED_ACTIVATION));
  manifest.manifest_fingerprint = "2136c2d17ae79352f6758fae1ec64b70f33cf0f9083066ddaf75ccdefedcb2b0";
  manifest.status = "OWNER_AUTHORIZED_PREPARED_NOT_EXECUTED";
  manifest.post_activation_ledger.fingerprint = "DERIVED_FROM_VERIFIED_READBACK";
  manifest.execution = {
    runtime_activation_id: null,
    started: false,
    application_attempt_count: 0,
    preflight_attempt_count: 0,
    canary_attempt_count: 0,
    migrations_applied: 0,
    closed: false,
    retry_authorized: false,
    replayable: false,
  };
  return manifest;
}
function preparedCorrectedActivation() {
  const manifest = JSON.parse(JSON.stringify(RA004_CORRECTED_ACTIVATION));
  manifest.status = "OWNER_AUTHORIZED_PREPARED_NOT_EXECUTED";
  manifest.execution = {
    runtime_activation_id: null,
    started: false,
    application_attempt_count: 0,
    preflight_attempt_count: 0,
    canary_attempt_count: 0,
    migrations_applied: 0,
    closed: false,
    retry_authorized: false,
    replayable: false,
  };
  return manifest;
}
function preparedProviderIdentityActivation() {
  const manifest = JSON.parse(JSON.stringify(RA004_PROVIDER_IDENTITY_ACTIVATION));
  manifest.status = "OWNER_AUTHORIZED_PREPARED_NOT_EXECUTED";
  manifest.execution = {
    runtime_activation_id: null,
    execution_commit: null,
    started: false,
    window_started: false,
    migration_attempt_count: 0,
    preflight_attempt_count: 0,
    canary_attempt_count: 0,
    migrations_applied: 0,
    evidence_store_session: "NOT_CREATED",
    cleanup_status: "NOT_REQUIRED",
    closed: false,
    retry_authorized: false,
    replayable: false,
  };
  return manifest;
}
const RA004_FORWARD_MIGRATION_MANIFEST = JSON.parse(fs.readFileSync(path.join(
  ROOT,
  "docs/retailer-automation/evidence/RA-004-forward-reissued-interface-migrations.json",
), "utf8"));
const RA004_FIXTURE_MIGRATION = "20260926100000_create_ra004_staging_10reps_retailer.sql";
const RA004_FIXTURE_ACTIVATION_FILE = path.join(
  ROOT,
  "docs/retailer-automation/evidence/RA-004-staging-retailer-fixture-activation.json",
);
const RA004_FIXTURE_ACTIVATION = JSON.parse(
  fs.readFileSync(RA004_FIXTURE_ACTIVATION_FILE, "utf8"),
);

function preparedFixtureActivation() {
  const manifest = JSON.parse(JSON.stringify(RA004_FIXTURE_ACTIVATION));
  manifest.status = "OWNER_AUTHORIZED_PREPARED_NOT_EXECUTED";
  manifest.execution.started = false;
  manifest.execution.application_attempt_count = 0;
  return manifest;
}
const TIMESTAMP_GUARD_MIGRATION = "20260831080000_fix_verified_no_change_timestamp_guard.sql";
const TIMESTAMP_GUARD_SHA256 = "727a47ddabc29664693c299c5b4e0915ba06e44fbfc2beb098277c2b81866bbe";
const TIMESTAMP_OPERATOR_MIGRATION = "20260831081000_fix_verified_no_change_timestamp_guard_jsonb_operator.sql";
const TIMESTAMP_OPERATOR_SHA256 = "16d92f7e0b404b81bcbda62bfb512ff6690bb78b36b7e5a345788b6fdcc8ef20";
const REVIEW_QUEUE_PUBLICATION_MIGRATION = "20260831110000_create_automation_review_queue_publication_rpc.sql";
const REVIEW_QUEUE_PUBLICATION_SHA256 = "8680e3303a8b4b22025f85af83a59a8dafbebc91e97719e423af8dff79f28409";
const SEO15_INVENTORY_OPTIMIZATION_MIGRATION = "20261009180000_optimize_seo15_candidate_inventory.sql";
const SEO15_GYM_HIGH_SOURCE_RELEASE_MIGRATION = "20261015130000_release_gym_high_seo15_stage3_source.sql";
const SEO15_GYM_HIGH_SOURCE_RELEASE_SHA256 = "ccceccaffb4fc725d3d0d00515d5be6f2ede43aa65077d7abd97fc2e3b57b235";
const NUTRITION_VARIANT_PROVENANCE_MIGRATION = "20260911120000_add_nutrition_candidate_variant_provenance.sql";
const NUTRITION_VARIANT_PROVENANCE_SHA256 = "62a7a5dd812d4559889d7392217095b67841d1d6db37e5519ee6e1593bc207cb";
const NUTRITION_PREWORKOUT_FACTS_MIGRATION = "20260911130000_add_nutrition_candidate_preworkout_facts.sql";
const NUTRITION_PREWORKOUT_FACTS_SHA256 = "76db080b347dfffd36a8233c1d8f9725421b9caf2e445d56579833898b6428d5";
const NUTRITION_STRUCTURED_CREATINE_MIGRATION = "20260911150000_add_nutrition_candidate_structured_creatine.sql";
const NUTRITION_STRUCTURED_CREATINE_SHA256 = "dc9a411d19cb3547b508744c6dab21fb0df741e30f896cb186de6b38639ce28c";
const NUTRITION_CITRULLINE_COMPONENTS_MIGRATION = "20260913110000_add_nutrition_candidate_citrulline_components.sql";
const NUTRITION_CITRULLINE_COMPONENTS_SHA256 = "76dd8390e19f45dd8ffcc69bafe9721abc6dedff6db280fdc6f75e3938258ac4";
const NUTRITION_CREATINE_COMPONENTS_MIGRATION = "20260920150000_add_nutrition_candidate_creatine_components.sql";
const NUTRITION_CREATINE_COMPONENTS_SHA256 = "c68dac262928ac1ebf971fd8cb838468f38376ebb7c43d8f426884adc200200b";
const JONS_INTERRUPTED_REFRESH_MIGRATION = "20260919113000_supersede_interrupted_jons_refresh.sql";
const JONS_INTERRUPTED_REFRESH_SHA256 = "4f3cf75333c9ffa83e660d1851f7cf308edcec3c850d5b88a27d43db8e3db676";
const TEN_REPS_INTERRUPTED_REFRESH_MIGRATION = "20260919120000_supersede_interrupted_10reps_refresh.sql";
const TEN_REPS_INTERRUPTED_REFRESH_SHA256 = "61eb2057f6f0b83cb690ef30b0e2b4bad842b612d585709ae716478b59a188f0";
const SEQUENTIAL_REFRESH_WINDOW_MIGRATION = "20260919193000_extend_sequential_refresh_window.sql";
const SEQUENTIAL_REFRESH_WINDOW_SHA256 = "9ff531d9e06725a309002cdc85a3e22fddd5ee6444b39701e000445492747b97";
const DEDICATED_REFRESH_WINDOW_MIGRATION = "20260919200000_extend_10reps_simply_refresh_window.sql";
const DEDICATED_REFRESH_WINDOW_SHA256 = "acb3757d3271619a13dcb98d22c71051045f12dc942834a412473b0e4f7b75e9";
const SEQUENTIAL_PARENT_APPROVAL_MIGRATION = "20260919203000_prepare_sequential_parent_approval.sql";
const SEQUENTIAL_PARENT_APPROVAL_SHA256 = "c394abc4f73be5c83c45c46f1711371883ac9cf29734ed7e81ad9b805bec54b9";
const SEQUENTIAL_APPROVER_IDENTITY_MIGRATION = "20260919210000_fix_sequential_parent_approver_identity.sql";
const SEQUENTIAL_APPROVER_IDENTITY_SHA256 = "8e2235061b90f88a22740f654e0fd87e1a9ffddd9915194dec3ba5ece2fe1659";
const REVIEWED_VARIANT_REBIND_MIGRATION = "20260901090000_add_reviewed_variant_create_rebind_offer_update.sql";
const REVIEWED_VARIANT_REBIND_SHA256 = "a8e279a8efacab24fa14b671e9ecdc211933b27f2460efc4ddf6833e789ca2b7";
const REVIEWED_VARIANT_DIGEST_FIX_MIGRATION = "20260901100000_fix_reviewed_variant_digest_schema_resolution.sql";
const REVIEWED_VARIANT_DIGEST_FIX_SHA256 = "aaf408391412c3786a2b860b00989e0bad78ab511cbde57b8719a8656a6eea49";
const REVIEWED_VARIANT_EXECUTOR_ACL_MIGRATION = "20260901110000_restore_reviewed_variant_executor_rpc_acl.sql";
const REVIEWED_VARIANT_EXECUTOR_ACL_SHA256 = "f2f59726a5f3cb60f3c48b01b313ab877610bfd8b1c0d4ae8088ba6624573d8e";
const WHEY_REVIEWED_SCOPE_MIGRATION = "20260903100000_exclude_reviewed_whey_offer_73_from_automatic_scope.sql";
const WHEY_REVIEWED_SCOPE_SHA256 = "138ad03243e58fb6efac6246dcee528771ae24f7c8c10c290de7670c94c47618";
const FIT_HOUSE_EXPIRED_PLAN_MIGRATION = "20260903101000_supersede_expired_fit_house_control_plan.sql";
const FIT_HOUSE_EXPIRED_PLAN_SHA256 = "27c235580b0a4d253ecb48f99f672a2f09f6103507005caa1e3c268010a18901";
const WHEY_REGISTRATION_EXCLUSION_MIGRATION = "20260903130000_exclude_reviewed_whey_offer_73_from_registration.sql";
const WHEY_REGISTRATION_EXCLUSION_SHA256 = "65b173e91a642838a68ab39a61862f96efc2f44e4ef63539eb9640e3a54e2aa4";
const EBAY_REVIEWED_34_MIGRATION = "20260903140000_apply_reviewed_ebay_34_remediation.sql";
const EBAY_REVIEWED_34_SHA256 = "04e453eacd4c16885564a23b4721b9a2d2eebd582ff8fe786c4fda1d458f6a13";
const WHEY_REVIEWED_3_MIGRATION = "20260904100000_apply_reviewed_whey_okay_existing_variant_3.sql";
const WHEY_REVIEWED_3_SHA256 = "b6c995c405b441f7fe62dc1efc6a090f9556594a5d2b0ee8e777023b9b978abe";
const EBAY_REVIEWED_26_MIGRATION = "20260905170000_apply_reviewed_ebay_26_remediation.sql";
const EBAY_REVIEWED_26_SHA256 = "e950ee61197a2e699c311e103ffc2ef34bc3cf4f8a93db8497c3e9a6b9774e1a";
const TEN_REPS_NEW_PRODUCTS_V8_MIGRATION = "20260906143000_allow_10reps_reviewed_new_products_v8.sql";
const TEN_REPS_NEW_PRODUCTS_V8_SHA256 = "61e12ebe62dc3ebbde696e50842fe5503d5515b9b0e3b35956c37e421be9c05b";
const TEN_REPS_V8_SHORT_SOURCE_IDS_MIGRATION = "20260906150000_allow_10reps_v8_short_source_ids.sql";
const TEN_REPS_V8_SHORT_SOURCE_IDS_SHA256 = "f0b40f544c308164941987e94147d72409db141999a769805b803c4218d78b91";
const TEN_REPS_V8_SIBLING_VARIANTS_MIGRATION = "20260906153000_allow_10reps_v8_sibling_variants_without_default.sql";
const TEN_REPS_V8_SIBLING_VARIANTS_SHA256 = "372c8679c2fdab5cefea3427bb03494526071c7b4891830af3c5562be088119f";
const TEN_REPS_NEW_PRODUCTS_V9_MIGRATION = "20260906200000_allow_10reps_reviewed_new_products_v9.sql";
const TEN_REPS_NEW_PRODUCTS_V9_SHA256 = "f34f0894612aab107a0796ea2fee9eb092232f4520c8d881c42960057450fc9a";
const TEN_REPS_V9_SIBLING_VARIANTS_MIGRATION = "20260906210000_allow_10reps_v9_sibling_variants_without_default.sql";
const TEN_REPS_V9_SIBLING_VARIANTS_SHA256 = "85ee20d9f3c17552c0fe12d216da1dcb429a7b5b1fefaa7e329883a81e3ece1d";
const TEN_REPS_V10_MIGRATION = "20260906220000_allow_10reps_reviewed_catalogue_v10.sql";
const TEN_REPS_V10_SHA256 = "d3c45368c606db4c69e60c126a1a47342f2295026a030231374913538bff840d";
const TEN_REPS_V10_SHORT_SOURCE_MIGRATION = "20260907070000_allow_10reps_v10_short_source_ids.sql";
const TEN_REPS_V10_SHORT_SOURCE_SHA256 = "c966bee7f212c5acaff3eea9cb0c9d2781725dbcf5038eaeefe2e6dff08609ba";
const TEN_REPS_V10_LIQUID_MIGRATION = "20260907080000_allow_10reps_v10_reviewed_liquid_parent.sql";
const TEN_REPS_V10_LIQUID_SHA256 = "de2bedfd3e86a351644eb5ff4855117f577d795336410795de57b65ed2ec942a";
const TEN_REPS_V10_SIBLING_MIGRATION = "20260907090000_allow_10reps_v10_sibling_variants_without_default.sql";
const TEN_REPS_V10_SIBLING_SHA256 = "8b58089c67eab9258b1a842b464ce63db3c5f55fbf83d099498913cc05134553";
const REVIEWED_CATALOGUE_PACKAGE_MIGRATION = "20260907100000_add_reviewed_catalogue_package_v1.sql";
const REVIEWED_CATALOGUE_PACKAGE_SHA256 = "bd4b525fe328f17020ac5bb19ea2bf49d6c8c457b96bbcf1e58ebd843382a704";
const REVIEWED_CATALOGUE_COUNT_MIGRATION = "20260907210000_allow_reviewed_catalogue_count_identity.sql";
const REVIEWED_CATALOGUE_COUNT_SHA256 = "c89c67a80f32fcebcf65d28368929f2d15b597d2052c85908484b1e8ffbfe3f5";
const REVIEWED_ENERGY_MIGRATION = "20260908070000_allow_owner_reviewed_energy_supplements_default_create.sql";
const REVIEWED_ENERGY_SHA256 = "5e67f0d8ff556c4b8a7e9e261a1647b90415b06a14836d816cbe88c33221cbad";
const REVIEWED_EXISTING_CATEGORIES_MIGRATION = "20260908110000_allow_reviewed_catalogue_existing_categories.sql";
const REVIEWED_EXISTING_CATEGORIES_SHA256 = "07a1662c010f4e3c967f87aaa3709d1bb10f3bd139b5fa236653b40e271033cf";
const REVIEWED_VARIANT_COUNT_MIGRATION = "20260908113000_allow_reviewed_variant_count_evidence.sql";
const REVIEWED_VARIANT_COUNT_SHA256 = "d25933dac40b9ffc7c9050177c2f432db6ac822d984989b199a540a222da4a84";
const REVIEWED_COUNT_SIBLING_MIGRATION = "20260908120000_allow_reviewed_count_sibling_variants.sql";
const REVIEWED_COUNT_SIBLING_SHA256 = "17d4ad4d7d1647240cc8f98c6114f655df900a78f04135478e1bdaf73dea0e04";
const REVIEWED_COUNT_NORMALIZATION_MIGRATION = "20260908123000_fix_reviewed_count_sibling_normalization.sql";
const REVIEWED_COUNT_NORMALIZATION_SHA256 = "5e92d95c84488c5e4c9dde874155f6d7a3e2f16479239acb5665b4c4a024e652";
const TEN_REPS_SYNC_REGISTRATION_MIGRATION = "20260908100000_add_10reps_offer_sync_registration.sql";
const TEN_REPS_SYNC_REGISTRATION_SHA256 = "abfca02455ffd0e14618857594551d0da0fc6c68a171f7104c2995db578f0826";
const INTERRUPTED_SHARED_REFRESH_MIGRATION = "20260908180000_supersede_interrupted_shared_refresh_plans.sql";
const INTERRUPTED_SHARED_REFRESH_SHA256 = "0e8ec5a93f6a0d5de280bfef55f23ab150d5ccf963a96f79f8296eb4aef6de87";
const EXPIRED_DISCOUNT_JONS_MIGRATION = "20260908190000_supersede_expired_discount_jons_refresh_plans.sql";
const EXPIRED_DISCOUNT_JONS_SHA256 = "e6520b5d6c688913c33b1016e018d5a09281700a15d3a4d57e0e551fb779194f";
const SERIALIZED_SHARED_REFRESH_MIGRATION = "20260908200000_serialize_shared_refresh_and_close_partial_jons.sql";
const SERIALIZED_SHARED_REFRESH_SHA256 = "0bb7c151f5458302ff4f560d6ffa9f75db494f199343b3a4a385e3eff478e3c5";
const PRICE_HISTORY_REUSE_MIGRATION = "20260908210000_reuse_atomic_price_history_and_close_jons_retry.sql";
const PRICE_HISTORY_REUSE_SHA256 = "f94b4218264c5b321d682f07361b51a0915f5e469915bb351d98bf2f9d35c4b9";
const ALL_WRITER_SERIALIZATION_MIGRATION = "20261008120000_serialize_all_approved_offer_writes.sql";
const SHARED_EXECUTOR_STATE_READ_MIGRATION = "20261008200000_consolidate_shared_executor_state_reads.sql";
const SEO15_BOUNDED_STAGE3_MIGRATION = "20261009140000_add_seo15_bounded_stage3_evidence.sql";
const SEO15_AUTOMATIC_CANDIDATES_MIGRATION = "20261009160000_add_seo15_automatic_candidate_inventory.sql";
const temporaryRoots = [];

function temporaryRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "supplementscout-migration-selector-"));
  temporaryRoots.push(root);
  return root;
}

function sourceCopy() {
  const root = temporaryRoot();
  const source = path.join(root, "migrations");
  fs.cpSync(SOURCE, source, { recursive: true });
  return source;
}

function currentRemoteLedger(sourceDir = SOURCE) {
  const excluded = new Set(Object.keys(CONTRACT.excluded));
  for (const filename of CONTRACT.appliedExcluded || []) excluded.delete(filename);
  const pending = new Set(CONTRACT.pending.map(({ filename }) => filename));
  return fs.readdirSync(sourceDir)
    .filter((filename) =>
      /^\d{14}_[a-z0-9_]+\.sql$/.test(filename) &&
      !excluded.has(filename) &&
      !pending.has(filename))
    .sort()
    .map((filename) => {
      const identifier = filename.slice(0, -4);
      const split = identifier.indexOf("_");
      return { version: identifier.slice(0, split), name: identifier.slice(split + 1) };
    });
}

function withoutCurrentSeo15Migrations(rows) {
  return rows.filter(({ version, name }) => ![
    SEO15_BOUNDED_STAGE3_MIGRATION,
    SEO15_AUTOMATIC_CANDIDATES_MIGRATION,
    SEO15_INVENTORY_OPTIMIZATION_MIGRATION,
    "20261017120000_add_retailer_identity_bootstrap.sql",
    REVIEWED_STATE_MIGRATION,
    REVIEWED_V3_MIGRATION,
    REVIEWED_V3_OPTION_ROLE_MIGRATION,
    REVIEWED_V3_POST_CREATE_OPTION_ROLE_MIGRATION,
    REVIEWED_V3_PARENT_POLICY_MIGRATION,
    REVIEWED_V3_PLURAL_FLAVOUR_MIGRATION,
    REVIEWED_V3_ROLE_AWARE_SIZE_MIGRATION,
    REVIEWED_V3_PARENT_FORMAT_MIGRATION,
    REVIEWED_V3_EXISTING_VARIANT_ALIAS_MIGRATION,
    REVIEWED_V3_EVIDENCE_PARITY_MIGRATION,
    REVIEWED_V3_COMPOSITE_CREATE_SIZE_MIGRATION,
    REVIEWED_V3_CANONICAL_EVIDENCE_MIGRATION,
    REVIEWED_V3_CANONICAL_EVIDENCE_APPLY_PROJECTION_MIGRATION,
    REVIEWED_V3_1_CONSOLIDATION_MIGRATION,
    GLADIATOR_REGISTRATION_MIGRATION,
    PRODUCT_PACK_CORRECTION_MIGRATION,
    STAGING_REVIEWED_SIZE_PROJECTION,
    STAGING_EXECUTOR_REPAIR.filename,
    STAGING_COUNT_PARITY.filename,
    STAGING_MASS_SERVINGS.filename,
    STAGING_PER_ITEM_PACK.filename,
    STAGING_SACHET_COUNT.filename,
    STAGING_DIMENSIONS.filename,
  ].includes(`${version}_${name}.sql`));
}

function preFixtureRemoteLedger(sourceDir = SOURCE) {
  return withoutCurrentSeo15Migrations(currentRemoteLedger(sourceDir)).filter(
    ({ version, name }) => ![
      RA004_FIXTURE_MIGRATION,
      RA004_COMPATIBILITY_MIGRATION,
      RA004_CONSOLIDATED_OWNERSHIP_MIGRATION,
      RA004_ACL_RLS_CORRECTION_MIGRATION,
      RA004_CONTROL_PROVIDER_IDENTITY_MIGRATION,
      SHARED_EXECUTOR_STATE_READ_MIGRATION,
    ].includes(`${version}_${name}.sql`),
  );
}

function preCompatibilityRemoteLedger(sourceDir = SOURCE) {
  return withoutCurrentSeo15Migrations(currentRemoteLedger(sourceDir)).filter(
    ({ version, name }) => ![
      RA004_COMPATIBILITY_MIGRATION,
      RA004_CONSOLIDATED_OWNERSHIP_MIGRATION,
      RA004_ACL_RLS_CORRECTION_MIGRATION,
      RA004_CONTROL_PROVIDER_IDENTITY_MIGRATION,
      SHARED_EXECUTOR_STATE_READ_MIGRATION,
    ].includes(`${version}_${name}.sql`),
  );
}

function validInput(overrides = {}) {
  return {
    environment: "STAGING",
    projectRef: CONTRACT.projectRef,
    databaseTarget: TARGET,
    remoteLedger: currentRemoteLedger(),
    sourceDir: SOURCE,
    ...overrides,
  };
}

test.after(() => {
  for (const root of temporaryRoots) {
    const resolved = path.resolve(root);
    assert.ok(resolved.startsWith(path.resolve(os.tmpdir())));
    fs.rmSync(resolved, { recursive: true, force: true });
  }
});

test("staging records the shared V3 dimensions and restores the deferred Review Queue selections", () => {
  const result = validateSelection(validInput());
  assert.equal(result.ledger_count, CURRENT_STAGING_LEDGER_COUNT);
  assert.equal(result.ledger_fingerprint, CONTRACT.ledgerFingerprint);
  assert.equal(result.selected_files.filter((file) => file === STAGING_REVIEWED_SIZE_PROJECTION).length, 1);
  assert.equal(CONTRACT.excluded[STAGING_REVIEWED_SIZE_PROJECTION], STAGING_REVIEWED_SIZE_PROJECTION_SHA256);
  assert.throws(() => validateSelection(validInput({
    remoteLedger: currentRemoteLedger().filter(({ version, name }) =>
      `${version}_${name}.sql` !== STAGING_REVIEWED_SIZE_PROJECTION),
  })), /remote ledger count mismatch/);
  assert.deepEqual(result.pending_files, STAGING_PENDING.map(({ filename }) => filename));
  assert.deepEqual(result.pending_sha256s, Object.fromEntries(STAGING_PENDING.map(({ filename, sha256 }) => [filename, sha256])));
  assert.equal(result.pending_file, null);
  assert.equal(result.pending_sha256, null);
  assert.equal(sha256File(path.join(SOURCE, STAGING_DIMENSIONS.filename)), STAGING_DIMENSIONS.sha256);
  assert.ok(result.selected_files.includes(STAGING_DIMENSIONS.filename));
  assert.ok(!result.pending_files.includes(STAGING_DIMENSIONS.filename));
  assert.equal(sha256File(path.join(SOURCE, STAGING_SACHET_COUNT.filename)), STAGING_SACHET_COUNT.sha256);
  assert.ok(result.selected_files.includes(STAGING_SACHET_COUNT.filename));
  assert.ok(!result.pending_files.includes(STAGING_SACHET_COUNT.filename));
  assert.equal(sha256File(path.join(SOURCE, STAGING_PER_ITEM_PACK.filename)), STAGING_PER_ITEM_PACK.sha256);
  assert.ok(result.selected_files.includes(STAGING_PER_ITEM_PACK.filename));
  assert.ok(!result.pending_files.includes(STAGING_PER_ITEM_PACK.filename));
  assert.equal(sha256File(path.join(SOURCE, STAGING_MASS_SERVINGS.filename)), STAGING_MASS_SERVINGS.sha256);
  assert.equal(result.selected_files.filter(file => file === STAGING_MASS_SERVINGS.filename).length, 1);
  assert.ok(!result.pending_files.includes(STAGING_MASS_SERVINGS.filename));
  assert.equal(sha256File(path.join(SOURCE, STAGING_COUNT_PARITY.filename)), STAGING_COUNT_PARITY.sha256);
  assert.ok(result.selected_files.includes(STAGING_COUNT_PARITY.filename));
  assert.ok(!result.pending_files.includes(STAGING_COUNT_PARITY.filename));
  for (const { filename, sha256 } of DEFERRED_STAGING_REVIEW_QUEUE) {
    assert.equal(sha256File(path.join(SOURCE, filename)), sha256);
    assert.ok(!result.excluded_files.includes(filename));
    assert.ok(result.selected_files.includes(filename));
  }
  assert.equal(sha256File(path.join(SOURCE, STAGING_EXECUTOR_REPAIR.filename)), STAGING_EXECUTOR_REPAIR.sha256);
  assert.equal(result.selected_files.filter(file => file === STAGING_EXECUTOR_REPAIR.filename).length, 1);
  assert.ok(!result.pending_files.includes(STAGING_EXECUTOR_REPAIR.filename));
  assert.ok(result.selected_files.includes(PRODUCT_PACK_CORRECTION_MIGRATION));
  assert.ok(result.excluded_files.includes(PRODUCT_PACK_CORRECTION_REISSUE_MIGRATION));
  assert.ok(!result.selected_files.includes(PRODUCT_PACK_CORRECTION_REISSUE_MIGRATION));
  assert.equal(sha256File(path.join(SOURCE, TIMESTAMP_GUARD_MIGRATION)), TIMESTAMP_GUARD_SHA256);
  assert.equal(sha256File(path.join(SOURCE, TIMESTAMP_OPERATOR_MIGRATION)), TIMESTAMP_OPERATOR_SHA256);
  assert.equal(sha256File(path.join(SOURCE, REVIEW_QUEUE_PUBLICATION_MIGRATION)), REVIEW_QUEUE_PUBLICATION_SHA256);
  assert.equal(result.selected_files.length, CURRENT_STAGING_LEDGER_COUNT + STAGING_PENDING.length);
  assert.ok(result.selected_files.includes(REVIEWED_V3_CANONICAL_EVIDENCE_MIGRATION));
  assert.ok(result.selected_files.includes(SEO15_INVENTORY_OPTIMIZATION_MIGRATION));
  assert.ok(result.selected_files.includes(RA004_FIXTURE_MIGRATION));
  assert.ok(result.selected_files.includes(TIMESTAMP_GUARD_MIGRATION));
  assert.ok(result.selected_files.includes(TIMESTAMP_OPERATOR_MIGRATION));
  assert.ok(result.excluded_files.includes(REVIEW_QUEUE_PUBLICATION_MIGRATION));
  assert.ok(!result.selected_files.includes(REVIEW_QUEUE_PUBLICATION_MIGRATION));
  assert.ok(result.selected_files.includes("20261008200000_consolidate_shared_executor_state_reads.sql"));
  assert.ok(result.excluded_files.includes("20261008200000_consolidate_shared_executor_state_reads.sql"));
  assert.ok(result.selected_files.includes(REVIEWED_V3_POST_CREATE_OPTION_ROLE_MIGRATION));
  assert.ok(result.selected_files.includes(REVIEWED_V3_PARENT_FORMAT_MIGRATION));
  assert.ok(result.selected_files.includes(REVIEWED_V3_EVIDENCE_PARITY_MIGRATION));
  assert.ok(result.selected_files.includes(REVIEWED_V3_CANONICAL_EVIDENCE_APPLY_PROJECTION_MIGRATION));
  assert.ok(result.selected_files.includes(REVIEWED_V3_1_CONSOLIDATION_MIGRATION));
});

test("the local-only migration is the exact shared-policy exclusion", () => {
  const result = validateSelection(validInput());
  assert.ok(result.excluded_files.includes("20260717130000_add_local_retailer_catalogue_child_executor.sql"));
  assert.ok(!result.selected_files.includes("20260717130000_add_local_retailer_catalogue_child_executor.sql"));
  assert.ok(!result.excluded_files.includes("20260824160000_add_identity_proven_price_observations.sql"));
  assert.ok(result.selected_files.includes("20260824160000_add_identity_proven_price_observations.sql"));
});

test("the production-only migration is the exact shared-policy exclusion", () => {
  const result = validateSelection(validInput());
  assert.ok(result.excluded_files.includes(REVIEWED_VARIANT_REBIND_MIGRATION));
  assert.ok(!result.selected_files.includes(REVIEWED_VARIANT_REBIND_MIGRATION));
  assert.ok(result.excluded_files.includes(REVIEWED_VARIANT_DIGEST_FIX_MIGRATION));
  assert.ok(!result.selected_files.includes(REVIEWED_VARIANT_DIGEST_FIX_MIGRATION));
  assert.ok(result.excluded_files.includes(REVIEWED_VARIANT_EXECUTOR_ACL_MIGRATION));
  assert.ok(!result.selected_files.includes(REVIEWED_VARIANT_EXECUTOR_ACL_MIGRATION));
  assert.ok(result.excluded_files.includes("20260719100000_add_production_retailer_sync_enablement.sql"));
  assert.ok(!result.selected_files.includes("20260719100000_add_production_retailer_sync_enablement.sql"));
  assert.ok(result.excluded_files.includes(
    "20260726140000_authorize_reviewed_jons_16_mapped_scope.sql",
  ));
  assert.ok(!result.selected_files.includes(
    "20260726140000_authorize_reviewed_jons_16_mapped_scope.sql",
  ));
  assert.ok(result.excluded_files.includes(
    "20260729200000_authorize_reviewed_jons_11_stock_changes.sql",
  ));
  assert.ok(!result.selected_files.includes(
    "20260729200000_authorize_reviewed_jons_11_stock_changes.sql",
  ));
  assert.ok(result.excluded_files.includes(
    "20260729210000_correct_strom_essentialmax_berrylicious_variant.sql",
  ));
  assert.ok(!result.selected_files.includes(
    "20260729210000_correct_strom_essentialmax_berrylicious_variant.sql",
  ));
  assert.ok(result.excluded_files.includes(
    "20260731120000_correct_jons_two_default_flavour_variants.sql",
  ));
  assert.ok(!result.selected_files.includes(
    "20260731120000_correct_jons_two_default_flavour_variants.sql",
  ));
});

test("unknown selector environments fail closed", () => {
  assert.throws(() => validateSelection(validInput({ environment: "UNKNOWN" })), /unsupported selector environment/);
});

test("a different explicit project ref fails closed", () => {
  assert.throws(() => validateSelection(validInput({ projectRef: "wrongprojectref000000" })), /project ref mismatch/);
});

test("a different database target fails closed", () => {
  assert.throws(
    () => validateSelection(validInput({ databaseTarget: { ...TARGET, project_ref: "wrongprojectref000000" } })),
    /database target project ref mismatch/,
  );
});

test("a wrong ledger count fails closed", () => {
  const ledger = currentRemoteLedger();
  ledger.push({ ...ledger[0] });
  assert.throws(() => validateSelection(validInput({ remoteLedger: ledger })), /ledger count mismatch/);
});

test("a wrong ledger fingerprint fails closed", () => {
  const ledger = currentRemoteLedger();
  ledger[0] = { ...ledger[0], name: `${ledger[0].name}_drift` };
  assert.throws(() => validateSelection(validInput({ remoteLedger: ledger })), /remote-only migrations|fingerprint mismatch/);
});

test("ledger input order does not change the canonical fingerprint", () => {
  const ledger = currentRemoteLedger();
  [ledger[0], ledger[1]] = [ledger[1], ledger[0]];
  assert.doesNotThrow(() => validateSelection(validInput({ remoteLedger: ledger })));
});

test("a changed excluded migration SHA fails closed", () => {
  const sourceDir = sourceCopy();
  fs.appendFileSync(path.join(sourceDir, Object.keys(CONTRACT.excluded)[0]), "\n-- drift\n");
  assert.throws(() => validateSelection(validInput({ sourceDir })), /excluded migration SHA-256 mismatch/);
});

test("production keeps the verified no-change timestamp migrations byte-for-byte", () => {
  assert.equal(sha256File(path.join(SOURCE, TIMESTAMP_GUARD_MIGRATION)), TIMESTAMP_GUARD_SHA256);
  assert.equal(sha256File(path.join(SOURCE, TIMESTAMP_OPERATOR_MIGRATION)), TIMESTAMP_OPERATOR_SHA256);
});

test("production preserves deployed V3 and Ghost Lifestyle metadata correction bytes", () => {
  const contract = CONTRACTS.PRODUCTION;
  assert.deepEqual(contract.pending, PRODUCTION_PENDING);
  assert.deepEqual(contract.appliedExcluded, [
    "20261031120000_add_verified_automation_review_stock_transition_reader.sql",
    "20260929133000_extend_expired_sequential_plan_close.sql",
    "20261004120000_add_central_control_plan_readback.sql",
    "20261006120000_extend_partial_sequential_plan_close.sql",
    "20261006190000_add_automation_review_verified_postflight_recovery.sql",
    "20261008140000_add_active_retailer_parent_inventory.sql",
    "20261008200000_consolidate_shared_executor_state_reads.sql",
    "20261009120000_add_compact_other_retailer_fingerprint.sql",
    SEALED_ARTIFACTS_REGISTRY_MIGRATION,
  ]);
  assert.equal(contract.ledgerCount, CURRENT_PRODUCTION_LEDGER_COUNT);
  assert.equal(
    contract.ledgerFingerprint,
    CURRENT_PRODUCTION_LEDGER_FINGERPRINT,
  );
  assert.equal(sha256File(path.join(SOURCE, GHOST_LIFESTYLE_METADATA_MIGRATION)), GHOST_LIFESTYLE_METADATA_SHA256);
  assert.equal(contract.excluded[REVIEWED_STATE_MIGRATION], REVIEWED_STATE_SHA256);
  assert.equal(contract.excluded[REVIEWED_V3_MIGRATION], REVIEWED_V3_SHA256);
  assert.equal(contract.excluded[REVIEWED_V3_OPTION_ROLE_MIGRATION], REVIEWED_V3_OPTION_ROLE_SHA256);
  assert.equal(CONTRACTS.STAGING.excluded[ENVIRONMENT_SAFE_REVIEWED_STATE_MIGRATION], ENVIRONMENT_SAFE_REVIEWED_STATE_SHA256);
  assert.equal(CONTRACTS.STAGING.excluded[ENVIRONMENT_SAFE_REVIEWED_V3_MIGRATION], ENVIRONMENT_SAFE_REVIEWED_V3_SHA256);
  assert.equal(CONTRACTS.STAGING.excluded[ENVIRONMENT_SAFE_REVIEWED_V3_OPTION_ROLE_MIGRATION], ENVIRONMENT_SAFE_REVIEWED_V3_OPTION_ROLE_SHA256);
  for (const [filename, sha256] of [
    [ENVIRONMENT_SAFE_REVIEWED_STATE_MIGRATION, ENVIRONMENT_SAFE_REVIEWED_STATE_SHA256],
    [ENVIRONMENT_SAFE_REVIEWED_V3_MIGRATION, ENVIRONMENT_SAFE_REVIEWED_V3_SHA256],
    [ENVIRONMENT_SAFE_REVIEWED_V3_OPTION_ROLE_MIGRATION, ENVIRONMENT_SAFE_REVIEWED_V3_OPTION_ROLE_SHA256],
    [REVIEWED_V3_POST_CREATE_OPTION_ROLE_MIGRATION, REVIEWED_V3_POST_CREATE_OPTION_ROLE_SHA256],
    [REVIEWED_V3_PARENT_POLICY_MIGRATION, REVIEWED_V3_PARENT_POLICY_SHA256],
    [REVIEWED_V3_PLURAL_FLAVOUR_MIGRATION, REVIEWED_V3_PLURAL_FLAVOUR_SHA256],
  ]) assert.equal(sha256File(path.join(SOURCE, filename)), sha256);
  assert.equal(sha256File(path.join(SOURCE, REVIEWED_V3_ROLE_AWARE_SIZE_MIGRATION)), REVIEWED_V3_ROLE_AWARE_SIZE_SHA256);
  assert.equal(sha256File(path.join(SOURCE, REVIEWED_V3_PARENT_FORMAT_MIGRATION)), REVIEWED_V3_PARENT_FORMAT_SHA256);
  assert.equal(sha256File(path.join(SOURCE, NUTRITION_VARIANT_PROVENANCE_MIGRATION)), NUTRITION_VARIANT_PROVENANCE_SHA256);
  assert.equal(sha256File(path.join(SOURCE, NUTRITION_PREWORKOUT_FACTS_MIGRATION)), NUTRITION_PREWORKOUT_FACTS_SHA256);
  assert.equal(sha256File(path.join(SOURCE, NUTRITION_STRUCTURED_CREATINE_MIGRATION)), NUTRITION_STRUCTURED_CREATINE_SHA256);
  assert.equal(sha256File(path.join(SOURCE, NUTRITION_CITRULLINE_COMPONENTS_MIGRATION)), NUTRITION_CITRULLINE_COMPONENTS_SHA256);
  assert.equal(sha256File(path.join(SOURCE, NUTRITION_CREATINE_COMPONENTS_MIGRATION)), NUTRITION_CREATINE_COMPONENTS_SHA256);
  assert.equal(sha256File(path.join(SOURCE, JONS_INTERRUPTED_REFRESH_MIGRATION)), JONS_INTERRUPTED_REFRESH_SHA256);
  assert.equal(sha256File(path.join(SOURCE, TEN_REPS_INTERRUPTED_REFRESH_MIGRATION)), TEN_REPS_INTERRUPTED_REFRESH_SHA256);
  assert.equal(sha256File(path.join(SOURCE, DEDICATED_REFRESH_WINDOW_MIGRATION)), DEDICATED_REFRESH_WINDOW_SHA256);
  assert.equal(sha256File(path.join(SOURCE, SEQUENTIAL_PARENT_APPROVAL_MIGRATION)), SEQUENTIAL_PARENT_APPROVAL_SHA256);
  assert.equal(sha256File(path.join(SOURCE, SEQUENTIAL_APPROVER_IDENTITY_MIGRATION)), SEQUENTIAL_APPROVER_IDENTITY_SHA256);
  assert.equal(sha256File(path.join(SOURCE, SEQUENTIAL_REFRESH_WINDOW_MIGRATION)), SEQUENTIAL_REFRESH_WINDOW_SHA256);
  assert.equal(sha256File(path.join(SOURCE, TEN_REPS_SYNC_REGISTRATION_MIGRATION)), TEN_REPS_SYNC_REGISTRATION_SHA256);
  assert.equal(sha256File(path.join(SOURCE, INTERRUPTED_SHARED_REFRESH_MIGRATION)), INTERRUPTED_SHARED_REFRESH_SHA256);
  assert.equal(sha256File(path.join(SOURCE, EXPIRED_DISCOUNT_JONS_MIGRATION)), EXPIRED_DISCOUNT_JONS_SHA256);
  assert.equal(sha256File(path.join(SOURCE, SERIALIZED_SHARED_REFRESH_MIGRATION)), SERIALIZED_SHARED_REFRESH_SHA256);
  assert.equal(sha256File(path.join(SOURCE, PRICE_HISTORY_REUSE_MIGRATION)), PRICE_HISTORY_REUSE_SHA256);
  assert.equal(sha256File(path.join(SOURCE, REVIEWED_CATALOGUE_PACKAGE_MIGRATION)), REVIEWED_CATALOGUE_PACKAGE_SHA256);
  assert.equal(sha256File(path.join(SOURCE, REVIEWED_VARIANT_REBIND_MIGRATION)), REVIEWED_VARIANT_REBIND_SHA256);
  assert.equal(sha256File(path.join(SOURCE, REVIEWED_VARIANT_DIGEST_FIX_MIGRATION)), REVIEWED_VARIANT_DIGEST_FIX_SHA256);
  assert.equal(sha256File(path.join(SOURCE, REVIEWED_VARIANT_EXECUTOR_ACL_MIGRATION)), REVIEWED_VARIANT_EXECUTOR_ACL_SHA256);
  assert.equal(sha256File(path.join(SOURCE, WHEY_REVIEWED_SCOPE_MIGRATION)), WHEY_REVIEWED_SCOPE_SHA256);
  assert.equal(sha256File(path.join(SOURCE, FIT_HOUSE_EXPIRED_PLAN_MIGRATION)), FIT_HOUSE_EXPIRED_PLAN_SHA256);
  assert.equal(sha256File(path.join(SOURCE, WHEY_REGISTRATION_EXCLUSION_MIGRATION)), WHEY_REGISTRATION_EXCLUSION_SHA256);
  assert.equal(sha256File(path.join(SOURCE, EBAY_REVIEWED_34_MIGRATION)), EBAY_REVIEWED_34_SHA256);
  assert.equal(sha256File(path.join(SOURCE, WHEY_REVIEWED_3_MIGRATION)), WHEY_REVIEWED_3_SHA256);
  assert.equal(sha256File(path.join(SOURCE, EBAY_REVIEWED_26_MIGRATION)), EBAY_REVIEWED_26_SHA256);
  assert.equal(sha256File(path.join(SOURCE, TEN_REPS_NEW_PRODUCTS_V8_MIGRATION)), TEN_REPS_NEW_PRODUCTS_V8_SHA256);
  assert.equal(sha256File(path.join(SOURCE, TEN_REPS_V8_SHORT_SOURCE_IDS_MIGRATION)), TEN_REPS_V8_SHORT_SOURCE_IDS_SHA256);
  assert.equal(sha256File(path.join(SOURCE, TEN_REPS_V8_SIBLING_VARIANTS_MIGRATION)), TEN_REPS_V8_SIBLING_VARIANTS_SHA256);
  assert.equal(sha256File(path.join(SOURCE, TEN_REPS_NEW_PRODUCTS_V9_MIGRATION)), TEN_REPS_NEW_PRODUCTS_V9_SHA256);
  assert.equal(sha256File(path.join(SOURCE, TEN_REPS_V9_SIBLING_VARIANTS_MIGRATION)), TEN_REPS_V9_SIBLING_VARIANTS_SHA256);
  assert.equal(sha256File(path.join(SOURCE, TEN_REPS_V10_MIGRATION)), TEN_REPS_V10_SHA256);
  assert.equal(sha256File(path.join(SOURCE, TEN_REPS_V10_SHORT_SOURCE_MIGRATION)), TEN_REPS_V10_SHORT_SOURCE_SHA256);
  assert.equal(sha256File(path.join(SOURCE, TEN_REPS_V10_LIQUID_MIGRATION)), TEN_REPS_V10_LIQUID_SHA256);
  assert.equal(sha256File(path.join(SOURCE, TEN_REPS_V10_SIBLING_MIGRATION)), TEN_REPS_V10_SIBLING_SHA256);
});

test("reviewed V3 existing-variant flavour alias migration is shared, projection-only, and rollback-guarded", () => {
  const migrationPath = path.join(SOURCE, REVIEWED_V3_EXISTING_VARIANT_ALIAS_MIGRATION);
  const rollbackPath = path.join(ROOT, "supabase", "rollbacks", REVIEWED_V3_EXISTING_VARIANT_ALIAS_ROLLBACK);
  const migration = fs.readFileSync(migrationPath, "utf8");
  const rollback = fs.readFileSync(rollbackPath, "utf8");
  assert.equal(sha256File(migrationPath), REVIEWED_V3_EXISTING_VARIANT_ALIAS_SHA256);
  assert.equal(sha256File(rollbackPath), REVIEWED_V3_EXISTING_VARIANT_ALIAS_ROLLBACK_SHA256);
  for (const sql of [migration, rollback]) {
    assert.match(sql, /^begin;[\s\S]*commit;\s*$/i);
    assert.match(sql, /reviewed-catalogue-v3-schema/);
    assert.match(sql, /atomic_import_reviewed_v3_legacy_validation_projection\(jsonb,jsonb\)/);
    assert.doesNotMatch(sql, /Gladiator|Per4m|10 Reps/i);
    assert.doesNotMatch(sql, /create\s+table|alias_registry|flavour_aliases/i);
    assert.doesNotMatch(sql, /create\s+(?:or\s+replace\s+)?function\s+public\.(?:apply_approved_product_import_plan|atomic_import_apply_standard_plan_core)/i);
    assert.doesNotMatch(sql, /\bgrant\s+execute\b/i);
    assert.doesNotMatch(sql, /\b(?:insert into|update|delete from)\s+public\.(?:retailers|products|product_variants|retailer_products|offers|price_history|approved_import_plans)\b/i);
  }
  assert.equal((migration.match(/create or replace function public\.atomic_import_reviewed_v3_legacy_validation_projection/g) || []).length, 1);
  assert.match(migration, /48ce4f1bf0cb9c9d5dd75f2617b92482a19806bc272bd9ee95adab3518e5d92a/);
  assert.match(migration, /7714cb21a64af063079c34cd5929b242030913c850532d5e71162839b974f1e6/);
  assert.match(migration, /reviewed_action'='map_existing_variant'/);
  assert.match(migration, /v_validation_options:=jsonb_set/);
  assert.match(rollback, /schema_migrations[\s\S]*20261022080000/);
  assert.match(rollback, /blocked by live approval/);
  assert.match(rollback, /blocked by dependent execution/);
  assert.match(rollback, /7714cb21a64af063079c34cd5929b242030913c850532d5e71162839b974f1e6/);
  assert.match(rollback, /48ce4f1bf0cb9c9d5dd75f2617b92482a19806bc272bd9ee95adab3518e5d92a/);
});

test("reviewed V3 evidence parity migration is generic, validation-only, and exact-lineage guarded", () => {
  const migrationPath = path.join(SOURCE, REVIEWED_V3_EVIDENCE_PARITY_MIGRATION);
  const rollbackPath = path.join(ROOT, "supabase", "rollbacks", REVIEWED_V3_EVIDENCE_PARITY_ROLLBACK);
  const migration = fs.readFileSync(migrationPath, "utf8");
  const rollback = fs.readFileSync(rollbackPath, "utf8");
  assert.equal(sha256File(migrationPath), REVIEWED_V3_EVIDENCE_PARITY_SHA256);
  assert.equal(sha256File(rollbackPath), REVIEWED_V3_EVIDENCE_PARITY_ROLLBACK_SHA256);
  for (const sql of [migration, rollback]) {
    assert.match(sql, /^begin;[\s\S]*commit;\s*$/i);
    assert.match(sql, /reviewed-catalogue-v3-schema/);
    assert.match(sql, /pg_advisory_xact_lock/);
    assert.match(sql, /blocked by live approval/);
    assert.doesNotMatch(sql, /Gladiator|\bABE\b|Gas Mark|retailer_id\s*=\s*15|product_id\s*=\s*(?:273|884)/i);
    assert.doesNotMatch(sql, /\bgrant\s+(?:select|insert|update|delete|execute)\b/i);
    assert.doesNotMatch(sql, /\b(?:insert into|update|delete from)\s+public\.(?:retailers|products|product_variants|retailer_products|offers|price_history|approved_import_plans)\b/i);
  }
  assert.equal((migration.match(/create or replace function public\.atomic_import_reviewed_v3_physical_role_allowed/g) || []).length, 1);
  assert.equal((migration.match(/create or replace function public\.atomic_import_reviewed_v3_count_role_allowed/g) || []).length, 1);
  assert.equal((migration.match(/create or replace function public\.atomic_import_reviewed_v3_legacy_validation_projection/g) || []).length, 1);
  assert.match(migration, /v_evidence := v_reviewed_v3_legacy_evidence/);
  assert.match(migration, /canonical size does not select exactly one proven role/);
  assert.match(migration, /physical and count roles conflict/);
  assert.match(migration, /app\.reviewed_v3_evidence_parity_counts/);
  assert.match(rollback, /schema_migrations[\s\S]*20261022120000/);
  assert.match(rollback, /blocked by dependent execution/);
  assert.match(rollback, /154d86c8abd1a0dc5aaa0bc71704be17c590af578dfffbea2adff82847068a49/);
  assert.match(rollback, /7714cb21a64af063079c34cd5929b242030913c850532d5e71162839b974f1e6/);
});

test("reviewed V3 composite create size projection is generic, projection-only, and rollback-guarded", () => {
  const migrationPath = path.join(SOURCE, REVIEWED_V3_COMPOSITE_CREATE_SIZE_MIGRATION);
  const rollbackPath = path.join(ROOT, "supabase", "rollbacks", REVIEWED_V3_COMPOSITE_CREATE_SIZE_ROLLBACK);
  const migration = fs.readFileSync(migrationPath, "utf8");
  const rollback = fs.readFileSync(rollbackPath, "utf8");
  assert.equal(sha256File(migrationPath), REVIEWED_V3_COMPOSITE_CREATE_SIZE_SHA256);
  assert.equal(sha256File(rollbackPath), REVIEWED_V3_COMPOSITE_CREATE_SIZE_ROLLBACK_SHA256);
  for (const sql of [migration, rollback]) {
    assert.match(sql, /^begin;[\s\S]*commit;\s*$/i);
    assert.match(sql, /reviewed-catalogue-v3-schema/);
    assert.match(sql, /pg_advisory_xact_lock/);
    assert.match(sql, /blocked by live approval/);
    assert.match(sql, /atomic_import_reviewed_v3_legacy_validation_projection\(jsonb,jsonb\)/);
    assert.doesNotMatch(sql, /Gladiator|Infinity|EHP Labs|retailer_id\s*=\s*15/i);
    assert.doesNotMatch(sql, /\bgrant\s+(?:select|insert|update|delete|execute)\b/i);
    assert.doesNotMatch(sql, /\b(?:insert into|update|delete from)\s+public\.(?:retailers|products|product_variants|retailer_products|offers|price_history|approved_import_plans)\b/i);
  }
  assert.match(migration, /composite physical target differs/);
  assert.match(migration, /2548c3b702403a2fda4176dbe732c993d85e14690157286aa65029f434813dff/);
  assert.match(rollback, /schema_migrations[\s\S]*20261024120000/);
  assert.match(rollback, /blocked by dependent execution/);
  assert.match(rollback, /cc0be112418a5843f1526d9ee2c746564cb9ec40d6be1ff26724fbc92934bda5/);
});

test("reviewed V3 canonical identity evidence migration is generic, fail-closed, and rollback-guarded", () => {
  const migrationPath = path.join(SOURCE, REVIEWED_V3_CANONICAL_EVIDENCE_MIGRATION);
  const rollbackPath = path.join(ROOT, "supabase", "rollbacks", REVIEWED_V3_CANONICAL_EVIDENCE_ROLLBACK);
  const migration = fs.readFileSync(migrationPath, "utf8");
  const rollback = fs.readFileSync(rollbackPath, "utf8");
  assert.equal(sha256File(migrationPath), REVIEWED_V3_CANONICAL_EVIDENCE_SHA256);
  assert.equal(sha256File(rollbackPath), REVIEWED_V3_CANONICAL_EVIDENCE_ROLLBACK_SHA256);
  assert.match(migration, /atomic_import_reviewed_v3_canonical_role_allowed/);
  assert.match(migration, /04392ff0eff0e814ba54e41d0b9af38478174eda6f427e7eefcc35d18c7b3e0c/);
  assert.match(migration, /033cd54202f3ed2946eb78ba37a311c5a56a4f6eb421c0424b3239ad75c19baf/);
  assert.match(migration, /security definer/);
  assert.match(migration, /set search_path=pg_catalog, public, pg_temp/);
  assert.match(migration, /V3_CANONICAL_RAW_FACT_BINDING_MISMATCH/);
  assert.match(migration, /v_external_options->>\(v_fact->>'source_key'\) is distinct from v_fact->>'raw_value'/);
  assert.match(migration, /revoke all on function .* from public,anon,authenticated,service_role/);
  assert.doesNotMatch(migration, /Gladiator|Kayow|Tongkat|TWP|retailer[_ ]?15/i);
  assert.doesNotMatch(migration, /insert\s+into\s+public\.(products|product_variants|retailer_products|offers|price_history)/i);
  assert.match(rollback, /rollback blocked by durable evidence-backed approval/);
  assert.match(rollback, /033cd54202f3ed2946eb78ba37a311c5a56a4f6eb421c0424b3239ad75c19baf/);
  assert.match(rollback, /cc6c8017e87a3f02129dbd855960d8078348eb8271713a274e26ef5dcdf15f46/);
  assert.match(rollback, /04392ff0eff0e814ba54e41d0b9af38478174eda6f427e7eefcc35d18c7b3e0c/);
  assert.match(rollback, /drop function public\.atomic_import_reviewed_v3_canonical_role_allowed/);
});

test("reviewed V3 canonical evidence apply projection migration is generic and restores exact lineage", () => {
  const migrationPath = path.join(SOURCE, REVIEWED_V3_CANONICAL_EVIDENCE_APPLY_PROJECTION_MIGRATION);
  const rollbackPath = path.join(ROOT, "supabase", "rollbacks", REVIEWED_V3_CANONICAL_EVIDENCE_APPLY_PROJECTION_ROLLBACK);
  const migration = fs.readFileSync(migrationPath, "utf8");
  const rollback = fs.readFileSync(rollbackPath, "utf8");
  assert.equal(sha256File(migrationPath), REVIEWED_V3_CANONICAL_EVIDENCE_APPLY_PROJECTION_SHA256);
  assert.equal(sha256File(rollbackPath), REVIEWED_V3_CANONICAL_EVIDENCE_APPLY_PROJECTION_ROLLBACK_SHA256);
  for (const sql of [migration, rollback]) {
    assert.match(sql, /^begin;[\s\S]*commit;\s*$/i);
    assert.match(sql, /reviewed-catalogue-v3-schema/);
    assert.match(sql, /blocked by live approval/);
    assert.match(sql, /atomic_import_reviewed_v3_legacy_validation_projection\(jsonb,jsonb\)/);
    assert.match(sql, /canonical_identity_evidence/);
    assert.doesNotMatch(sql, /Gladiator|Kayow|Tongkat|TWP|Infinity|retailer_id\s*=\s*(?:12|15)/i);
    assert.doesNotMatch(sql, /\bgrant\s+(?:select|insert|update|delete|execute)\b/i);
    assert.doesNotMatch(sql, /\b(?:insert into|update|delete from)\s+public\.(?:retailers|products|product_variants|retailer_products|offers|price_history|approved_import_plans)\b/i);
    assert.doesNotMatch(sql, /create\s+(?:or\s+replace\s+)?function\s+public\.atomic_import_apply_standard_plan_core/i);
  }
  assert.match(migration, /2548c3b702403a2fda4176dbe732c993d85e14690157286aa65029f434813dff/);
  assert.match(migration, /8bc6eb2fd25499182cfbd70f29f9316056f36f8d403232a5fa6ee35df786a80c/);
  assert.match(rollback, /schema_migrations[\s\S]*20261026120000/);
  assert.match(rollback, /blocked by dependent execution/);
  assert.match(rollback, /8bc6eb2fd25499182cfbd70f29f9316056f36f8d403232a5fa6ee35df786a80c/);
  assert.match(rollback, /2548c3b702403a2fda4176dbe732c993d85e14690157286aa65029f434813dff/);
});

test("reviewed V3.1 consolidation seals exactly six owned functions without shared-core changes", () => {
  const migrationPath = path.join(SOURCE, REVIEWED_V3_1_CONSOLIDATION_MIGRATION);
  const rollbackPath = path.join(ROOT, "supabase", "rollbacks", REVIEWED_V3_1_CONSOLIDATION_ROLLBACK);
  const migration = fs.readFileSync(migrationPath, "utf8");
  const rollback = fs.readFileSync(rollbackPath, "utf8");
  assert.equal(sha256File(migrationPath), REVIEWED_V3_1_CONSOLIDATION_SHA256);
  assert.equal(sha256File(rollbackPath), REVIEWED_V3_1_CONSOLIDATION_ROLLBACK_SHA256);
  const exactFunctions = [
    "atomic_import_reviewed_v3_physical_role_allowed",
    "atomic_import_reviewed_v3_count_role_allowed",
    "atomic_import_reviewed_v3_legacy_validation_projection",
    "atomic_import_reviewed_v3_legacy_validation_evidence",
    "atomic_import_reviewed_v3_canonical_role_allowed",
    "atomic_import_validate_reviewed_catalogue_v3_plan",
  ];
  for (const sql of [migration, rollback]) {
    assert.equal((sql.match(/CREATE OR REPLACE FUNCTION public\./g) || []).length, 6);
    for (const functionName of exactFunctions) {
      assert.match(sql, new RegExp(`CREATE OR REPLACE FUNCTION public\\.${functionName}\\(`));
    }
    assert.doesNotMatch(sql, /CREATE OR REPLACE FUNCTION public\.(?:atomic_import_apply_standard_plan_core|atomic_import_validate_pre_source_metadata_plan_core|validate_product_import_plan_read_only|apply_approved_product_import_plan)/i);
    assert.doesNotMatch(sql, /execute\s+replace|replace\s*\(\s*pg_get_functiondef/i);
    assert.doesNotMatch(sql, /Gladiator|Kayow|Tongkat|TWP|Infinity|retailer_id\s*=\s*(?:12|15)/i);
    assert.doesNotMatch(sql, /\b(?:insert into|update|delete from)\s+public\.(?:retailers|products|product_variants|retailer_products|offers|price_history|approved_import_plans)\b/i);
    assert.match(sql, /blocked by live approval/);
    assert.match(sql, /changed business counts/);
    assert.match(sql, /changed owner, volatility, security, search_path or ACL/);
    assert.match(sql, /0fb47d632b21b4323a16fd4e9a3ec9886b747a21014e247e8d73f7999a586209/);
    assert.match(sql, /9367d8cd30f742a163b2f4b4a8f48488b432862bb5c8b04d61755884ea72fe0c/);
  }
  assert.match(rollback, /V3\.1 consolidation rollback ledger entry missing/);
});

test("an additional pending migration fails closed", () => {
  const sourceDir = sourceCopy();
  fs.copyFileSync(
    path.join(sourceDir, "20260726150000_seed_reviewed_fit_house_catalogue_closeout.sql"),
    path.join(sourceDir, "20260726110000_unexpected_pending.sql"),
  );
  assert.throws(() => validateSelection(validInput({ sourceDir })), /pending migration count mismatch/);
});

test("a missing applied staging migration fails closed against the ledger", () => {
  const sourceDir = sourceCopy();
  fs.rmSync(path.join(sourceDir, "20260726150000_seed_reviewed_fit_house_catalogue_closeout.sql"));
  assert.throws(() => validateSelection(validInput({ sourceDir })), /remote-only migrations/);
});

test("a remote-only migration fails closed", () => {
  const ledger = currentRemoteLedger();
  ledger[0] = { version: "20260712000000", name: "remote_only" };
  assert.throws(() => validateSelection(validInput({ remoteLedger: ledger })), /remote-only migrations/);
});

test("modified copied SQL is detected and no workdir is published", () => {
  const selection = validateSelection(validInput());
  const allowedRoot = temporaryRoot();
  const workdir = path.join(allowedRoot, "selected");
  assert.throws(
    () => materializeSelectedWorkdir({
      selection,
      sourceDir: SOURCE,
      configFile: CONFIG,
      workdir,
      allowedWorkdirRoot: allowedRoot,
      copyFile(source, destination) {
        fs.copyFileSync(source, destination);
        if (destination.endsWith(".sql")) fs.appendFileSync(destination, "\n-- mutation\n");
      },
    }),
    /copied SQL content mismatch/,
  );
  assert.equal(fs.existsSync(workdir), false);
});

test("materialization preserves every original migration byte-for-byte", () => {
  const before = new Map(
    fs.readdirSync(SOURCE)
      .filter((filename) => filename.endsWith(".sql"))
      .map((filename) => [filename, sha256File(path.join(SOURCE, filename))]),
  );
  const selection = validateSelection(validInput());
  const allowedRoot = temporaryRoot();
  const workdir = materializeSelectedWorkdir({
    selection,
    sourceDir: SOURCE,
    configFile: CONFIG,
    workdir: path.join(allowedRoot, "selected"),
    allowedWorkdirRoot: allowedRoot,
  });
  assert.equal(fs.readdirSync(path.join(workdir, "supabase", "migrations")).length, CURRENT_STAGING_LEDGER_COUNT + STAGING_PENDING.length);
  for (const [filename, hash] of before) {
    assert.equal(sha256File(path.join(SOURCE, filename)), hash);
  }
  for (const pending of CONTRACT.pending) {
    const copiedPending = path.join(workdir, "supabase", "migrations", pending.filename);
    assert.equal(sha256File(copiedPending), pending.sha256);
  }
});

test("the frozen fixture reproduces the approved staging ledger fingerprint", () => {
  const rows = currentRemoteLedger();
  assert.equal(rows.length, CONTRACT.ledgerCount);
  assert.equal(ledgerRowsFingerprint(rows, { targetEnvironment: "STAGING" }), CONTRACT.ledgerFingerprint);
});

test("current production ledger retains reviewed identity, URL, GTIN and publication migrations", () => {
  const contract = CONTRACTS.PRODUCTION;
  const excluded = new Set(Object.keys(contract.excluded));
  for (const filename of contract.appliedExcluded) excluded.delete(filename);
  const pending = new Set(contract.pending.map(({ filename }) => filename));
  const remoteLedger = fs.readdirSync(SOURCE)
    .filter((filename) =>
      /^\d{14}_[a-z0-9_]+\.sql$/.test(filename) &&
      !excluded.has(filename) &&
      !pending.has(filename))
    .sort()
    .map((filename) => {
      const identifier = filename.slice(0, -4);
      const split = identifier.indexOf("_");
      return { version: identifier.slice(0, split), name: identifier.slice(split + 1) };
    });
  const result = validateSelection({
    environment: "PRODUCTION",
    projectRef: contract.projectRef,
    databaseTarget: {
      target_environment: "PRODUCTION",
      project_ref: contract.projectRef,
      database_identity: contract.databaseIdentity,
    },
    remoteLedger,
    sourceDir: SOURCE,
  });
  assert.equal(result.ledger_count, CURRENT_PRODUCTION_LEDGER_COUNT);
  assert.equal(result.ledger_fingerprint, contract.ledgerFingerprint);
  assert.equal(result.selected_files.length, CURRENT_PRODUCTION_LEDGER_COUNT + PRODUCTION_PENDING.length);
  assert.ok(result.selected_files.includes(OWNER_WITHDRAWAL_MIGRATION));
  assert.ok(migrationBinding("PRODUCTION").versions.includes(OWNER_WITHDRAWAL_MIGRATION.slice(0,-4)));
  assert.deepEqual(result.pending_files, PRODUCTION_PENDING.map(({ filename }) => filename));
  assert.deepEqual(result.pending_sha256s, Object.fromEntries(PRODUCTION_PENDING.map(({filename, sha256}) => [filename, sha256])));
  assert.equal(result.pending_file, result.pending_files.length===1 ? result.pending_files[0] : null);
  assert.equal(result.pending_sha256, result.pending_files.length===1 ? result.pending_sha256s[result.pending_files[0]] : null);
  assert.ok(result.selected_files.includes(PENDING_REFRESH_BINDING_MIGRATION));
  assert.ok(result.selected_files.includes(PRODUCT_PACK_CORRECTION_REISSUE_MIGRATION));
  assert.ok(result.excluded_files.includes(PRODUCT_PACK_CORRECTION_MIGRATION));
  assert.ok(!result.selected_files.includes(PRODUCT_PACK_CORRECTION_MIGRATION));
  assert.ok(result.selected_files.includes(SEO15_INVENTORY_OPTIMIZATION_MIGRATION));
  assert.ok(result.selected_files.includes("20260929133000_extend_expired_sequential_plan_close.sql"));
  assert.ok(result.excluded_files.includes("20260929133000_extend_expired_sequential_plan_close.sql"));
  assert.ok(result.selected_files.includes("20261004120000_add_central_control_plan_readback.sql"));
  assert.ok(result.excluded_files.includes("20261004120000_add_central_control_plan_readback.sql"));
  assert.ok(result.selected_files.includes("20261006120000_extend_partial_sequential_plan_close.sql"));
  assert.ok(result.excluded_files.includes("20261006120000_extend_partial_sequential_plan_close.sql"));
  assert.ok(result.selected_files.includes("20261006170000_add_automation_review_owner_decision_validation.sql"));
  assert.ok(result.selected_files.includes("20261006190000_add_automation_review_verified_postflight_recovery.sql"));
  assert.ok(result.excluded_files.includes("20261006190000_add_automation_review_verified_postflight_recovery.sql"));
  assert.ok(result.selected_files.includes(REVIEWED_V3_PARENT_FORMAT_MIGRATION));
  assert.ok(result.selected_files.includes(REVIEWED_V3_1_CONSOLIDATION_MIGRATION));
  assert.ok(result.selected_files.includes(REVIEWED_V3_EVIDENCE_PARITY_MIGRATION));
  assert.ok(result.selected_files.includes(REVIEWED_V3_EXISTING_VARIANT_ALIAS_MIGRATION));
  for (const filename of [
    ENVIRONMENT_SAFE_REVIEWED_STATE_MIGRATION,
    ENVIRONMENT_SAFE_REVIEWED_V3_MIGRATION,
    ENVIRONMENT_SAFE_REVIEWED_V3_OPTION_ROLE_MIGRATION,
    REVIEWED_V3_POST_CREATE_OPTION_ROLE_MIGRATION,
    REVIEWED_V3_PARENT_POLICY_MIGRATION,
    REVIEWED_V3_PLURAL_FLAVOUR_MIGRATION,
  ]) assert.ok(result.selected_files.includes(filename));
  assert.ok(result.selected_files.includes(SEO15_GYM_HIGH_SOURCE_RELEASE_MIGRATION));
  assert.ok(result.selected_files.includes("20261009120000_add_compact_other_retailer_fingerprint.sql"));
  assert.ok(result.excluded_files.includes("20261009120000_add_compact_other_retailer_fingerprint.sql"));
  assert.ok(result.selected_files.includes("20261008200000_consolidate_shared_executor_state_reads.sql"));
  assert.ok(result.excluded_files.includes("20261008200000_consolidate_shared_executor_state_reads.sql"));
  assert.ok(result.selected_files.includes("20261008140000_add_active_retailer_parent_inventory.sql"));
  assert.ok(result.excluded_files.includes("20261008140000_add_active_retailer_parent_inventory.sql"));
  assert.ok(result.selected_files.includes(
    "20261008100000_align_shared_stable_oos_validation.sql",
  ));
  assert.ok(result.selected_files.includes(ALL_WRITER_SERIALIZATION_MIGRATION));
  assert.ok(result.selected_files.includes(NUTRITION_CITRULLINE_COMPONENTS_MIGRATION));
  assert.ok(result.selected_files.includes(NUTRITION_CREATINE_COMPONENTS_MIGRATION));
  assert.ok(result.selected_files.includes(JONS_INTERRUPTED_REFRESH_MIGRATION));
  assert.ok(result.selected_files.includes(TEN_REPS_INTERRUPTED_REFRESH_MIGRATION));
  assert.equal(sha256File(path.join(SOURCE, REVIEWED_CATALOGUE_COUNT_MIGRATION)), REVIEWED_CATALOGUE_COUNT_SHA256);
  assert.equal(sha256File(path.join(SOURCE, REVIEWED_ENERGY_MIGRATION)), REVIEWED_ENERGY_SHA256);
  assert.equal(sha256File(path.join(SOURCE, REVIEWED_EXISTING_CATEGORIES_MIGRATION)), REVIEWED_EXISTING_CATEGORIES_SHA256);
  assert.equal(sha256File(path.join(SOURCE, REVIEWED_VARIANT_COUNT_MIGRATION)), REVIEWED_VARIANT_COUNT_SHA256);
  assert.equal(sha256File(path.join(SOURCE, REVIEWED_COUNT_SIBLING_MIGRATION)), REVIEWED_COUNT_SIBLING_SHA256);
  assert.equal(sha256File(path.join(SOURCE, REVIEWED_COUNT_NORMALIZATION_MIGRATION)), REVIEWED_COUNT_NORMALIZATION_SHA256);
  assert.ok(result.selected_files.includes(REVIEWED_COUNT_NORMALIZATION_MIGRATION));
  assert.ok(result.selected_files.includes(TEN_REPS_SYNC_REGISTRATION_MIGRATION));
  assert.ok(result.selected_files.includes(INTERRUPTED_SHARED_REFRESH_MIGRATION));
  assert.ok(result.selected_files.includes(EXPIRED_DISCOUNT_JONS_MIGRATION));
  assert.ok(result.selected_files.includes(SERIALIZED_SHARED_REFRESH_MIGRATION));
  assert.ok(result.selected_files.includes(PRICE_HISTORY_REUSE_MIGRATION));
  assert.ok(result.selected_files.includes(REVIEWED_COUNT_SIBLING_MIGRATION));
  assert.ok(result.selected_files.includes(REVIEWED_VARIANT_COUNT_MIGRATION));
  assert.ok(result.selected_files.includes(REVIEWED_EXISTING_CATEGORIES_MIGRATION));
  assert.ok(result.selected_files.includes(REVIEWED_CATALOGUE_PACKAGE_MIGRATION));
  assert.ok(result.selected_files.includes(TEN_REPS_V9_SIBLING_VARIANTS_MIGRATION));
  assert.ok(result.selected_files.includes(TEN_REPS_NEW_PRODUCTS_V9_MIGRATION));
  assert.ok(result.selected_files.includes(TEN_REPS_NEW_PRODUCTS_V8_MIGRATION));
  assert.ok(result.selected_files.includes(TEN_REPS_V8_SHORT_SOURCE_IDS_MIGRATION));
  assert.ok(result.selected_files.includes(TEN_REPS_V8_SIBLING_VARIANTS_MIGRATION));
  assert.ok(result.selected_files.includes(WHEY_REVIEWED_3_MIGRATION));
  assert.ok(result.selected_files.includes(EBAY_REVIEWED_34_MIGRATION));
  assert.ok(result.selected_files.includes(REVIEWED_VARIANT_REBIND_MIGRATION));
  assert.ok(result.selected_files.includes(REVIEWED_VARIANT_DIGEST_FIX_MIGRATION));
  assert.ok(result.selected_files.includes(REVIEWED_VARIANT_EXECUTOR_ACL_MIGRATION));
  assert.ok(result.selected_files.includes(WHEY_REVIEWED_SCOPE_MIGRATION));
  assert.ok(result.selected_files.includes(FIT_HOUSE_EXPIRED_PLAN_MIGRATION));
  assert.ok(result.selected_files.includes(WHEY_REGISTRATION_EXCLUSION_MIGRATION));
  assert.ok(result.selected_files.includes(REVIEW_QUEUE_PUBLICATION_MIGRATION));
  assert.ok(result.selected_files.includes(TIMESTAMP_GUARD_MIGRATION));
  assert.ok(result.selected_files.includes(TIMESTAMP_OPERATOR_MIGRATION));
  assert.ok(result.selected_files.includes(
    "20260825163000_create_jons_exact_pack_canary_5.sql",
  ));
  assert.ok(result.selected_files.includes(
    "20260825170000_create_jons_exact_pack_ready_servings_10.sql",
  ));
  assert.ok(result.selected_files.includes(
    "20260826090000_enable_gym_high_price_observation_producer.sql",
  ));
  assert.ok(result.selected_files.includes(
    "20260826100000_create_gym_high_exact_pack_9.sql",
  ));
  assert.ok(result.selected_files.includes(
    "20260826110000_create_gym_high_shred_mode_exact_pack.sql",
  ));
  assert.ok(result.selected_files.includes(
    "20260826120000_create_fit_house_exact_pack_batch_15.sql",
  ));
  assert.ok(result.selected_files.includes(
    "20260826130000_create_fit_house_retailer_evidence_exact_pack_11.sql",
  ));
  assert.ok(result.selected_files.includes(
    "20260826140000_create_fit_house_retailer_evidence_exact_pack_27.sql",
    "20260826150000_create_fit_house_owner_reviewed_exact_pack_24.sql",
  ));
  assert.ok(result.selected_files.includes(
    "20260826160000_create_fit_house_owner_reviewed_exact_pack_10.sql",
  ));
  assert.ok(result.selected_files.includes(
    "20260826170000_create_fit_house_sodium_butyrate_exact_pack.sql",
  ));
  assert.ok(result.selected_files.includes(
    "20260826180000_resolve_fit_house_six_exact_pack_conflicts.sql",
  ));
  assert.ok(result.selected_files.includes(
    "20260826190000_enable_fit_house_price_observation_producer.sql",
  ));
});

test("runtime production artifacts bind the same migration ledger as the production selector", () => {
  const binding = migrationBinding("PRODUCTION");
  assert.equal(binding.versions.length, CONTRACTS.PRODUCTION.ledgerCount);
  assert.equal(binding.fingerprint, CONTRACTS.PRODUCTION.ledgerFingerprint);
  assert.deepEqual(CONTRACTS.PRODUCTION.pending, PRODUCTION_PENDING);
  assert.equal(CONTRACTS.PRODUCTION.excluded[STAGING_REVIEWED_SIZE_PROJECTION], STAGING_REVIEWED_SIZE_PROJECTION_SHA256);
  assert.ok(!binding.versions.includes(STAGING_REVIEWED_SIZE_PROJECTION.slice(0, -4)));
  assert.ok(!binding.versions.includes(PRODUCT_PACK_CORRECTION_MIGRATION.slice(0, -4)));
  assert.ok(binding.versions.includes(PRODUCT_PACK_CORRECTION_REISSUE_MIGRATION.slice(0, -4)));
  assert.equal(CONTRACTS.PRODUCTION.excluded[PRODUCT_PACK_CORRECTION_MIGRATION], PRODUCT_PACK_CORRECTION_SHA256);
  assert.ok(binding.versions.includes(GLADIATOR_PARENT_APPROVAL_MIGRATION.slice(0, -4)));
  assert.ok(binding.versions.includes(REVIEWED_V3_COMPOSITE_CREATE_SIZE_MIGRATION.slice(0, -4)));
  assert.ok(binding.versions.includes(REVIEWED_V3_EVIDENCE_PARITY_MIGRATION.slice(0, -4)));
  assert.ok(binding.versions.includes(REVIEWED_V3_EXISTING_VARIANT_ALIAS_MIGRATION.slice(0, -4)));
  assert.ok(binding.versions.includes(REVIEWED_V3_PARENT_FORMAT_MIGRATION.slice(0, -4)));
  assert.ok(binding.versions.includes(GHOST_LIFESTYLE_METADATA_MIGRATION.slice(0, -4)));
  assert.ok(binding.versions.includes(REVIEWED_V3_ROLE_AWARE_SIZE_MIGRATION.slice(0, -4)));
  assert.ok(binding.versions.includes("20260929133000_extend_expired_sequential_plan_close"));
  assert.ok(binding.versions.includes(SEO15_GYM_HIGH_SOURCE_RELEASE_MIGRATION.slice(0, -4)));
  for (const filename of [
    ENVIRONMENT_SAFE_REVIEWED_STATE_MIGRATION,
    ENVIRONMENT_SAFE_REVIEWED_V3_MIGRATION,
    ENVIRONMENT_SAFE_REVIEWED_V3_OPTION_ROLE_MIGRATION,
    REVIEWED_V3_POST_CREATE_OPTION_ROLE_MIGRATION,
    REVIEWED_V3_PARENT_POLICY_MIGRATION,
    REVIEWED_V3_PLURAL_FLAVOUR_MIGRATION,
  ]) assert.ok(binding.versions.includes(filename.slice(0, -4)));
  for (const filename of [
    REVIEWED_STATE_MIGRATION,
    REVIEWED_V3_MIGRATION,
    REVIEWED_V3_OPTION_ROLE_MIGRATION,
  ]) assert.ok(!binding.versions.includes(filename.slice(0, -4)));
});

test("applied excluded production migration participates in the canonical ledger exactly once", () => {
  const contract = CONTRACTS.PRODUCTION;
  const binding = migrationBinding("PRODUCTION");
  const remoteLedger = binding.versions.map((value) => {
    const split = value.indexOf("_");
    return { version: value.slice(0, split), name: value.slice(split + 1) };
  });

  for (const [filename, sha256] of [
    [SEALED_ARTIFACTS_REGISTRY_MIGRATION, SEALED_ARTIFACTS_REGISTRY_SHA256],
    [VERIFIED_REVIEW_STOCK_TRANSITION_READER_MIGRATION, VERIFIED_REVIEW_STOCK_TRANSITION_READER_SHA256],
  ]) {
    assert.equal(contract.excluded[filename], sha256);
    assert.ok(APPLIED_EXCLUSIONS.PRODUCTION.includes(filename));
    assert.ok(contract.appliedExcluded.includes(filename));
    assert.equal(binding.versions.filter((value) => value === filename.slice(0, -4)).length, 1);
  }
  assert.equal(binding.versions.length, contract.ledgerCount);
  assert.equal(binding.fingerprint, contract.ledgerFingerprint);

  const result = validateSelection({
    environment: "PRODUCTION",
    projectRef: contract.projectRef,
    databaseTarget: {
      target_environment: "PRODUCTION",
      project_ref: contract.projectRef,
      database_identity: contract.databaseIdentity,
    },
    remoteLedger,
    sourceDir: SOURCE,
  });
  assert.ok(result.selected_files.includes(SEALED_ARTIFACTS_REGISTRY_MIGRATION));
  assert.ok(result.selected_files.includes(VERIFIED_REVIEW_STOCK_TRANSITION_READER_MIGRATION));
  assert.deepEqual(result.remote_only, []);
  assert.deepEqual(result.unexpected_local, []);
  assert.deepEqual(result.pending, PRODUCTION_PENDING.map(({ filename }) => filename.slice(0, -4)));
});

test("runtime staging artifacts bind the same migration ledger as the staging selector", () => {
  const binding = migrationBinding("STAGING");
  assert.equal(binding.versions.length, CONTRACTS.STAGING.ledgerCount);
  assert.equal(binding.fingerprint, CONTRACTS.STAGING.ledgerFingerprint);
  for (const filename of CONTRACTS.STAGING.appliedExcluded) {
    assert.ok(binding.versions.includes(filename.slice(0, -4)));
  }
  for (const { filename } of CONTRACTS.STAGING.pending) {
    assert.ok(!binding.versions.includes(filename.slice(0, -4)));
  }
  assert.ok(binding.versions.includes(PRODUCT_PACK_CORRECTION_MIGRATION.slice(0, -4)));
  assert.ok(!binding.versions.includes(PRODUCT_PACK_CORRECTION_REISSUE_MIGRATION.slice(0, -4)));
  assert.equal(CONTRACTS.STAGING.excluded[PRODUCT_PACK_CORRECTION_REISSUE_MIGRATION], PRODUCT_PACK_CORRECTION_REISSUE_SHA256);
  assert.equal(
    CONTRACTS.STAGING.excluded[SEO15_GYM_HIGH_SOURCE_RELEASE_MIGRATION],
    SEO15_GYM_HIGH_SOURCE_RELEASE_SHA256,
  );
  assert.ok(!binding.versions.includes(SEO15_GYM_HIGH_SOURCE_RELEASE_MIGRATION.slice(0, -4)));
});

test("production exclusions are exact and the approved identity foundation is selected", () => {
  const contract = CONTRACTS.PRODUCTION;
  assert.equal(Object.keys(contract.excluded).length, 37);
  assert.equal(contract.excluded[STAGING_DIMENSIONS.filename], undefined);
  assert.equal(sha256File(path.join(SOURCE, STAGING_DIMENSIONS.filename)), STAGING_DIMENSIONS.sha256);
  assert.equal(migrationBinding("PRODUCTION").versions.filter(id => id === STAGING_DIMENSIONS.filename.slice(0, -4)).length, 1);
  assert.equal(contract.excluded[STAGING_SACHET_COUNT.filename], STAGING_SACHET_COUNT.sha256);
  assert.ok(!migrationBinding("PRODUCTION").versions.includes(STAGING_SACHET_COUNT.filename.slice(0, -4)));
  assert.equal(contract.excluded[STAGING_PER_ITEM_PACK.filename], STAGING_PER_ITEM_PACK.sha256);
  assert.ok(!migrationBinding("PRODUCTION").versions.includes(STAGING_PER_ITEM_PACK.filename.slice(0, -4)));
  assert.equal(contract.excluded[STAGING_MASS_SERVINGS.filename], STAGING_MASS_SERVINGS.sha256);
  assert.ok(!migrationBinding("PRODUCTION").versions.includes(STAGING_MASS_SERVINGS.filename.slice(0, -4)));
  assert.equal(contract.excluded[STAGING_COUNT_PARITY.filename], STAGING_COUNT_PARITY.sha256);
  assert.ok(!migrationBinding("PRODUCTION").versions.includes(STAGING_COUNT_PARITY.filename.slice(0, -4)));
  assert.deepEqual(contract.pending, PRODUCTION_PENDING);
  assert.equal(
    contract.excluded["20261031120000_add_verified_automation_review_stock_transition_reader.sql"],
    "9d1f9c004d58926101c4adc60e7515d8040bc9b6102213180538113e1c925608",
  );
  assert.equal(
    CONTRACTS.STAGING.excluded["20261031120000_add_verified_automation_review_stock_transition_reader.sql"],
    "9d1f9c004d58926101c4adc60e7515d8040bc9b6102213180538113e1c925608",
  );
  assert.ok(APPLIED_EXCLUSIONS.PRODUCTION.includes("20261031120000_add_verified_automation_review_stock_transition_reader.sql"));
  assert.ok(!APPLIED_EXCLUSIONS.STAGING.includes("20261031120000_add_verified_automation_review_stock_transition_reader.sql"));
  assert.equal(
    migrationBinding("PRODUCTION").versions.filter((identifier) =>
      identifier === "20261031120000_add_verified_automation_review_stock_transition_reader").length,
    1,
  );
  assert.ok(!migrationBinding("STAGING").versions.includes("20261031120000_add_verified_automation_review_stock_transition_reader"));
  assert.equal(contract.excluded[PRODUCT_PACK_CORRECTION_MIGRATION], PRODUCT_PACK_CORRECTION_SHA256);
  assert.equal(
    contract.excluded["20261009120000_add_compact_other_retailer_fingerprint.sql"],
    "b365d247777650aba6333399d4173ecb369d85a1465074bb6961c23b94f2ac84",
  );
  assert.equal(
    contract.excluded["20261008200000_consolidate_shared_executor_state_reads.sql"],
    "a4701b3b94573e453a359f228e0914405d58f338b82d7b5f7158fc5cec385826",
  );
  assert.equal(
    contract.excluded["20260929133000_extend_expired_sequential_plan_close.sql"],
    "b0a4cac2d9c30989f00570bf1c63036daf190fffbcc7b08b17c616761bc6a380",
  );
  assert.equal(
    contract.excluded["20261004120000_add_central_control_plan_readback.sql"],
    "cdcad9de57122fd4a78b8fd3cdad4ba19558e7981861c585e2e4fdeef816a3d8",
  );
  assert.equal(
    contract.excluded["20261006120000_extend_partial_sequential_plan_close.sql"],
    "cecf5e78e058adeb32d088ea9e4ef2eb9442c24be535bd8eb026a9516bcf9fe0",
  );
  assert.equal(
    contract.excluded["20261006190000_add_automation_review_verified_postflight_recovery.sql"],
    "1f4182a456916c1a8b3c19be89cb46c870d92b4060a2a9c4fbd62291b538f7d8",
  );
  assert.ok(!Object.hasOwn(
    contract.excluded,
    "20260824160000_add_identity_proven_price_observations.sql",
  ));
  assert.ok(!Object.hasOwn(
    contract.excluded,
    "20260816173000_extend_guarded_gtin_promotion_exact_36.sql",
  ));
  assert.ok(!Object.hasOwn(
    contract.excluded,
    "20260719100000_add_production_retailer_sync_enablement.sql",
  ));
  assert.equal(contract.requiredDatabaseUser, "postgres");
  assert.equal(contract.databaseUrlEnvironmentKey, "SUPPLEMENTSCOUT_PRODUCTION_OWNER_DATABASE_URL");
});

test("production CLI defaults to an explicit owner credential and production workdir", () => {
  const parsed = parseArgs([
    "--environment=PRODUCTION",
    `--project-ref=${CONTRACTS.PRODUCTION.projectRef}`,
  ]);
  assert.equal(path.basename(parsed.envFile), "production-owner.env");
  assert.equal(path.basename(parsed.workdir), "supabase-production-selected");
});

test("process credential mode keeps the staging database URL out of files and copies only required keys", () => {
  const parsed = parseArgs([
    "--environment=STAGING",
    `--project-ref=${CONTRACTS.STAGING.projectRef}`,
    "--credential-source=process",
  ]);
  assert.equal(parsed.credentialSource, "process");
  assert.equal(parsed.envFile, null);

  const environment = loadCredentialEnvironment(parsed, CONTRACTS.STAGING, {
    SUPPLEMENTSCOUT_STAGING_PROJECT_REF: CONTRACTS.STAGING.projectRef,
    SUPPLEMENTSCOUT_STAGING_DATABASE_URL: "postgresql://masked-in-memory-only",
    SUPPLEMENTSCOUT_PRODUCTION_OWNER_DATABASE_URL: "must-not-cross-boundary",
    UNRELATED_SECRET: "must-not-be-copied",
  });
  assert.deepEqual(environment, {
    SUPPLEMENTSCOUT_STAGING_PROJECT_REF: CONTRACTS.STAGING.projectRef,
    SUPPLEMENTSCOUT_STAGING_DATABASE_URL: "postgresql://masked-in-memory-only",
  });
  assert.ok(!Object.hasOwn(environment, "SUPPLEMENTSCOUT_PRODUCTION_OWNER_DATABASE_URL"));
  assert.ok(!Object.hasOwn(environment, "UNRELATED_SECRET"));
});

test("process credential mode rejects an environment file and unknown credential sources", () => {
  const required = ["--environment=STAGING", `--project-ref=${CONTRACTS.STAGING.projectRef}`];
  assert.throws(
    () => parseArgs([...required, "--credential-source=process", "--env-file=.env"]),
    /cannot use an environment file/,
  );
  assert.throws(
    () => parseArgs([...required, "--credential-source=command-line"]),
    /must be file or process/,
  );
  assert.throws(
    () => parseArgs([
      "--environment=PRODUCTION",
      `--project-ref=${CONTRACTS.PRODUCTION.projectRef}`,
      "--credential-source=process",
    ]),
    /staging-only/,
  );
});

test("production owner guard rejects service role and accepts postgres only", () => {
  const contract = CONTRACTS.PRODUCTION;
  assert.throws(
    () => validateDatabaseOwner(contract, { current_user: "service_role" }),
    /requires database owner postgres/,
  );
  assert.doesNotThrow(() => validateDatabaseOwner(contract, { current_user: "postgres" }));
});

test("RA-004 compatibility and interface migrations remain SHA-bound and excluded from staging and production deployment", () => {
  const expected = {
    [RA004_CONTROL_STATE_MIGRATION]: "cfd7a93cb20845832b696183f5eb8a500f0474b4173829b85f6ac6bc73d4baaa",
    [RA004_PREFLIGHT_MIGRATION]: "9d6c1ea4df0bd86f84a4cb779a0824922f4e9bcc91681b734d5d18465a9e91be",
    [RA004_FORWARD_CONTROL_STATE_MIGRATION]: "699c911289e6b1eccd04ca778e8d26a36cbc2caf57b426eaede7b359991b2977",
    [RA004_FORWARD_PREFLIGHT_MIGRATION]: "6d1e3512792884cf0696e36d4c54f78d9d85e3e68b32cdd475a885f6138dc2f4",
    [RA004_COMPATIBILITY_MIGRATION]: "22b7102641d3aabee86f91d4b07185eb7e6cbed3a017ef8da0499fa2c9dfad7f",
  };
  for (const [filename, sha256] of Object.entries(expected)) {
    assert.equal(CONTRACTS.STAGING.excluded[filename], sha256);
    assert.equal(CONTRACTS.PRODUCTION.excluded[filename], sha256);
    assert.equal(sha256File(path.join(SOURCE, filename)), sha256);
    assert.ok(!CONTRACTS.STAGING.pending.some((entry) => entry.filename === filename));
    assert.ok(!CONTRACTS.PRODUCTION.pending.some((entry) => entry.filename === filename));
  }
});

test("RA-004 ACL/RLS diagnostic correction remains SHA-bound and closed in both selectors", () => {
  const filename = "20260928100000_diagnose_ra004_preflight_acl_rls.sql";
  const expected = "58aa82b328b9bb77c09b9975892042027a493254add99fb2e1dcf045303c0b0d";
  assert.equal(sha256File(path.join(SOURCE, filename)), expected);
  assert.equal(CONTRACTS.STAGING.excluded[filename], expected);
  assert.equal(CONTRACTS.PRODUCTION.excluded[filename], expected);
  assert.ok(!CONTRACTS.STAGING.pending.some((entry) => entry.filename === filename));
  assert.ok(!CONTRACTS.PRODUCTION.pending.some((entry) => entry.filename === filename));
});

test("owner-authorized ACL/RLS activation selects exactly one migration from ledger 97", () => {
  const fixture = require("./test-fixtures/ra004-ledger-fingerprint-v1/staging-ledger-97.json");
  assert.equal(RA004_ACL_ACTIVATION.status, "ATTEMPT_CONSUMED_FAILED_TERMINAL");
  assert.equal(RA004_ACL_ACTIVATION.execution.retry_authorized, false);
  assert.equal(RA004_ACL_ACTIVATION.execution.replayable, false);
  assert.throws(() => validateActivationManifest(CONTRACT, RA004_ACL_ACTIVATION), /status mismatch/);
  assert.equal(RA004_ACL_REACTIVATION.status, "ATTEMPT_CONSUMED_FAILED_TERMINAL");
  assert.equal(RA004_ACL_REACTIVATION.execution.primary_failure, "RA004_REVOKED_CREDENTIAL_RECONNECTED");
  assert.equal(RA004_ACL_REACTIVATION.execution.role_absent, true);
  assert.equal(RA004_ACL_REACTIVATION.execution.membership_absent, true);
  assert.throws(() => validateActivationManifest(CONTRACT, RA004_ACL_REACTIVATION), /status mismatch/);
  const prepared = structuredClone(RA004_ACL_REACTIVATION);
  prepared.status = "OWNER_AUTHORIZED_PREPARED_NOT_EXECUTED";
  prepared.execution = {
    runtime_activation_id: null,
    started: false,
    application_attempt_count: 0,
    preflight_attempt_count: 0,
    canary_attempt_count: 0,
    closed: false,
    retry_authorized: false,
    replayable: false,
  };
  const result = validateSelection(validInput({
    remoteLedger: fixture.rows,
    activationManifest: prepared,
  }));
  assert.deepEqual(result.pending_files, ["20260928100000_diagnose_ra004_preflight_acl_rls.sql"]);
  assert.deepEqual(result.pending_sha256s, {
    "20260928100000_diagnose_ra004_preflight_acl_rls.sql": "58aa82b328b9bb77c09b9975892042027a493254add99fb2e1dcf045303c0b0d",
  });
  assert.equal(result.ledger_count, 97);
  assert.equal(result.ledger_fingerprint, "bbfc25a25826ebfd4901941099903921e1f5adeb9d952eb6aa93c64939e3849c");
  assert.throws(() => parseArgs([
    "--environment=PRODUCTION",
    `--project-ref=${CONTRACTS.PRODUCTION.projectRef}`,
    `--activation-manifest=${RA004_ACL_REACTIVATION_FILE}`,
  ]), /staging-only/);
});

test("staging contract records ledger 127 with product pack correction applied", () => {
  const filename = "20260928100000_diagnose_ra004_preflight_acl_rls.sql";
  assert.equal(CONTRACT.ledgerCount, CURRENT_STAGING_LEDGER_COUNT);
  assert.equal(CONTRACT.ledgerFingerprint, CURRENT_STAGING_LEDGER_FINGERPRINT);
  assert.ok(CONTRACT.appliedExcluded.includes(filename));
  assert.ok(CONTRACT.appliedExcluded.includes(RA004_CONTROL_PROVIDER_IDENTITY_MIGRATION));
  assert.ok(!CONTRACT.pending.some((entry) => entry.filename === filename));
  assert.ok(CONTRACT.appliedExcluded.includes("20261008200000_consolidate_shared_executor_state_reads.sql"));
  assert.ok(!CONTRACT.pending.some((entry) => entry.filename === REVIEWED_STATE_MIGRATION));
  assert.deepEqual(CONTRACT.pending, STAGING_PENDING);
  assert.equal(currentRemoteLedger().length, CURRENT_STAGING_LEDGER_COUNT);
  assert.ok(currentRemoteLedger().some(({ version, name }) =>
    `${version}_${name}.sql` === PRODUCT_PACK_CORRECTION_MIGRATION));
  assert.ok(!currentRemoteLedger().some(({ version, name }) =>
    `${version}_${name}.sql` === PRODUCT_PACK_CORRECTION_REISSUE_MIGRATION));
  assert.ok(currentRemoteLedger().some(({ version, name }) =>
    `${version}_${name}.sql` === REVIEWED_V3_CANONICAL_EVIDENCE_MIGRATION));
  assert.ok(currentRemoteLedger().some(({ version, name }) =>
    `${version}_${name}.sql` === REVIEWED_V3_COMPOSITE_CREATE_SIZE_MIGRATION));
  assert.ok(currentRemoteLedger().some(({ version, name }) =>
    `${version}_${name}.sql` === REVIEWED_V3_POST_CREATE_OPTION_ROLE_MIGRATION));
  assert.ok(currentRemoteLedger().some(({ version, name }) =>
    `${version}_${name}.sql` === REVIEWED_V3_PARENT_POLICY_MIGRATION));
  assert.ok(currentRemoteLedger().some(({ version, name }) =>
    `${version}_${name}.sql` === REVIEWED_V3_PLURAL_FLAVOUR_MIGRATION));
  assert.ok(currentRemoteLedger().some(({ version, name }) =>
    `${version}_${name}.sql` === REVIEWED_V3_ROLE_AWARE_SIZE_MIGRATION));
  assert.ok(currentRemoteLedger().some(({ version, name }) =>
    `${version}_${name}.sql` === REVIEWED_V3_PARENT_FORMAT_MIGRATION));
  assert.ok(currentRemoteLedger().some(({ version, name }) =>
    `${version}_${name}.sql` === REVIEWED_V3_EXISTING_VARIANT_ALIAS_MIGRATION));
  assert.ok(currentRemoteLedger().some(({ version, name }) =>
    `${version}_${name}.sql` === REVIEWED_V3_EVIDENCE_PARITY_MIGRATION));
  assert.ok(currentRemoteLedger().some(({ version, name }) =>
    `${version}_${name}.sql` === REVIEWED_V3_CANONICAL_EVIDENCE_APPLY_PROJECTION_MIGRATION));
  assert.ok(currentRemoteLedger().some(({ version, name }) =>
    `${version}_${name}.sql` === REVIEWED_V3_1_CONSOLIDATION_MIGRATION));
  assert.equal(ledgerRowsFingerprint(currentRemoteLedger(), { targetEnvironment: "STAGING" }),
    CONTRACT.ledgerFingerprint);
});

test("consumed RA-004 activation and both forward migrations remain closed", () => {
  assert.equal(RA004_ACTIVATION.status, "ATTEMPT_CONSUMED_FAILED_CLOSED");
  assert.equal(RA004_ACTIVATION.execution.application_attempt_count, 1);
  assert.equal(RA004_ACTIVATION.execution.migrations_applied, 0);
  assert.throws(() => validateActivationManifest(CONTRACT, RA004_ACTIVATION), /status mismatch/);
  assert.throws(() => validateSelection(validInput({
    activationManifest: RA004_ACTIVATION,
    remoteLedger: currentRemoteLedger(),
  })), /status mismatch/);
  const normal = validateSelection(validInput());
  for (const filename of [RA004_FORWARD_CONTROL_STATE_MIGRATION, RA004_FORWARD_PREFLIGHT_MIGRATION]) {
    assert.ok(!normal.selected_files.includes(filename));
    assert.ok(normal.excluded_files.includes(filename));
    assert.ok(!normal.pending_files.includes(filename));
  }
  assert.throws(() => parseArgs([
    "--environment=PRODUCTION",
    `--project-ref=${CONTRACTS.PRODUCTION.projectRef}`,
    `--activation-manifest=${RA004_ACTIVATION_FILE}`,
  ]), /staging-only/);
});

test("failed forward RA-004 activation is terminal and all three migrations remain closed", () => {
  assert.equal(RA004_FORWARD_ACTIVATION.status, "ATTEMPT_CONSUMED_FAILED_TERMINAL");
  assert.equal(RA004_FORWARD_ACTIVATION.execution.runtime_activation_id, "ra004-staging-1790509412479");
  assert.equal(RA004_FORWARD_ACTIVATION.execution.application_attempt_count, 1);
  assert.equal(RA004_FORWARD_ACTIVATION.execution.migrations_applied, 0);
  assert.equal(RA004_FORWARD_ACTIVATION.execution.closed, true);
  assert.equal(RA004_FORWARD_ACTIVATION.execution.replayable, false);
  assert.throws(() => validateSelection(validInput({
    activationManifest: RA004_FORWARD_ACTIVATION,
    remoteLedger: currentRemoteLedger(),
  })), /status mismatch/);
  const normal = validateSelection(validInput());
  for (const filename of [RA004_COMPATIBILITY_MIGRATION, RA004_FORWARD_CONTROL_STATE_MIGRATION, RA004_FORWARD_PREFLIGHT_MIGRATION]) {
    assert.ok(normal.excluded_files.includes(filename));
    assert.equal(normal.selected_files.includes(filename), filename === RA004_COMPATIBILITY_MIGRATION);
    assert.ok(!normal.pending_files.includes(filename));
  }
});

test("corrected preflight migration supersedes the defective reissue and remains closed", () => {
  const corrected = RA004_FORWARD_MIGRATION_MANIFEST.forward_migrations.find(
    ({ filename }) => filename === RA004_CORRECTED_PREFLIGHT_MIGRATION,
  );
  const defective = RA004_FORWARD_MIGRATION_MANIFEST.forward_migrations.find(
    ({ filename }) => filename === RA004_FORWARD_PREFLIGHT_MIGRATION,
  );
  assert.deepEqual(corrected, {
    filename: RA004_CORRECTED_PREFLIGHT_MIGRATION,
    sha256: "25f70527d18113a2282ebcdb1626b8052f7774f3f7f6ee1dbe69e1cd17864b93",
    status: "CURRENT",
  });
  assert.equal(defective.status, "SUPERSEDED");
  for (const contract of [CONTRACTS.STAGING, CONTRACTS.PRODUCTION]) {
    assert.equal(contract.excluded[RA004_CORRECTED_PREFLIGHT_MIGRATION], corrected.sha256);
    assert.equal(contract.excluded[RA004_FORWARD_PREFLIGHT_MIGRATION], defective.sha256);
    assert.ok(!contract.pending.some(({ filename }) => filename === RA004_CORRECTED_PREFLIGHT_MIGRATION));
  }
  const normal = validateSelection(validInput());
  for (const filename of [RA004_FORWARD_PREFLIGHT_MIGRATION, RA004_CORRECTED_PREFLIGHT_MIGRATION]) {
    assert.ok(normal.excluded_files.includes(filename));
    assert.ok(!normal.selected_files.includes(filename));
    assert.ok(!normal.pending_files.includes(filename));
  }
});

test("consolidated ownership migration is applied-closed in staging and excluded from production", () => {
  const sha = "a240a263d7e88084171a73317db9e19f0e2c69c9b71ca84dbe788b624a22c9c4";
  for (const contract of [CONTRACTS.STAGING, CONTRACTS.PRODUCTION]) {
    assert.equal(contract.excluded[RA004_CONSOLIDATED_OWNERSHIP_MIGRATION], sha);
    assert.ok(!contract.pending.some(({ filename }) => filename === RA004_CONSOLIDATED_OWNERSHIP_MIGRATION));
  }
  const selection = validateSelection(validInput());
  assert.ok(selection.selected_files.includes(RA004_CONSOLIDATED_OWNERSHIP_MIGRATION));
  assert.ok(!selection.pending_files.includes(RA004_CONSOLIDATED_OWNERSHIP_MIGRATION));
});

test("RA-004 provider identity correction remains closed in staging and production", () => {
  const sha = "4454cebd1e462a20d4a612d253025c013b5c8276a4d51aa4e43016a7f248fc91";
  for (const contract of [CONTRACTS.STAGING, CONTRACTS.PRODUCTION]) {
    assert.equal(contract.excluded[RA004_CONTROL_PROVIDER_IDENTITY_MIGRATION], sha);
    assert.ok(!contract.pending.some(({ filename }) => filename === RA004_CONTROL_PROVIDER_IDENTITY_MIGRATION));
  }
  const selection = validateSelection(validInput());
  assert.ok(selection.excluded_files.includes(RA004_CONTROL_PROVIDER_IDENTITY_MIGRATION));
  assert.ok(selection.selected_files.includes(RA004_CONTROL_PROVIDER_IDENTITY_MIGRATION));
  assert.ok(!selection.pending_files.includes(RA004_CONTROL_PROVIDER_IDENTITY_MIGRATION));
});

test("consumed provider identity activation is terminal while its prepared form selected one migration from ledger 98", () => {
  assert.equal(RA004_PROVIDER_IDENTITY_ACTIVATION.status, "ATTEMPT_CONSUMED_FAILED_TERMINAL");
  assert.equal(RA004_PROVIDER_IDENTITY_ACTIVATION.execution.runtime_activation_id,
    "ra004-staging-1790659905439");
  assert.equal(RA004_PROVIDER_IDENTITY_ACTIVATION.execution.migration_attempt_count, 1);
  assert.equal(RA004_PROVIDER_IDENTITY_ACTIVATION.execution.preflight_attempt_count, 1);
  assert.equal(RA004_PROVIDER_IDENTITY_ACTIVATION.execution.canary_attempt_count, 1);
  assert.equal(RA004_PROVIDER_IDENTITY_ACTIVATION.execution.migrations_applied, 1);
  assert.equal(RA004_PROVIDER_IDENTITY_ACTIVATION.execution.closed, true);
  assert.equal(RA004_PROVIDER_IDENTITY_ACTIVATION.execution.retry_authorized, false);
  assert.equal(RA004_PROVIDER_IDENTITY_ACTIVATION.execution.replayable, false);
  assert.throws(() => validateSelection(validInput({
    activationManifest: RA004_PROVIDER_IDENTITY_ACTIVATION,
  })), /status mismatch/);
  const preLedger = withoutCurrentSeo15Migrations(currentRemoteLedger()).filter(
    ({ version, name }) => ![
      RA004_CONTROL_PROVIDER_IDENTITY_MIGRATION,
      SHARED_EXECUTOR_STATE_READ_MIGRATION,
    ].includes(`${version}_${name}.sql`),
  );
  const result = validateSelection(validInput({
    remoteLedger: preLedger,
    activationManifest: preparedProviderIdentityActivation(),
  }));
  assert.equal(result.activation_schema, "ra-004-provider-identity-activation-v1");
  assert.equal(result.activation_id, "ra004-provider-identity-2026-09-28-v1");
  assert.deepEqual(result.pending_files, [RA004_CONTROL_PROVIDER_IDENTITY_MIGRATION]);
  assert.deepEqual(result.pending_sha256s, {
    [RA004_CONTROL_PROVIDER_IDENTITY_MIGRATION]:
      "4454cebd1e462a20d4a612d253025c013b5c8276a4d51aa4e43016a7f248fc91",
  });
  assert.equal(result.ledger_count, 98);
  assert.equal(result.ledger_fingerprint,
    "b4e72276ba2570d2da9957c53b6c209a3799087570302af92b295467a1d4e307");
  assert.ok(!result.pending_files.some((filename) => filename !== RA004_CONTROL_PROVIDER_IDENTITY_MIGRATION));
  assert.ok(!result.selected_files.includes("20260928100000_diagnose_ra004_preflight_acl_rls.sql")
    || !result.pending_files.includes("20260928100000_diagnose_ra004_preflight_acl_rls.sql"));
  const postLedger = [...preLedger, {
    version: "20260928101000",
    name: "align_ra004_control_export_provider_identity",
  }];
  assert.equal(postLedger.length, 99);
  assert.equal(ledgerRowsFingerprint(postLedger, { targetEnvironment: "STAGING" }),
    "a6e7693f964925554e807602752e4630d14f537a1d9de4fe82f8433d30c307cc");
  const allowedWorkdirRoot = temporaryRoot();
  const workdir = path.join(allowedWorkdirRoot, "provider-identity-workdir");
  materializeSelectedWorkdir({ selection: result, workdir, allowedWorkdirRoot });
  assert.deepEqual(fs.readdirSync(path.join(workdir, "supabase", "migrations")),
    result.selected_files);
});

test("provider identity activation fails closed on ledger, SHA, retry, production and replay drift", () => {
  const check = (mutate, expected) => {
    const manifest = preparedProviderIdentityActivation();
    mutate(manifest);
    const preLedger = withoutCurrentSeo15Migrations(currentRemoteLedger()).filter(
      ({ version, name }) => ![
        RA004_CONTROL_PROVIDER_IDENTITY_MIGRATION,
        SHARED_EXECUTOR_STATE_READ_MIGRATION,
      ].includes(`${version}_${name}.sql`),
    );
    assert.throws(() => validateSelection(validInput({ remoteLedger: preLedger, activationManifest: manifest })), expected);
  };
  check((value) => { value.pre_activation_ledger.count = 97; }, /pre-ledger mismatch/);
  check((value) => { value.migrations[0].sha256 = "0".repeat(64); }, /SHA-256 mismatch/);
  check((value) => { value.apply.include_all = true; }, /without retry or include-all/);
  check((value) => { value.apply.maximum_attempts = 2; }, /one-shot without retry/);
  check((value) => { value.production.authorized = true; }, /must not authorize production/);
  check((value) => { value.execution.started = true; }, /execution state mismatch|activation/);
  assert.throws(() => parseArgs([
    "--environment=PRODUCTION",
    `--project-ref=${CONTRACTS.PRODUCTION.projectRef}`,
    `--activation-manifest=${RA004_PROVIDER_IDENTITY_ACTIVATION_FILE}`,
  ]), /staging-only/);
});

test("historical corrected RA-004 activation cannot select the revised closed compatibility migration", () => {
  const prepared = preparedCorrectedActivation();
  assert.throws(() => validateActivationManifest(CONTRACT, prepared), /SHA-256 mismatch/);
  assert.throws(() => validateSelection(validInput({
    activationManifest: prepared,
    remoteLedger: currentRemoteLedger(),
  })), /SHA-256 mismatch/);
  const normal = validateSelection(validInput());
  assert.ok(normal.excluded_files.includes(RA004_COMPATIBILITY_MIGRATION));
  assert.ok(normal.selected_files.includes(RA004_COMPATIBILITY_MIGRATION));
  assert.ok(!normal.pending_files.includes(RA004_COMPATIBILITY_MIGRATION));
});

test("corrected RA-004 activation fails closed on mutation, replay and production", () => {
  const check = (mutate, pattern) => {
    const manifest = preparedCorrectedActivation();
    mutate(manifest);
    assert.throws(() => validateActivationManifest(CONTRACT, manifest), pattern);
  };
  check((value) => { value.apply.include_all = true; }, /fingerprint mismatch/);
  check((value) => { value.migrations[2].filename = RA004_FORWARD_PREFLIGHT_MIGRATION; }, /fingerprint mismatch/);
  check((value) => { value.migrations[0].sha256 = "0".repeat(64); }, /fingerprint mismatch/);
  check((value) => { value.old_migrations.selected = true; }, /fingerprint mismatch/);
  check((value) => { value.dependency_contract.count = 29; }, /fingerprint mismatch/);
  check((value) => { value.status = "ATTEMPT_CONSUMED_FAILED_TERMINAL"; }, /status mismatch/);
  assert.throws(() => parseArgs([
    "--environment=PRODUCTION",
    `--project-ref=${CONTRACTS.PRODUCTION.projectRef}`,
    `--activation-manifest=${RA004_CORRECTED_ACTIVATION_FILE}`,
  ]), /staging-only/);
});

test("consumed corrected RA-004 activation is terminal and cannot be replayed", () => {
  assert.equal(RA004_CORRECTED_ACTIVATION.status, "ATTEMPT_CONSUMED_FAILED_TERMINAL");
  assert.equal(RA004_CORRECTED_ACTIVATION.execution.runtime_activation_id,
    "ra004-staging-1790518622885");
  assert.equal(RA004_CORRECTED_ACTIVATION.execution.application_attempt_count, 1);
  assert.equal(RA004_CORRECTED_ACTIVATION.execution.migrations_applied, 0);
  assert.equal(RA004_CORRECTED_ACTIVATION.execution.closed, true);
  assert.equal(RA004_CORRECTED_ACTIVATION.execution.replayable, false);
  assert.equal(RA004_CORRECTED_ACTIVATION.execution.cleanup, "COMPLETE");
  assert.throws(() => validateActivationManifest(CONTRACT, RA004_CORRECTED_ACTIVATION),
    /status mismatch/);
  assert.throws(() => validateSelection(validInput({
    activationManifest: RA004_CORRECTED_ACTIVATION,
    remoteLedger: currentRemoteLedger(),
  })), /status mismatch/);
  const normal = validateSelection(validInput());
  for (const filename of [
    RA004_COMPATIBILITY_MIGRATION,
    RA004_FORWARD_CONTROL_STATE_MIGRATION,
    RA004_CORRECTED_PREFLIGHT_MIGRATION,
    RA004_FORWARD_PREFLIGHT_MIGRATION,
  ]) {
    assert.ok(normal.excluded_files.includes(filename));
    assert.equal(normal.selected_files.includes(filename), filename === RA004_COMPATIBILITY_MIGRATION);
    assert.equal(normal.selected_files.includes(filename), filename === RA004_COMPATIBILITY_MIGRATION);
    assert.ok(!normal.pending_files.includes(filename));
  }
});

test("final RA-004 activation selects exactly the three owner-authorized staging migrations", () => {
  const result = validateSelection(validInput({
    activationManifest: preparedFinalActivation(),
    remoteLedger: preCompatibilityRemoteLedger(),
  }));
  assert.equal(result.activation_schema, "ra-004-final-staging-migration-activation-v1");
  assert.equal(result.activation_id, "ra004-final-staging-interfaces-2026-09-27-v1");
  assert.deepEqual(result.pending_files, [
    RA004_COMPATIBILITY_MIGRATION,
    RA004_FORWARD_CONTROL_STATE_MIGRATION,
    RA004_CORRECTED_PREFLIGHT_MIGRATION,
  ]);
  assert.ok(!result.pending_files.includes(RA004_FORWARD_PREFLIGHT_MIGRATION));
});

test("historical prepared consolidated RA-004 activation selected exactly one migration from ledger 96", () => {
  const result = validateSelection(validInput({
    activationManifest: preparedConsolidatedActivation(),
    remoteLedger: withoutCurrentSeo15Migrations(currentRemoteLedger()).filter(
      ({ version, name }) => ![
        RA004_CONSOLIDATED_OWNERSHIP_MIGRATION,
        RA004_ACL_RLS_CORRECTION_MIGRATION,
        RA004_CONTROL_PROVIDER_IDENTITY_MIGRATION,
        SHARED_EXECUTOR_STATE_READ_MIGRATION,
      ].includes(`${version}_${name}.sql`),
    ),
  }));
  assert.equal(result.activation_schema, "ra-004-consolidated-ownership-activation-v1");
  assert.equal(result.activation_id, "ra004-consolidated-staging-interface-2026-09-28-v1");
  assert.equal(result.ledger_count, 96);
  assert.equal(result.ledger_fingerprint,
    "66d8b25242c69b7cc461e2f6deaec4882155b9eee8d0b485742a667812588b17");
  assert.deepEqual(result.pending_files, [RA004_CONSOLIDATED_OWNERSHIP_MIGRATION]);
  assert.equal(result.pending_sha256,
    "a240a263d7e88084171a73317db9e19f0e2c69c9b71ca84dbe788b624a22c9c4");
  assert.ok(result.selected_files.includes(RA004_COMPATIBILITY_MIGRATION));
  assert.ok(!result.pending_files.includes(RA004_COMPATIBILITY_MIGRATION));
  assert.ok(!result.pending_files.includes(RA004_FORWARD_CONTROL_STATE_MIGRATION));
  assert.ok(!result.pending_files.includes(RA004_CORRECTED_PREFLIGHT_MIGRATION));
});

test("consolidated RA-004 activation fails closed on mutation, retry and production", () => {
  const check = (mutate, pattern = /fingerprint mismatch/) => {
    const manifest = preparedConsolidatedActivation();
    mutate(manifest);
    assert.throws(() => validateActivationManifest(CONTRACT, manifest), pattern);
  };
  check((value) => { value.apply.include_all = true; });
  check((value) => { value.apply.maximum_attempts = 2; }, /one-shot without retry/);
  check((value) => { value.migrations[0].sha256 = "0".repeat(64); });
  check((value) => { value.migrations[0].filename = RA004_CORRECTED_PREFLIGHT_MIGRATION; });
  check((value) => { value.compatibility_migration.selected = true; });
  check((value) => { value.old_migrations.selected = true; });
  check((value) => { value.production.authorized = true; }, /must not authorize production/);
  check((value) => { value.status = "ATTEMPT_CONSUMED"; }, /status mismatch/);
  assert.throws(() => validateSelection(validInput({
    activationManifest: preparedConsolidatedActivation(),
    remoteLedger: preCompatibilityRemoteLedger(),
  })), /ledger count mismatch/);
  assert.throws(() => parseArgs([
    "--environment=PRODUCTION",
    `--project-ref=${CONTRACTS.PRODUCTION.projectRef}`,
    `--activation-manifest=${RA004_CONSOLIDATED_ACTIVATION_FILE}`,
  ]), /staging-only/);
});

test("consumed consolidated RA-004 activation is terminal after platform-limited preflight failure", () => {
  assert.equal(RA004_CONSOLIDATED_ACTIVATION.status,
    "ATTEMPT_CONSUMED_FAILED_TERMINAL_PLATFORM_LIMITATION");
  assert.equal(RA004_CONSOLIDATED_ACTIVATION.execution.runtime_activation_id,
    "ra004-staging-1790580130471");
  assert.equal(RA004_CONSOLIDATED_ACTIVATION.execution.application_attempt_count, 1);
  assert.equal(RA004_CONSOLIDATED_ACTIVATION.execution.migrations_applied, 1);
  assert.equal(RA004_CONSOLIDATED_ACTIVATION.execution.preflight_attempt_count, 1);
  assert.equal(RA004_CONSOLIDATED_ACTIVATION.execution.canary_attempt_count, 0);
  assert.equal(RA004_CONSOLIDATED_ACTIVATION.execution.closed, true);
  assert.equal(RA004_CONSOLIDATED_ACTIVATION.execution.replayable, false);
  assert.equal(RA004_CONSOLIDATED_ACTIVATION.execution.cleanup, "COMPLETE");
  assert.equal(RA004_CONSOLIDATED_ACTIVATION.execution.platform_review_required, true);
  assert.throws(() => validateActivationManifest(CONTRACT, RA004_CONSOLIDATED_ACTIVATION),
    /status mismatch/);
  assert.throws(() => validateSelection(validInput({
    activationManifest: RA004_CONSOLIDATED_ACTIVATION,
  })), /status mismatch/);
  const ordinary = validateSelection(validInput());
  assert.ok(ordinary.selected_files.includes(RA004_CONSOLIDATED_OWNERSHIP_MIGRATION));
  assert.ok(!ordinary.pending_files.includes(RA004_CONSOLIDATED_OWNERSHIP_MIGRATION));
});

test("final RA-004 activation fails closed on mutation, retry, replay and production", () => {
  const check = (mutate, pattern = /fingerprint mismatch/) => {
    const manifest = preparedFinalActivation();
    mutate(manifest);
    assert.throws(() => validateActivationManifest(CONTRACT, manifest), pattern);
  };
  check((value) => { value.apply.include_all = true; });
  check((value) => { value.apply.maximum_attempts = 2; }, /one-shot without retry/);
  check((value) => { value.migrations[0].sha256 = "0".repeat(64); });
  check((value) => { value.migrations[2].filename = RA004_FORWARD_PREFLIGHT_MIGRATION; });
  check((value) => { value.old_migrations.selected = true; });
  check((value) => { value.production.authorized = true; }, /must not authorize production/);
  check((value) => { value.status = "ATTEMPT_CONSUMED_FAILED_TERMINAL"; }, /status mismatch/);
  assert.throws(() => parseArgs([
    "--environment=PRODUCTION",
    `--project-ref=${CONTRACTS.PRODUCTION.projectRef}`,
    `--activation-manifest=${RA004_FINAL_ACTIVATION_FILE}`,
  ]), /staging-only/);
});

test("consumed final RA-004 activation is terminal, closed and requires architecture review", () => {
  assert.equal(RA004_FINAL_ACTIVATION.status,
    "ATTEMPT_CONSUMED_FAILED_TERMINAL_ARCHITECTURE_REVIEW_REQUIRED");
  assert.equal(RA004_FINAL_ACTIVATION.execution.runtime_activation_id,
    "ra004-staging-1790526213056");
  assert.equal(RA004_FINAL_ACTIVATION.execution.application_attempt_count, 1);
  assert.equal(RA004_FINAL_ACTIVATION.execution.migrations_applied, 1);
  assert.equal(RA004_FINAL_ACTIVATION.execution.preflight_attempt_count, 0);
  assert.equal(RA004_FINAL_ACTIVATION.execution.canary_attempt_count, 0);
  assert.equal(RA004_FINAL_ACTIVATION.execution.closed, true);
  assert.equal(RA004_FINAL_ACTIVATION.execution.replayable, false);
  assert.equal(RA004_FINAL_ACTIVATION.execution.cleanup, "COMPLETE");
  assert.equal(RA004_FINAL_ACTIVATION.execution.architecture_review_required, true);
  assert.throws(() => validateActivationManifest(CONTRACT, RA004_FINAL_ACTIVATION),
    /status mismatch/);
  assert.throws(() => validateSelection(validInput({
    activationManifest: RA004_FINAL_ACTIVATION,
    remoteLedger: currentRemoteLedger(),
  })), /status mismatch/);
  const normal = validateSelection(validInput());
  for (const filename of [
    RA004_COMPATIBILITY_MIGRATION,
    RA004_FORWARD_CONTROL_STATE_MIGRATION,
    RA004_CORRECTED_PREFLIGHT_MIGRATION,
    RA004_FORWARD_PREFLIGHT_MIGRATION,
  ]) {
    assert.ok(normal.excluded_files.includes(filename));
    assert.ok(!normal.pending_files.includes(filename));
  }
});

test("forward RA-004 activation rejects retry, include-all, old migration and production drift", () => {
  const check = (mutate) => {
    const manifest = JSON.parse(JSON.stringify(RA004_FORWARD_ACTIVATION));
    mutate(manifest);
    assert.throws(() => validateSelection(validInput({
      activationManifest: manifest,
      remoteLedger: currentRemoteLedger(),
    })));
  };
  check((value) => { value.apply.manual_retry = true; });
  check((value) => { value.apply.include_all = true; });
  check((value) => { value.old_migrations.selected = true; });
  check((value) => { value.migrations[0].filename = RA004_CONTROL_STATE_MIGRATION; });
  check((value) => { value.production.authorized = true; });
  assert.throws(() => parseArgs([
    "--environment=PRODUCTION",
    `--project-ref=${CONTRACTS.PRODUCTION.projectRef}`,
    `--activation-manifest=${RA004_FORWARD_ACTIVATION_FILE}`,
  ]), /staging-only/);
});

test("RA-004 fixture activation selects exactly one staging migration from the pre-activation ledger", () => {
  const manifest = preparedFixtureActivation();
  assert.deepEqual(validateActivationManifest(CONTRACT, manifest), [
    RA004_FIXTURE_MIGRATION,
  ]);
  const result = validateSelection(validInput({
    activationManifest: manifest,
    remoteLedger: preFixtureRemoteLedger(),
  }));
  assert.equal(result.activation_schema, "ra-004-staging-retailer-fixture-activation-v1");
  assert.equal(result.activation_id, "ra004-staging-10reps-retailer-2026-09-26-v1");
  assert.deepEqual(result.pending_files, [RA004_FIXTURE_MIGRATION]);
  assert.equal(result.pending_file, RA004_FIXTURE_MIGRATION);
  assert.equal(result.pending_sha256, "2948af2c348ebf7cca56b2f46966a393ad022bd4cbfef0876ac9bc899a92ba0e");
  assert.equal(result.ledger_count, 94);
  assert.equal(result.selected_files.length, 95);
  assert.ok(!result.selected_files.includes(RA004_CONTROL_STATE_MIGRATION));
  assert.ok(!result.selected_files.includes(RA004_PREFLIGHT_MIGRATION));
});

test("RA-004 fixture activation rejects ledger, retry, canary, production and migration drift", () => {
  const clone = preparedFixtureActivation;
  const check = (manifest) => validateSelection(validInput({
    activationManifest: manifest,
    remoteLedger: preFixtureRemoteLedger(),
  }));
  for (const mutate of [
    (value) => { value.pre_activation_ledger.count = 95; },
    (value) => { value.post_activation_ledger.fingerprint = "0".repeat(64); },
    (value) => { value.apply.manual_retry = true; },
    (value) => { value.canary.retry_authorized = true; },
    (value) => { value.production.authorized = true; },
    (value) => { value.migrations[0].filename = RA004_PREFLIGHT_MIGRATION; },
  ]) {
    const changed = clone();
    mutate(changed);
    assert.throws(() => check(changed));
  }
  assert.throws(() => validateSelection(validInput({
    activationManifest: preparedFixtureActivation(),
  })), /ledger count/);
});

test("completed RA-004 fixture activation cannot select or materialize a migration", () => {
  assert.equal(RA004_FIXTURE_ACTIVATION.status, "STAGING_VERIFIED_COMPLETE");
  assert.equal(RA004_FIXTURE_ACTIVATION.execution.started, true);
  assert.equal(RA004_FIXTURE_ACTIVATION.execution.application_attempt_count, 1);
  assert.throws(() => validateSelection(validInput({
    activationManifest: RA004_FIXTURE_ACTIVATION,
    remoteLedger: preFixtureRemoteLedger(),
  })), /status mismatch/);
});

test("shared production binding includes hard-price and refresh-binding migrations while staging keeps both pending", () => {
  const contract = CONTRACTS.PRODUCTION;
  const laterHbMigrations = new Set(require("../docs/retailer-automation/evidence/HB-SHARED-AUTOMATION-PRODUCTION-268-CLOSEOUT-2026-11-17.json").consumed_pending.ordered_identifiers);
  const remoteLedger = migrationBinding("PRODUCTION").versions.map((identifier) => {
    const split = identifier.indexOf("_");
    return { version: identifier.slice(0, split), name: identifier.slice(split + 1) };
  });
  const result = validateSelection({
    environment: "PRODUCTION",
    projectRef: contract.projectRef,
    databaseTarget: {
      target_environment: "PRODUCTION",
      project_ref: contract.projectRef,
      database_identity: contract.databaseIdentity,
    },
    remoteLedger,
    sourceDir: SOURCE,
  });
  assert.equal(result.pending_file, result.pending_files.length===1 ? result.pending_files[0] : null);
  assert.equal(result.pending_sha256, result.pending_files.length===1 ? result.pending_sha256s[result.pending_files[0]] : null);
  assert.deepEqual(result.pending_files, PRODUCTION_PENDING.map(({ filename }) => filename));
  assert.deepEqual(result.pending_sha256s, Object.fromEntries(PRODUCTION_PENDING.map(({filename, sha256}) => [filename, sha256])));
  assert.ok(result.selected_files.includes(HARD_PRICE_ANOMALY_MIGRATION));
  assert.ok(result.selected_files.includes(PENDING_REFRESH_BINDING_MIGRATION));
  assert.ok(!migrationBinding("STAGING").versions.includes(HARD_PRICE_ANOMALY_MIGRATION.slice(0, -4)));
  assert.ok(!migrationBinding("STAGING").versions.includes(PENDING_REFRESH_BINDING_MIGRATION.slice(0, -4)));
  assert.ok(result.selected_files.includes(PRODUCT_PACK_CORRECTION_REISSUE_MIGRATION));
  assert.ok(result.excluded_files.includes(PRODUCT_PACK_CORRECTION_MIGRATION));
  assert.ok(!result.selected_files.includes(PRODUCT_PACK_CORRECTION_MIGRATION));
  assert.ok(result.selected_files.includes(SEO15_INVENTORY_OPTIMIZATION_MIGRATION));
  assert.ok(result.selected_files.includes("20261008200000_consolidate_shared_executor_state_reads.sql"));
  assert.ok(result.selected_files.includes(REVIEWED_V3_POST_CREATE_OPTION_ROLE_MIGRATION));
  assert.ok(result.selected_files.includes(REVIEWED_V3_PLURAL_FLAVOUR_MIGRATION));
  assert.ok(result.selected_files.includes(REVIEWED_V3_ROLE_AWARE_SIZE_MIGRATION));
  assert.ok(result.selected_files.includes(REVIEWED_V3_PARENT_FORMAT_MIGRATION));
  assert.ok(result.selected_files.includes(REVIEWED_V3_EXISTING_VARIANT_ALIAS_MIGRATION));
  assert.ok(result.selected_files.includes(REVIEWED_V3_EVIDENCE_PARITY_MIGRATION));
  assert.ok(result.selected_files.includes(REVIEWED_V3_COMPOSITE_CREATE_SIZE_MIGRATION));
  assert.ok(result.selected_files.includes(REVIEWED_V3_CANONICAL_EVIDENCE_MIGRATION));
  assert.ok(result.selected_files.includes(REVIEWED_V3_CANONICAL_EVIDENCE_APPLY_PROJECTION_MIGRATION));
  assert.ok(result.selected_files.includes(REVIEWED_V3_1_CONSOLIDATION_MIGRATION));
  assert.deepEqual(CONTRACTS.PRODUCTION.pending, PRODUCTION_PENDING);
  assert.equal(CONTRACTS.PRODUCTION.ledgerCount, CURRENT_PRODUCTION_LEDGER_COUNT);
  assert.equal(CONTRACTS.PRODUCTION.ledgerFingerprint,
    CURRENT_PRODUCTION_LEDGER_FINGERPRINT);
  const productionPrerequisiteIdentifiers = [
    ...migrationBinding("PRODUCTION").versions.filter(identifier =>
      identifier !== STAGING_DIMENSIONS.filename.slice(0, -4) &&
      identifier !== EXPIRED_SUFFIX_CLOSE_MIGRATION &&
      identifier !== SIX_PACK_OBSERVATIONS_MIGRATION &&
      identifier !== WHEY_OKAY_SEASONAL_MIGRATION &&
      identifier !== GLADIATOR_SEASONAL_MIGRATION &&
      identifier !== PPLABS_OBSERVATIONS_MIGRATION &&
      identifier !== SEASONAL_RECEIPT_MIGRATION &&
      identifier !== SEASONAL_PRICE_MIGRATION &&
      identifier !== HB_CONFIRMED_PRICE_MIGRATION &&
      identifier !== HB_OBSERVATIONS_MIGRATION &&
      identifier !== PUBLISHER_EVIDENCE_REFRESH_MIGRATION &&
      identifier !== PPLABS_CONFIRMED_PRICE_MIGRATION &&
      identifier !== PPLABS_DISABLED_REGISTRATION &&
      identifier !== REVIEWED_V4_PHYSICAL_COUNT_MIGRATION &&
      identifier !== "20261210055351_narrow_automation_review_queue_page" &&
      identifier !== "20261208090000_allow_holland_barrett_partial_source_refresh" &&
      identifier !== "20261205120000_add_common_confirmed_price_policy" &&
      identifier !== "20261204180000_expire_unstarted_review_execution_at_publication" &&
      !SHARED_RELEASE_PENDING.some(({ filename }) => identifier === filename.slice(0, -4)) &&
      identifier !== CATALOG_HEALTH_COUNTS_PENDING.filename.slice(0, -4) &&
      !laterHbMigrations.has(identifier) && identifier !== QUEUE_READER_PENDING.filename.slice(0, -4) && identifier !== NEW_PRODUCT_IDENTITY_MIGRATION.slice(0, -4) &&
      identifier !== REVIEWED_GTIN_MIGRATION.slice(0, -4) &&
      identifier !== REVIEWED_V3_CANONICAL_EVIDENCE_APPLY_PROJECTION_MIGRATION.slice(0, -4)
      && identifier !== REVIEWED_V3_1_CONSOLIDATION_MIGRATION.slice(0, -4)
      && identifier !== GLADIATOR_REGISTRATION_MIGRATION.slice(0, -4)
      && identifier !== GLADIATOR_PARENT_APPROVAL_MIGRATION.slice(0, -4)
      && identifier !== PLANNED_CONTROL_CLOSE_PENDING.filename.slice(0, -4)
      && identifier !== OWNER_WITHDRAWAL_MIGRATION.slice(0, -4)
      && identifier !== REVIEWED_URL_MIGRATION.slice(0, -4)),
  ];
  const productionPrerequisiteRows = productionPrerequisiteIdentifiers.map(identifier => {
    const split = identifier.indexOf("_");
    return { version: identifier.slice(0, split), name: identifier.slice(split + 1) };
  });
  assert.equal(productionPrerequisiteRows.length, 256);
  assert.equal(
    ledgerRowsFingerprint(productionPrerequisiteRows, { targetEnvironment: "PRODUCTION" }),
    "3b833f177f113e8e7e8554806d26a563ac520129beb0567c1210dc00938d1912",
  );
  const productionPostIdentifiers = migrationBinding("PRODUCTION").versions.filter(identifier =>
    identifier !== STAGING_DIMENSIONS.filename.slice(0, -4) &&
    identifier !== EXPIRED_SUFFIX_CLOSE_MIGRATION &&
    identifier !== SIX_PACK_OBSERVATIONS_MIGRATION &&
    identifier !== WHEY_OKAY_SEASONAL_MIGRATION &&
    identifier !== GLADIATOR_SEASONAL_MIGRATION &&
    identifier !== PPLABS_OBSERVATIONS_MIGRATION &&
    identifier !== SEASONAL_RECEIPT_MIGRATION &&
    identifier !== SEASONAL_PRICE_MIGRATION &&
    identifier !== HB_CONFIRMED_PRICE_MIGRATION &&
    identifier !== HB_OBSERVATIONS_MIGRATION &&
    identifier !== PUBLISHER_EVIDENCE_REFRESH_MIGRATION &&
    identifier !== PPLABS_CONFIRMED_PRICE_MIGRATION &&
    identifier !== PPLABS_DISABLED_REGISTRATION &&
    identifier !== REVIEWED_V4_PHYSICAL_COUNT_MIGRATION &&
    identifier !== "20261210055351_narrow_automation_review_queue_page" &&
      identifier !== "20261208090000_allow_holland_barrett_partial_source_refresh" &&
      identifier !== "20261205120000_add_common_confirmed_price_policy" &&
    identifier !== "20261204180000_expire_unstarted_review_execution_at_publication" &&
    !SHARED_RELEASE_PENDING.some(({ filename }) => identifier === filename.slice(0, -4)) &&
    identifier !== CATALOG_HEALTH_COUNTS_PENDING.filename.slice(0, -4) &&
    !laterHbMigrations.has(identifier) && identifier !== QUEUE_READER_PENDING.filename.slice(0, -4) && identifier !== NEW_PRODUCT_IDENTITY_MIGRATION.slice(0, -4)
    && identifier !== REVIEWED_GTIN_MIGRATION.slice(0, -4)
    && identifier !== REVIEWED_V3_1_CONSOLIDATION_MIGRATION.slice(0, -4)
    && identifier !== GLADIATOR_REGISTRATION_MIGRATION.slice(0, -4)
    && identifier !== GLADIATOR_PARENT_APPROVAL_MIGRATION.slice(0, -4)
    && identifier !== PLANNED_CONTROL_CLOSE_PENDING.filename.slice(0, -4)
      && identifier !== OWNER_WITHDRAWAL_MIGRATION.slice(0, -4)
      && identifier !== REVIEWED_URL_MIGRATION.slice(0, -4));
  const productionPostRows = productionPostIdentifiers.map(identifier => {
    const split = identifier.indexOf("_");
    return { version: identifier.slice(0, split), name: identifier.slice(split + 1) };
  });
  assert.equal(productionPostRows.length, 257);
  assert.equal(
    ledgerRowsFingerprint(productionPostRows, { targetEnvironment: "PRODUCTION" }),
    "f609e96ee87898499fceb631aead4cb2bebac7c9c65c114c811cdb688c357ebb",
  );
  const stagingPostRows = currentRemoteLedger();
  assert.equal(stagingPostRows.length, CURRENT_STAGING_LEDGER_COUNT);
  assert.equal(
    ledgerRowsFingerprint(stagingPostRows, { targetEnvironment: "STAGING" }),
    CURRENT_STAGING_LEDGER_FINGERPRINT,
  );
  const productionCurrentRows = migrationBinding("PRODUCTION").versions.map((identifier) => {
    const split = identifier.indexOf("_");
    return { version: identifier.slice(0, split), name: identifier.slice(split + 1) };
  });
  assert.equal(productionCurrentRows.length, CURRENT_PRODUCTION_LEDGER_COUNT);
  assert.equal(
    ledgerRowsFingerprint(productionCurrentRows, { targetEnvironment: "PRODUCTION" }),
    CURRENT_PRODUCTION_LEDGER_FINGERPRINT,
  );
});

test("Gladiator registration and parent approval migration are applied exactly once", () => {
  assert.equal(sha256File(path.join(SOURCE, GLADIATOR_REGISTRATION_MIGRATION)), GLADIATOR_REGISTRATION_SHA256);
  assert.deepEqual(CONTRACTS.STAGING.pending, STAGING_PENDING);
  assert.deepEqual(CONTRACTS.PRODUCTION.pending, PRODUCTION_PENDING);
  assert.equal(migrationBinding("STAGING").versions.length, CURRENT_STAGING_LEDGER_COUNT);
  assert.equal(migrationBinding("PRODUCTION").versions.length, CURRENT_PRODUCTION_LEDGER_COUNT);
  assert.equal(migrationBinding("STAGING").fingerprint, CURRENT_STAGING_LEDGER_FINGERPRINT);
  assert.equal(migrationBinding("PRODUCTION").fingerprint, CURRENT_PRODUCTION_LEDGER_FINGERPRINT);
  assert.equal(sha256File(path.join(SOURCE, GLADIATOR_PARENT_APPROVAL_MIGRATION)), GLADIATOR_PARENT_APPROVAL_SHA256);
  assert.ok(migrationBinding("PRODUCTION").versions.includes(GLADIATOR_PARENT_APPROVAL_MIGRATION.slice(0, -4)));
});

test("activated environment bindings cannot remain pending or diverge from selector contracts", () => {
  for (const environment of ["STAGING", "PRODUCTION"]) {
    const contract = CONTRACTS[environment];
    const binding = migrationBinding(environment);
    const pendingIdentifiers = new Set(contract.pending.map(({ filename }) => filename.slice(0, -4)));

    assert.equal(binding.versions.length, contract.ledgerCount);
    assert.equal(binding.fingerprint, contract.ledgerFingerprint);
    assert.deepEqual([...binding.versions].sort(), binding.versions);
    assert.equal(new Set(binding.versions).size, binding.versions.length);
    assert.ok(binding.versions.every((identifier) => !pendingIdentifiers.has(identifier)));
    assert.ok(binding.versions.includes(REVIEWED_V3_COMPOSITE_CREATE_SIZE_MIGRATION.slice(0, -4)));
    assert.ok(!contract.pending.some(({ filename }) =>
      filename === REVIEWED_V3_COMPOSITE_CREATE_SIZE_MIGRATION));
  }
});

test("post-apply closeout derivation reuses the pre-apply binding without widening selector acceptance", () => {
  const pre = migrationBinding("STAGING");
  const lifecycle = derivePostApplyMigrationBinding("STAGING");
  assert.deepEqual(lifecycle.pre_identifiers, pre.versions);
  assert.equal(lifecycle.pre_ledger_count, CONTRACTS.STAGING.ledgerCount);
  assert.equal(lifecycle.pre_ledger_fingerprint, CONTRACTS.STAGING.ledgerFingerprint);
  assert.equal(lifecycle.post_ledger_count, lifecycle.pre_ledger_count + lifecycle.pending_count);
  assert.ok(lifecycle.consumed_pending.every(({ identifier }) =>
    !pre.versions.includes(identifier) && lifecycle.post_identifiers.includes(identifier)));

  const ordinarySelection = validateSelection(validInput());
  assert.deepEqual(
    ordinarySelection.pending,
    lifecycle.consumed_pending.map(({ identifier }) => identifier),
  );
  assert.equal(ordinarySelection.ledger_count, lifecycle.pre_ledger_count);
  assert.equal(ordinarySelection.ledger_fingerprint, lifecycle.pre_ledger_fingerprint);
});

test("Group A identity migrations are production-bound and cannot change commercial fields", () => {
  const files = [
    "20260830090000_rebind_owner_approved_six_pack_offer_2006.sql",
    "20260830091000_rebind_owner_approved_ebay_offer_2581.sql",
    "20260830092000_promote_owner_approved_kior_11_identities.sql",
  ].map((filename) => path.join(SOURCE, filename));
  const sql = files.map((file) => fs.readFileSync(file, "utf8"));
  for (const body of sql) {
    assert.match(body, /current_user <> 'postgres'/);
    assert.match(body, /supplementscout-production:aftboxmrdgyhizicfsfu/);
    assert.doesNotMatch(body, /(?:insert into|delete from)\s+public\.(?:products|product_variants|retailer_products|offers|price_history)/i);
    assert.doesNotMatch(body, /update\s+public\.(?:products|product_variants|price_history)/i);
    assert.doesNotMatch(body, /set\s+(?:price|shipping_cost|total_price|in_stock|last_checked_at)\s*=/i);
  }
  assert.match(sql[0], /id=2192[\s\S]*product_variant_id=3126/);
  assert.match(sql[0], /id=2006[\s\S]*product_variant_id=3126/);
  assert.match(sql[1], /id=2766[\s\S]*product_variant_id=2920/);
  assert.match(sql[1], /id=2581[\s\S]*product_variant_id=2920/);
  assert.match(sql[2], /v_rows<>11/);
});

test("reviewed URL migration is applied once in production and remains excluded from staging", () => {
  const filename = REVIEWED_URL_MIGRATION;
  for (const environment of ["STAGING", "PRODUCTION"]) {
    const contract = CONTRACTS[environment];
    const binding = migrationBinding(environment);
    const result = validateSelection({
      environment, projectRef: contract.projectRef, sourceDir: SOURCE,
      databaseTarget: { target_environment: environment, project_ref: contract.projectRef, database_identity: contract.databaseIdentity },
      remoteLedger: binding.versions.map(identifier => {
        const split = identifier.indexOf("_");
        return { version: identifier.slice(0, split), name: identifier.slice(split + 1) };
      }),
    });
    assert.equal(binding.versions.length, contract.ledgerCount);
    assert.equal(binding.fingerprint, contract.ledgerFingerprint);
    const production = environment === "PRODUCTION";
    assert.equal(result.excluded_files.includes(filename), !production);
    assert.equal(result.selected_files.includes(filename), production);
    assert.equal(result.pending_files.includes(filename), false);
    assert.equal(binding.versions.filter(identifier => identifier === filename.slice(0, -4)).length, production ? 1 : 0);
    if (production) {
      assert.deepEqual(contract.pending, PRODUCTION_PENDING);
      assert.deepEqual(result.pending_files, PRODUCTION_PENDING.map(({ filename }) => filename));
      assert.equal(result.pending_sha256, result.pending_files.length===1 ? result.pending_sha256s[result.pending_files[0]] : null);
    } else {
      assert.equal(contract.excluded[filename], sha256File(path.join(SOURCE, filename)));
    }
  }
});

test("staging excludes the production-only exact-pack migrations byte-for-byte", () => {
  const result = validateSelection(validInput());
  for (const filename of [
    "20260825163000_create_jons_exact_pack_canary_5.sql",
    "20260825170000_create_jons_exact_pack_ready_servings_10.sql",
    "20260825200000_create_jons_exact_pack_ready_servings_2.sql",
    "20260825201000_create_jons_exact_pack_ready_grams_4.sql",
    "20260825210000_create_jons_exact_pack_ordinary_servings_a_10.sql",
    "20260825211000_create_jons_exact_pack_ordinary_servings_b_10.sql",
    "20260825212000_create_jons_exact_pack_ordinary_servings_c_10.sql",
    "20260825213000_create_jons_exact_pack_ordinary_servings_d_9.sql",
    "20260825214000_create_jons_exact_pack_ordinary_grams_a_10.sql",
    "20260825215000_create_jons_exact_pack_ordinary_grams_b_1.sql",
    "20260825220000_rebind_jons_existing_exact_pack_1.sql",
    "20260825230000_create_jons_exact_pack_special_evidence_a_10.sql",
    "20260825231000_create_jons_exact_pack_special_evidence_b_3.sql",
    "20260826090000_enable_gym_high_price_observation_producer.sql",
    "20260826120000_create_fit_house_exact_pack_batch_15.sql",
    "20260826130000_create_fit_house_retailer_evidence_exact_pack_11.sql",
    "20260826140000_create_fit_house_retailer_evidence_exact_pack_27.sql",
    "20260826150000_create_fit_house_owner_reviewed_exact_pack_24.sql",
    "20260826160000_create_fit_house_owner_reviewed_exact_pack_10.sql",
    "20260826170000_create_fit_house_sodium_butyrate_exact_pack.sql",
    "20260826180000_resolve_fit_house_six_exact_pack_conflicts.sql",
    "20260826190000_enable_fit_house_price_observation_producer.sql",
    REVIEWED_EXISTING_CATEGORIES_MIGRATION,
    REVIEWED_VARIANT_COUNT_MIGRATION,
    REVIEWED_COUNT_SIBLING_MIGRATION,
    REVIEWED_COUNT_NORMALIZATION_MIGRATION,
    TEN_REPS_SYNC_REGISTRATION_MIGRATION,
    INTERRUPTED_SHARED_REFRESH_MIGRATION,
    EXPIRED_DISCOUNT_JONS_MIGRATION,
    SERIALIZED_SHARED_REFRESH_MIGRATION,
    PRICE_HISTORY_REUSE_MIGRATION,
  ]) {
    assert.ok(result.excluded_files.includes(filename));
    assert.ok(!result.selected_files.includes(filename));
  }
});

test("GTIN closeout selects the applied migration exactly once without changing staging", () => {
  const production = migrationBinding("PRODUCTION");
  assert.equal(production.versions.filter(id => id === REVIEWED_GTIN_MIGRATION.slice(0, -4)).length, 1);
  assert.deepEqual(CONTRACTS.PRODUCTION.pending, PRODUCTION_PENDING);
  assert.equal(CONTRACTS.STAGING.excluded[REVIEWED_GTIN_MIGRATION], "d5a9a19e34ea2bc78dc8bdc331b6c85680d5c1efd0ef40a1f022ea58979550cf");
  assert.ok(!migrationBinding("STAGING").versions.includes(REVIEWED_GTIN_MIGRATION.slice(0, -4)));
  assert.equal(sha256File(path.join(SOURCE, REVIEWED_GTIN_MIGRATION)), CONTRACTS.STAGING.excluded[REVIEWED_GTIN_MIGRATION]);
});

test("historical new-parent pending selection retains its exact 264-to-265 binding", () => {
  const pending = {filename:NEW_PRODUCT_IDENTITY_MIGRATION,sha256:NEW_PRODUCT_IDENTITY_SHA256};
  assert.equal(sha256File(path.join(SOURCE, pending.filename)), pending.sha256);
  const laterHbReceipt = JSON.parse(fs.readFileSync(path.join(ROOT, "docs/retailer-automation/evidence/HB-SHARED-AUTOMATION-PRODUCTION-268-CLOSEOUT-2026-11-17.json"), "utf8"));
  const migrationFiles = fs.readdirSync(SOURCE).filter(file => file < QUEUE_READER_PENDING.filename && !laterHbReceipt.consumed_pending.ordered_filenames.includes(file));
  const historical = derivePostApplyMigrationBinding("PRODUCTION", {pendingMigrations:[pending], migrationFiles});
  assert.equal(historical.pre_ledger_count, 264);
  assert.equal(historical.pre_ledger_fingerprint, "63b783c65666e95231ec613abf403fead03c474eaa8149cc89739c992c3e8cda");
  assert.ok(!historical.pre_identifiers.includes(pending.filename.slice(0, -4)));
  assert.equal(historical.post_ledger_count, 265);
  assert.ok(!migrationBinding("STAGING").versions.includes(pending.filename.slice(0, -4)));
  assert.equal(CONTRACTS.STAGING.excluded[pending.filename], pending.sha256);
});

test("identity closeout selects migration exactly once and keeps staging unchanged", () => {
  assert.deepEqual(CONTRACTS.PRODUCTION.pending, PRODUCTION_PENDING);
  assert.equal(migrationBinding("PRODUCTION").versions.filter(id=>id===NEW_PRODUCT_IDENTITY_MIGRATION.slice(0,-4)).length,1);
  assert.equal(CONTRACTS.PRODUCTION.ledgerCount,CURRENT_PRODUCTION_LEDGER_COUNT);
  assert.equal(migrationBinding("PRODUCTION").fingerprint,CONTRACTS.PRODUCTION.ledgerFingerprint);
  assert.equal(CONTRACTS.STAGING.ledgerCount,CURRENT_STAGING_LEDGER_COUNT);
  assert.equal(CONTRACTS.STAGING.ledgerFingerprint,CURRENT_STAGING_LEDGER_FINGERPRINT);
  assert.equal(CONTRACTS.STAGING.excluded[NEW_PRODUCT_IDENTITY_MIGRATION],NEW_PRODUCT_IDENTITY_SHA256);
});

test("reviewed V4 physical count closeout keeps only the applied production lineage", () => {
  const filename = REVIEWED_V4_PHYSICAL_COUNT_MIGRATION + ".sql";
  const sha256 = "cded9b474089c5c9941a6e7a06d477bfac073844bbe79ed2cd3f171e46a04e9a";
  assert.equal(sha256File(path.join(SOURCE, filename)), sha256);
  assert.equal(migrationBinding("PRODUCTION").versions.filter(version => version === REVIEWED_V4_PHYSICAL_COUNT_MIGRATION).length, 1);
  assert.equal(CONTRACTS.PRODUCTION.ledgerFingerprint, CURRENT_PRODUCTION_LEDGER_FINGERPRINT);
  assert.deepEqual(validateSelection(sharedReleaseInput()).pending_files, PRODUCTION_PENDING.map(row => row.filename));
  assert.equal(CONTRACTS.STAGING.excluded[filename], sha256);
  assert.ok(!migrationBinding("STAGING").versions.includes(REVIEWED_V4_PHYSICAL_COUNT_MIGRATION));
});
