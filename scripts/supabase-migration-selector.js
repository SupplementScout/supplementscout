const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { Client } = require("pg");
const { postgresClientConfig } = require("./lib/secure-postgres");
const { sha256: stableJsonSha256 } = require("./lib/stable-json-hash");
const {
  CONTRACT_VERSION: RA004_LEDGER_FINGERPRINT_VERSION,
  ledgerFingerprint: canonicalLedgerFingerprint,
} = require("./lib/ra004-ledger-fingerprint-v1");
const {
  APPLIED_EXCLUSIONS,
  excludedMigrationIds,
  MIGRATION_FILE,
  migrationIdentifier,
  PENDING_MIGRATIONS,
  sha256File,
} = require("./lib/environment-migrations");

const ROOT = path.resolve(__dirname, "..");
const DEFAULT_SOURCE_DIR = path.join(ROOT, "supabase", "migrations");
const DEFAULT_CONFIG_FILE = path.join(ROOT, "supabase", "config.toml");
const DEFAULT_WORKDIR = path.join(ROOT, "tmp", "supabase-staging-selected");
const DEFAULT_ENV_FILE = path.join(ROOT, ".env.staging.audit.local");
const DEFAULT_PRODUCTION_WORKDIR = path.join(ROOT, "tmp", "supabase-production-selected");
const DEFAULT_PRODUCTION_ENV_FILE = path.join(
  process.env.USERPROFILE || "",
  ".supplementscout",
  "credentials",
  "production-owner.env",
);
const SHA256 = /^[0-9a-f]{64}$/;
const RA004_ACTIVATION_SCHEMA = "ra-004-staging-migration-activation-v1";
const RA004_ACTIVATION_BASELINE = "b11dcc6518e7c6c4c363a3f149fc13342f89ca16";
const RA004_ACTIVATION_ID = "ra004-staging-interfaces-2026-09-27-v5";
const RA004_ACTIVATION_PRE_LEDGER_COUNT = 95;
const RA004_ACTIVATION_PRE_LEDGER_FINGERPRINT =
  "c5bb6405d26def1834522cccaf2937fad60f44156370e5e1f8c4af3ff96d45bd";
const RA004_ACTIVATION_PRE_CANONICAL_LEDGER_FINGERPRINT =
  "6f0cc49d6d6e84849abf5551729b3b7f235520883b20a0c770f3815a3b7932fb";
const RA004_ACTIVATION_POST_LEDGER_COUNT = 97;
const RA004_ACTIVATION_POST_LEDGER_FINGERPRINT =
  "5d6edfca41ae7dd61043d62a6d78469d5cb1196f6ef15c7fef794e04664ee7aa";
const RA004_ACTIVATION_MIGRATIONS = Object.freeze([
  "20260924100000_add_transactional_retailer_control_state_interface.sql",
  "20260925100000_add_ra004_staging_preflight_metadata_interface.sql",
]);
const RA004_FORWARD_ACTIVATION_SCHEMA = "ra-004-forward-staging-migration-activation-v1";
const RA004_FORWARD_ACTIVATION_BASELINE = "a651dc61fec43b09e0ee908ec3cac01fbb45e3c8";
const RA004_FORWARD_ACTIVATION_ID = "ra004-forward-staging-interfaces-2026-09-27-v1";
const RA004_FORWARD_ACTIVATION_FINGERPRINT = "460ca06556051403fe87c4883179764d4e6530a3ff7abcaaf113b4aedec32e11";
const RA004_FORWARD_ACTIVATION_POST_LEDGER_FINGERPRINT =
  "330d36f6bcff6a62d46c015cc5c31d32a6bf2c3639a3ba2e9ab856d1e3fbb668";
const RA004_FORWARD_ACTIVATION_MIGRATIONS = Object.freeze([
  "20260927100000_reissue_transactional_retailer_control_state_interface.sql",
  "20260927101000_reissue_ra004_staging_preflight_metadata_interface.sql",
]);
const RA004_CORRECTED_ACTIVATION_SCHEMA = "ra-004-corrected-staging-migration-activation-v1";
const RA004_CORRECTED_ACTIVATION_BASELINE = "aad469766b8491ef4eedffa143c33a7f3335d6bb";
const RA004_CORRECTED_ACTIVATION_ID = "ra004-corrected-staging-interfaces-2026-09-27-v1";
const RA004_CORRECTED_ACTIVATION_FINGERPRINT = "a6d4e6290ac32be5226a050d2c1b7431b991b5d67036fcd2bcaa5a52587645c0";
const RA004_CORRECTED_ACTIVATION_POST_LEDGER_COUNT = 98;
const RA004_CORRECTED_ACTIVATION_POST_LEDGER_FINGERPRINT =
  "67e4d52a9feb43379b5deb351fd050bc542897bb5ed89998368fbb7c349455db";
const RA004_CORRECTED_ACTIVATION_MIGRATIONS = Object.freeze([
  "20260926110000_add_ra004_staging_interface_compatibility.sql",
  "20260927100000_reissue_transactional_retailer_control_state_interface.sql",
  "20260927102000_correct_ra004_staging_preflight_ledger_contract.sql",
]);
const RA004_FINAL_ACTIVATION_SCHEMA = "ra-004-final-staging-migration-activation-v1";
const RA004_FINAL_ACTIVATION_BASELINE = "feac20f1a515ee3fbf55cee94cf6dc8234aafb95";
const RA004_FINAL_ACTIVATION_ID = "ra004-final-staging-interfaces-2026-09-27-v1";
const RA004_FINAL_ACTIVATION_FINGERPRINT = "9112ad5e1468141638d4b22a2a530fdcf153c16c8174a4322a9e443a8796fc13";
const RA004_FINAL_ACTIVATION_MIGRATIONS = Object.freeze([
  "20260926110000_add_ra004_staging_interface_compatibility.sql",
  "20260927100000_reissue_transactional_retailer_control_state_interface.sql",
  "20260927102000_correct_ra004_staging_preflight_ledger_contract.sql",
]);
const RA004_CONSOLIDATED_ACTIVATION_SCHEMA = "ra-004-consolidated-ownership-activation-v1";
const RA004_CONSOLIDATED_ACTIVATION_BASELINE = "9db85844bccdffc153704230a98c4f5919a55c5f";
const RA004_CONSOLIDATED_ACTIVATION_ID = "ra004-consolidated-staging-interface-2026-09-28-v1";
const RA004_CONSOLIDATED_ACTIVATION_FINGERPRINT = "2136c2d17ae79352f6758fae1ec64b70f33cf0f9083066ddaf75ccdefedcb2b0";
const RA004_CONSOLIDATED_ACTIVATION_PRE_LEDGER_COUNT = 96;
const RA004_CONSOLIDATED_ACTIVATION_PRE_LEDGER_FINGERPRINT =
  "d85982cd1df704c77c8d61b0d8f56038eecb4fce014ba9aa68e69b617a9efb7e";
const RA004_CONSOLIDATED_ACTIVATION_PRE_CANONICAL_LEDGER_FINGERPRINT =
  "66d8b25242c69b7cc461e2f6deaec4882155b9eee8d0b485742a667812588b17";
const RA004_CONSOLIDATED_ACTIVATION_MIGRATIONS = Object.freeze([
  "20260927103000_consolidate_ra004_supabase_ownership_interfaces.sql",
]);
const RA004_ACL_ACTIVATION_SCHEMA = "ra-004-acl-rls-correction-activation-v1";
const RA004_ACL_ACTIVATION_BASELINE = "8879544a2f5d9f7698935f1d76049cefe9bb6b2d";
const RA004_ACL_ACTIVATION_ID = "ra004-acl-rls-correction-2026-09-28-v1";
const RA004_ACL_ACTIVATION_MIGRATIONS = Object.freeze([
  "20260928100000_diagnose_ra004_preflight_acl_rls.sql",
]);
const RA004_ACL_REACTIVATION_SCHEMA = "ra-004-acl-rls-correction-activation-v2";
const RA004_ACL_REACTIVATION_BASELINE = "c3b8d5c4d0cf5389f87674eb2e7d11fb76bd8d24";
const RA004_ACL_REACTIVATION_ID = "ra004-acl-rls-correction-2026-09-28-v2";
const RA004_PROVIDER_IDENTITY_ACTIVATION_SCHEMA = "ra-004-provider-identity-activation-v1";
const RA004_PROVIDER_IDENTITY_ACTIVATION_BASELINE = "11e8db1397516645b48fc9a574d23685582531df";
const RA004_PROVIDER_IDENTITY_ACTIVATION_ID = "ra004-provider-identity-2026-09-28-v1";
const RA004_PROVIDER_IDENTITY_ACTIVATION_MIGRATIONS = Object.freeze([
  "20260928101000_align_ra004_control_export_provider_identity.sql",
]);
const RA004_FIXTURE_ACTIVATION_SCHEMA = "ra-004-staging-retailer-fixture-activation-v1";
const RA004_FIXTURE_ACTIVATION_BASELINE = "cd6c5dbe1931e984213fe5d69f151e266180252a";
const RA004_FIXTURE_ACTIVATION_ID = "ra004-staging-10reps-retailer-2026-09-26-v1";
const RA004_FIXTURE_MIGRATION = "20260926100000_create_ra004_staging_10reps_retailer.sql";
const RA004_FIXTURE_PRE_ACTIVATION_LEDGER_COUNT = 94;
const RA004_FIXTURE_PRE_ACTIVATION_LEDGER_FINGERPRINT =
  "b37337a9cfd316890034ce12df7571230268b2a27e2a6fc0462d0a7e8ea26c2a";
const RA004_FIXTURE_PRE_ACTIVATION_CANONICAL_LEDGER_FINGERPRINT =
  "20c3dca55ccba050686c56d7c2d9273135d8556203950bd47cd9d2ec23c24909";
const RA004_HISTORICAL_DEFERRED_MIGRATIONS = Object.freeze([
  Object.freeze({ filename: "20260831110000_create_automation_review_queue_publication_rpc.sql", sha256: "8680e3303a8b4b22025f85af83a59a8dafbebc91e97719e423af8dff79f28409" }),
  Object.freeze({ filename: "20260910193000_allow_automation_review_retry_revisions.sql", sha256: "ddfb939887df1793f554adc1e4f171b64b3ba2549a4d3651bd339947d7bc496b" }),
  Object.freeze({ filename: "20260911120000_add_nutrition_candidate_variant_provenance.sql", sha256: "62a7a5dd812d4559889d7392217095b67841d1d6db37e5519ee6e1593bc207cb" }),
  Object.freeze({ filename: "20260911130000_add_nutrition_candidate_preworkout_facts.sql", sha256: "76db080b347dfffd36a8233c1d8f9725421b9caf2e445d56579833898b6428d5" }),
  Object.freeze({ filename: "20260911150000_add_nutrition_candidate_structured_creatine.sql", sha256: "dc9a411d19cb3547b508744c6dab21fb0df741e30f896cb186de6b38639ce28c" }),
  Object.freeze({ filename: "20260913110000_add_nutrition_candidate_citrulline_components.sql", sha256: "76dd8390e19f45dd8ffcc69bafe9721abc6dedff6db280fdc6f75e3938258ac4" }),
  Object.freeze({ filename: "20260920150000_add_nutrition_candidate_creatine_components.sql", sha256: "c68dac262928ac1ebf971fd8cb838468f38376ebb7c43d8f426884adc200200b" }),
]);

const CONTRACTS = Object.freeze({
  STAGING: Object.freeze({
    environment: "STAGING",
    projectRef: "hxnrsyyqffztlvcrtgbf",
    databaseIdentity: "supplementscout-staging:hxnrsyyqffztlvcrtgbf",
    projectRefEnvironmentKey: "SUPPLEMENTSCOUT_STAGING_PROJECT_REF",
    databaseUrlEnvironmentKey: "SUPPLEMENTSCOUT_STAGING_DATABASE_URL",
    requiredDatabaseUser: "postgres",
    ledgerCount: 126,
    ledgerFingerprint:
      "185e1b0d61ffd02c1c6275df5c0983f786fb9e67117d44ff4e3514e025a819bf",
    appliedExcluded: APPLIED_EXCLUSIONS.STAGING,
    excluded: Object.freeze({
      "20261104120000_allow_automation_review_hard_price_anomaly.sql": "26a7aa2155bebc49313e8827fe0377b4676af455b7aa964c293db0f30d5fce6d",
      "20261105100000_refresh_pending_review_execution_binding.sql": "015f0de7448c10fcca10174e74dfbf7ca9e3150951f49090d01cd6eee869024c",
      "20261119150000_read_automation_review_queue_page.sql": "062865129b774e8ff79631b241ee43a44a8a5b334640a91c7e51a5953eb187aa",
      "20261217204407_extend_partial_unapproved_suffix_close.sql": "1b9ca383b38514b0f9eb7d6bd7b12b66cdf5d0bebeee4616c5f75b494c00ae9f",
      "20261215043000_enable_gladiator_seasonal_price_evidence.sql": "5ba3ec6fb9ab7c99e63fc48d214753fc90a4cd3c1949cb5472602d1f8fd1267a",
      "20261215021500_enable_whey_okay_seasonal_price_evidence.sql": "110c5f6b7173ce0c8eed52eaebc081ae3534b8d9af541459a9dce8ea8ca490aa",
      "20261215002400_enable_pplabs_scheduled_price_observations.sql": "ff3da99effe07d51e64deb7c5936e01729d0a254b2b208cc52a0e7506dc274bf",
      "20261214214000_enable_six_pack_scheduled_price_observations.sql": "9be5e29aeecdb554e632509d6e320a753aca905dae6dc7cfbb99e77cd562bf04",
      "20261214190000_enable_receipt_backed_seasonal_anchors.sql": "a141d8947fca14ee4c8731a47a2f4ad2b893f1fad7f90d326df1cace42a7b992",
      "20261214023000_validate_mixed_seasonal_price_evidence.sql": "600865ef9789e3eddb64b4bdf30023a45b046f21649489388bd9c0cfe7c8ca8b",
      "20261214010000_allow_holland_barrett_confirmed_price_registration.sql": "35a45b872082c7544efd6f9fcc370f3466489e37faefd3b0f85f268d2b91c4b8",
      "20261213203000_enable_holland_barrett_price_observations.sql": "7051a48e01c53c1a31de75616a621300412e3b7ac92524aead2ac4c989cc1554",
      "20261213231000_refresh_unchanged_pending_review_evidence.sql": "d1e82ccd754202eee87f6aa4960af20788ee2e74c71a63d893ba9ab1be576be3",
      "20261213150000_enable_pplabs_confirmed_price_policy.sql": "2a9311d9dd155dfaadbbf224ba204dcc5f384bbf79cd328a2929ef8cd5a60600",
      "20261211120000_register_pplabs_existing_offer_scope.sql": "8566525a8f848dfa27da661561a470348725381c4b83eed46bd5bac9fcd4d219",
      "20261210175500_reviewed_v4_product_physical_count.sql": "cded9b474089c5c9941a6e7a06d477bfac073844bbe79ed2cd3f171e46a04e9a",
      "20261209120000_project_reviewed_v3_existing_physical_size.sql": "45479a59b91d9f0830f90dd4c551e69071bb6c595d2484e9430bd2f5db0e6afd",
      '20261210055351_narrow_automation_review_queue_page.sql': 'a62d8bcc2d310602108f3efe791fac9a8b9d7a2617d5c86b231226c745c0cd64',
      "20261208090000_allow_holland_barrett_partial_source_refresh.sql": "787f147c7bacfbcfc0ca6aed69b7d5771dffdd88d958d7f856028a01f7d0b9c9",
      "20261205120000_add_common_confirmed_price_policy.sql": "98877b87771baca076da0856faaca529adbb59f7284c3470f0cff8c0b2d3045e",
      "20261204180000_expire_unstarted_review_execution_at_publication.sql": "dcbb1892470a34f0dd2932a79572323dcba55df91824b2ffc552dc67a46e7da2",
      "20261125100000_shared_import_contract_v4.sql": "a763b5dea4c79540e8ec1d189147e66f42af1d252dd1b3837d5fcf9a98b8c27d",
      "20261125101000_reviewed_format_correction_v2.sql": "a144b66e910ec0fe129a9f3851359587602aba36c911563622f49adf71390e10",
      "20261125102000_existing_target_identity_rebind_v5.sql": "4b96590a67a5ca5e3268a54ba514159d4d9e5b25e02642077ed7713e01d2df0e",
      "20261120150000_add_catalog_health_review_counts.sql": "09d941a26ac97791dde4e5690f97b7cc97ea16630297b1637aa02373c3695072",
      "20261116210000_align_review_refresh_proposed_state.sql": "3816dbe28a277a79574b70688103745a4cf6dc6dc5a430a137020918d373375e",
      "20261116211000_register_shared_parent_approval_profiles.sql": "842985652b164601169fb54dca81992acf7fcb0e16d7ef3a3cf6b6100eccd281",
      "20261117212000_register_holland_barrett_existing_offer_sync.sql": "ee834460a1c9829e49781f4d5b755e646c696a3f3cc6f3226956be00780e396c",
      "20261114213000_enforce_reviewed_new_product_identity.sql":
        "343425521c09d402e7dd59f4d49964ad3803630481864fcc02adccf0e118c590",
      "20261112130000_align_reviewed_catalogue_gtin_identity.sql":
        "d5a9a19e34ea2bc78dc8bdc331b6c85680d5c1efd0ef40a1f022ea58979550cf",
      "20261110170000_align_reviewed_catalogue_affiliate_url_contract.sql":
        "97940786dca72e5176b359a2d3811c8fb382320463b0f14664b126005f9af5d0",
      "20261109120000_add_owner_withdrawal_terminal_preflight.sql":
        "70957859d879e822db0627c671d5a9bd8e0f77f5c0da58fddce7a011e678fe9e",
      "20261109100000_add_owner_catalogue_withdrawal_lifecycle.sql":
        "a9cb6d18c60dda40dbc10322e23971f929e929a4344761e8f97328677b04e29b",
      "20261107190000_extend_never_approved_planned_control_close.sql":
        "0c6a7ef27021c0ba2dc5ef38eea3289b8238e4dc3220ede03de6210336263ddf",
      "20261031120000_add_verified_automation_review_stock_transition_reader.sql":
        "9d1f9c004d58926101c4adc60e7515d8040bc9b6102213180538113e1c925608",
      "20261030120000_create_sealed_artifacts_registry.sql":
        "23ebd020e712074719f7e2a35930ec061f1d7e019b35a3e302e7b8e5f8a676cc",
      "20261029061000_reissue_reviewed_product_pack_correction_production_safe.sql":
        "76572576ff7fa19efa2ab29feec47bca9586b8374573d4bc54def2f2dd900aa9",
      "20261027150000_extend_sequential_parent_approval_to_gladiator.sql":
        "6a1b8934404950cd716675e7c7a5fe9d97714d4957054ad50c21ea6c83d804ec",
      "20261015130000_release_gym_high_seo15_stage3_source.sql":
        "ccceccaffb4fc725d3d0d00515d5be6f2ede43aa65077d7abd97fc2e3b57b235",
      "20261009120000_add_compact_other_retailer_fingerprint.sql":
        "b365d247777650aba6333399d4173ecb369d85a1465074bb6961c23b94f2ac84",
      "20261008200000_consolidate_shared_executor_state_reads.sql":
        "a4701b3b94573e453a359f228e0914405d58f338b82d7b5f7158fc5cec385826",
      "20260920150000_add_nutrition_candidate_creatine_components.sql":
        "c68dac262928ac1ebf971fd8cb838468f38376ebb7c43d8f426884adc200200b",
      "20260913110000_add_nutrition_candidate_citrulline_components.sql":
        "76dd8390e19f45dd8ffcc69bafe9721abc6dedff6db280fdc6f75e3938258ac4",
      "20260911150000_add_nutrition_candidate_structured_creatine.sql":
        "dc9a411d19cb3547b508744c6dab21fb0df741e30f896cb186de6b38639ce28c",
      "20260911130000_add_nutrition_candidate_preworkout_facts.sql":
        "76db080b347dfffd36a8233c1d8f9725421b9caf2e445d56579833898b6428d5",
      "20260911120000_add_nutrition_candidate_variant_provenance.sql":
        "62a7a5dd812d4559889d7392217095b67841d1d6db37e5519ee6e1593bc207cb",
      "20260910193000_allow_automation_review_retry_revisions.sql":
        "ddfb939887df1793f554adc1e4f171b64b3ba2549a4d3651bd339947d7bc496b",
      "20260831110000_create_automation_review_queue_publication_rpc.sql":
        "8680e3303a8b4b22025f85af83a59a8dafbebc91e97719e423af8dff79f28409",
      "20261008140000_add_active_retailer_parent_inventory.sql":
        "6499f29df0c33311d6810fd33293d1de72d4de3e92b75b3e9027e67a46e317e6",
      "20261008120000_serialize_all_approved_offer_writes.sql":
        "dc06b5abce598ebca33d1d72544cd87b6bebf21a7c4cf9eb5adf35f55174a3cb",
      "20260922160000_allow_owner_approved_fit_house_six_oos.sql": "be780721eee14c19761546107b7f249e9bea0c451a54732dfd259a7b348132fa",
      "20260922170000_allow_fit_house_parent_approval_and_supersede_failed_plan.sql": "91c065b0dece55d7908e5dacb5509d1b0d66e26a4d132e8d2969e4db9369251f",
      "20260922170000_allow_fit_house_parent_approval_and_supersede_failed_plan.sql": "91c065b0dece55d7908e5dacb5509d1b0d66e26a4d132e8d2969e4db9369251f",
      "20260909094000_bind_fit_house_104_runtime_policy.sql": "505381d29212fd63f40e1e975a2bd3a207ae7240ad7dbf50ee61ef02db244136",
      "20260909093000_apply_reviewed_fit_house_944_oos.sql": "98d298f7025bd8fc6de04ac97a201acdea1369be86397b7e2db5ffcbd4f587e0",
      "20260717130000_add_local_retailer_catalogue_child_executor.sql":
        "50965e74cd78f7aa7bcc99dea739123833b7904cf0e13507f48ea08d9cc9643c",
      "20260719100000_add_production_retailer_sync_enablement.sql":
        "0c1db39a193c98fb7cd41cfc3b75a03b35ebd59d429fe873e431aadb1aabadf9",
      "20260726140000_authorize_reviewed_jons_16_mapped_scope.sql":
        "57d7b193c42cd9950f7a6d6b91a18cc10ee1b7545242c96bcaa24edcfea91959",
      "20260729200000_authorize_reviewed_jons_11_stock_changes.sql":
        "1a99390a58544f173bd616cbe375708b15add5f027b7ce4d7f890314d114aa1b",
      "20260729210000_correct_strom_essentialmax_berrylicious_variant.sql":
        "881896d88dd33a240927543f9b871ac26c45fb00b9cffa3877bb177db1fa887b",
      "20260731120000_correct_jons_two_default_flavour_variants.sql":
        "b3d69a4594619d963918a47452a6034059bc51cd49d6ef3aa078b4cec1fad563",
      "20260801170000_support_reviewed_gym_high_no_sku_legacy_upgrade.sql":
        "2b9fc7fa6c9a9275d53127343435ab066f82e071a79f47806f5ae07286b1b1fd",
      "20260801180000_upgrade_reviewed_gym_high_accessory_and_wrong_legacy_identities.sql":
        "b66fb79a7177e354d273115dd5ddeaad8e17d5a7bd9295443df76171f2630e36",
      "20260801190000_allow_reviewed_gym_high_null_total_identity_upgrade.sql":
        "ad5feff19cad90d6ec8389224659bc75d06c9fca70cc3c5fde8989a94be721fd",
      "20260801200000_repair_reviewed_gym_high_legacy_control_binding.sql":
        "0fc0512b4d2b7923a429a461bc576555787a834a027454671c9eb898a8959c55",
      "20260801210000_allow_reviewed_gym_high_standalone_null_options.sql":
        "9142a62016a6b6cded67de7feb6eb90d0af37402b3164144d1358edad5b62612",
      "20260801220000_recognize_reviewed_gym_high_standalone_legacy_tuples.sql":
        "00178713c4bc9dff283e75ce080a557644bf676c81fd3c72ed0e118b494b94bf",
      "20260803120000_authorize_reviewed_jons_10_oos_changes.sql":
        "88a513d40af7a83e5d8ef14051f32159dd3f27e5fce4e79f937a62a7e49c573e",
      "20260803130000_correct_jons_creamax_lemonade_variant.sql":
        "f4e58a73599a6578e11db604c40c9f7e75f93eb9ff67e8f1876b757199f176f1",
      "20260803230000_authorize_simply_reviewed_commercial_baseline.sql":
        "a822db2f0cbda8040b30ac6b7e404211163e9f4806ef045f95fcac51f8f8445c",
      "20260803240000_normalize_simply_reviewed_commercial_money.sql":
        "c25765431978679283d2a6de5c2ad007e9cf34b6ec9effdcbe3ab5f7d55c2ef7",
      "20260803250000_support_simply_reviewed_commercial_registration.sql":
        "a284dcc718c96bbdf6a2772cae8964af4c3642befd75267ceb637b8cacb84c29",
      "20260803260000_align_existing_offer_option_evidence.sql":
        "cb6fdbaab004de4734db5755e0dc4498bfded6188f8337625a0db78b8b68cdf5",
      "20260803270000_verify_separate_offer_and_mapping_urls.sql":
        "b8010e370ef83983e2ce790d49e9f44ef585663fd6fcc408349186e17153bf42",
      "20260804000000_add_dolphin_vegan_protein_offer_sync_registration.sql":
        "12b17674f979ad0d42a5f6df9d75156d4b7e5cf1419e545bada0e75f2cb30429",
      "20260804010000_add_dolphin_single_offer_validation.sql":
        "a6400f646c636cba545c8510641fcdeec88f3751945812af6dc300a44e1f84d1",
      "20260804020000_correct_dolphin_scope_fingerprint.sql":
        "80ba2c95f23efb45d7abc533188b960f2f9de0f683bcbe11ad5b07c67ba723f8",
      "20260810160000_authorize_simply_offer_635_reviewed_sale.sql":
        "c84cdd9742e1e5f269fd51c303a3bc6054f37020417a63561723c78212d61cf1",
      "20260810170000_support_simply_offer_635_reviewed_sale_validation.sql":
        "e63fcebe84266a88ee750209c6fa25bf21631b124781e73dbf2226dfe24c142f",
      "20260810180000_support_simply_offer_635_reviewed_sale_registration.sql":
        "b117892b3c719eaa25b7b88cc6af7b2e126a0b9fe3e13bcb4e806c552c0501ca",
      "20260810190000_rebind_jons_loaded_eaa_fruit_twist_variant.sql":
        "9a0c4dd06b2047d9c50741865dd00c27935def11efd6c1f5ccab28ffd0f5343c",
      "20260810200000_rebind_two_reviewed_jons_variants.sql":
        "8a4713c5b6afdee070f0af5950f3d3ef3740ecabb1e97f9e94196f965431db52",
      "20260810210000_authorize_reviewed_jons_23_oos_changes.sql":
        "4d9be74c2aff36b258bb65380ae9a4e2051abb43605cafe8f16d8d9b09fa8337",
      "20260810220000_correct_jons_strom_buttered_pancake_variant.sql":
        "2fa4db1f530a53c19a8a74f6b6f15ce1a3dc2e006888a204e5ac929395bd1b58",
      "20260810230000_complete_jons_strom_buttered_pancake_variant_move.sql":
        "6e13a2ea76d0569d4e72dab8bbb6dcc8b9ecce643007cb9c28798d6756785efb",
      "20260810240000_create_reviewed_jons_17_explicit_variants.sql":
        "5067320e24d8c1a79eaea8adf98550ab440993a1531fb78c29f346f2c54c6411",
      "20260810250000_supersede_abandoned_partial_jons_plan.sql":
        "4f276cf2fe968d74625736afef5c9ca8817ee4fea4efa7df68144e82b78abe4e",
      "20260810260000_rebind_two_reviewed_fit_house_variants.sql":
        "faa54e06a552d1d67f0c49f527d0971be5092e202a9baf2949ac9df3e2038db3",
      "20260811000000_authorize_reviewed_fit_house_47_changes.sql":
        "338409d7377f99903a5026d70b3848fd3b98ba14a520836b22ae12ee94c570a3",
      "20260811010000_add_fit_house_stable_oos_validator.sql":
        "770c216405db745cbffd9260006910bdab9708664859fe22cfac56e3e0ef2169",
      "20260811020000_repair_fit_house_runtime_policy_fingerprint.sql":
        "64e76dcedbbbaa4e05823ed2e5c62cf7e58c63f13915dddfa9a48e082395cbab",
      "20260811030000_correct_reviewed_mass_gainer_metadata.sql":
        "fa34c95a734da3bd4f281a5a6d124885f86d9cbf5f539018556d67631b61b309",
      "20260811113000_add_two_reviewed_discount_multivitamin_offers.sql":
        "dfaf949e26a37f639008dd5c8d09d28a7e63a1d4c03bf04839c57ad7ff3a9783",
      "20260813170000_add_guarded_gtin_promotion.sql":
        "60114659dc4b3c8052f722a8d094768ea64ee5d11ae0afe7a9a8280c8a3ed129",
      "20260814213000_correct_critical_cookie_73g_identity.sql":
        "95bcd592f30a37072f960763b623e76911f1451440576986021a227031510f7e",
      "20260816173000_extend_guarded_gtin_promotion_exact_36.sql":
        "dd105cbcfe23116875ba8eb6aacb4c519d266088d1993eaf1ca27fb755cebccd",
      "20260817100000_rebind_whey_okay_manifest_after_creatine_merge.sql":
        "a586d67e2141d4139d7f39370e7562fb752b0ae1d9609cc730cac9b9195b74e6",
      "20260818070000_authorize_reviewed_fit_house_offer_697_oos.sql":
        "c90707162419c39da91a825e4d80fa01f9b9e5e2e47a85a60d83ed3b4d760ed2",
      "20260818080000_authorize_reviewed_jons_offer_1098_price.sql":
        "6c0dac8726ac3ba6d11cf47e7d997739efe6fe6a281e56929361945d4a75bec3",
      "20260818090000_reauthorize_reviewed_jons_offer_1098_price.sql":
        "da39c7b6915ece602ca8aedb727326af6af208439764faead296e5d6c96160ba",
      "20260818100000_allow_jons_isolated_offer_batches.sql":
        "be1c392cd9bb3646c98d90af5311fa151ae0cf418eb751454d8249cd3e3a2562",
      "20260818110000_add_jons_confirmed_price_validator.sql":
        "641c9f0d934f53de47bb13097e1e594b6aa9ce4c6f90b7dc90710113015ceb0c",
      "20260818120000_add_shared_isolated_confirmed_price_refresh.sql":
        "ddf084d765325b40893e5bd968c3d5acdb87da9380dc34f2c0c9a778ae69206e",
      "20260820100000_add_whey_okay_isolated_confirmed_price_refresh.sql":
        "142726b6db586b009bcfc889571c1567c7d2622187ae12e0a6f115ed7ce0b6ac",
      "20260820110000_add_discount_supplements_isolated_confirmed_price_refresh.sql":
        "a841a078d4cf035dab8056cab2850cdba65dfcc6ad6254c6b0c2151c02652a45",
      "20260820120000_allow_production_validator_offer_refresh_reads.sql":
        "58fe36cf5e711711b55c45c1631cd94fa057693526f1b5b118ab280fe8f7d571",
      "20260820130000_allow_production_validator_bounded_rls_reads.sql":
        "1b8b761f136845f6ee04b20ca3974ec600d090ac16f9ef1286f82e37a5dc9d86",
      "20260820140000_normalize_reviewed_brand_aliases.sql":
        "da55e62d51a84000ac77ba1cd92780bb93a15362dad8887f343d6ab3a06c9cf1",
      "20260825163000_create_jons_exact_pack_canary_5.sql":
        "dd6719b852818969d6440dfeabdd46d7e4ab6efd3570f56d2110e3b992c9342d",
      "20260825170000_create_jons_exact_pack_ready_servings_10.sql":
        "894cc7b929ed69a26a7ffe31a16f9da9eaa2e15da13447b197794ee8869d476e",
      "20260825200000_create_jons_exact_pack_ready_servings_2.sql":
        "f337e34bb0475b01466e983d08c56b2555bdcfffc286a6fb9a1492c73df70af5",
      "20260825201000_create_jons_exact_pack_ready_grams_4.sql":
        "e6b2b2c77b2ff97dc8a76bc9817e34ab0ebb2111ed3aa066e125b3de5fa02ed4",
      "20260825210000_create_jons_exact_pack_ordinary_servings_a_10.sql":
        "e11322ecd2d306443d8d35ba25ef483bd1be5b7b306442bee03035591402c7f1",
      "20260825211000_create_jons_exact_pack_ordinary_servings_b_10.sql":
        "b00dce5058420966f0335f31a78322dfb8900fb35a8fa0cb910fa5d68da693d0",
      "20260825212000_create_jons_exact_pack_ordinary_servings_c_10.sql":
        "9e72efeea1ae735fcdcd7f699173d8ea551d1650022a064a3ae8fbdcb3078a87",
      "20260825213000_create_jons_exact_pack_ordinary_servings_d_9.sql":
        "d5c3c91cbed8396c773340802e9467466382cf83fa30b14d0fb2c9386bd0ec4c",
      "20260825214000_create_jons_exact_pack_ordinary_grams_a_10.sql":
        "bcc2299e74fe77edfed668b9a771d649e2290957623f4cd6199b875a9d889b36",
      "20260825215000_create_jons_exact_pack_ordinary_grams_b_1.sql":
        "4bda67b81f215a42b8fcc842d58502aff5b89c19d8ecd27923c74f146d8cd65f",
      "20260825220000_rebind_jons_existing_exact_pack_1.sql":
        "72327d6e8c36b722d7dd05bef1b8a4d046df1c80b7f1fa30157d8285ee58c4ca",
      "20260825230000_create_jons_exact_pack_special_evidence_a_10.sql":
        "f45ee11aeecbf78b7e1de8b988dc8904c8c09e2bf4ea3accf3913872a617ddac",
      "20260825231000_create_jons_exact_pack_special_evidence_b_3.sql":
        "a9b3de7d9db2e671ed954231b3401fcf96d0f2c9d24af3c35c91755f38664e17",
      "20260826090000_enable_gym_high_price_observation_producer.sql":
        "47e8c2e3befb2ada21d6ebecf0a731271f4526266f842041914ba6c579f67024",
      "20260826100000_create_gym_high_exact_pack_9.sql":
        "8be03edd0a1a479dad535dd1a21554cdd2d031f0583bbc08b4d4fafd53e562ab",
      "20260826110000_create_gym_high_shred_mode_exact_pack.sql":
        "69167f6bb56d00e8b926e677b9bdd84135beed2556e454c5860800076afca75d",
      "20260826120000_create_fit_house_exact_pack_batch_15.sql":
        "aa35b1b693debeeec548b14258d22f3a1f4733121aae6cb695ef3e4d2591efa4",
      "20260826130000_create_fit_house_retailer_evidence_exact_pack_11.sql":
        "7046e2b54f5ce4f871a87785b78761b879bdd40efd75cf53a072daa652c3f1f5",
      "20260826140000_create_fit_house_retailer_evidence_exact_pack_27.sql":
        "9cb85d297104f1cc1daf306e0ffb6a6346d9807caef80c3bdcdfa0abf73ddc08",
      "20260826150000_create_fit_house_owner_reviewed_exact_pack_24.sql":
        "b2b300c4628b94ecda8dc50968a8bf25d4706011ce9c9d044ef26613518eec17",
      "20260826160000_create_fit_house_owner_reviewed_exact_pack_10.sql":
        "38d6a6f5572e0fb896bb38b8af3eb70a2949adcc83ea832362cb293416e70d5a",
      "20260826170000_create_fit_house_sodium_butyrate_exact_pack.sql":
        "ded7913518d35b2893135da8ddd87f0d0b6015426f23b44646065c0142f25231",
      "20260826180000_resolve_fit_house_six_exact_pack_conflicts.sql":
        "186c45496a911870257cf592b1aacbf0416a6b2511ceab363425653dbf72fe45",
      "20260826190000_enable_fit_house_price_observation_producer.sql":
        "18966da9345c7ded7b620b2b84a5a78daf66e62e5e4b9aabb42463cbb43ce651",
      "20260830090000_rebind_owner_approved_six_pack_offer_2006.sql":
        "608c7158a9bd6373ed69f62094d6434d84e02ffc272bf8df22f9a92bdc4acdb8",
      "20260830091000_rebind_owner_approved_ebay_offer_2581.sql":
        "890a67cf2cc4f5e708e4a0293b8ee2861f36602e9f6f2faf57860b1e1d9f5b8d",
      "20260830092000_promote_owner_approved_kior_11_identities.sql":
        "2df9d9b9ae9f326d327cd732499bede6c6a9f25eb97c79860361ed7927b36a0d",
      "20260830100000_add_kior_offer_sync_registration.sql":
        "a9d75c9be585fbd52cd85c9f9e2fec223046e96f408623c927f624c836b2a84b",
      "20260830102000_repair_kior_registration_scope_hash.sql":
        "a97a48cfc2ace92ccec342c7da3acc598db87787e46d5cd5313335c60f73a7c6",
      "20260830120000_expand_discount_supplements_freshness_scope_109.sql":
        "8ded2b941bd3637f0e1d5aeedcecbaaf235c35e4681aaf30a26877faf84d5e28",
      "20260901090000_add_reviewed_variant_create_rebind_offer_update.sql":
        "a8e279a8efacab24fa14b671e9ecdc211933b27f2460efc4ddf6833e789ca2b7",
      "20260901100000_fix_reviewed_variant_digest_schema_resolution.sql":
        "aaf408391412c3786a2b860b00989e0bad78ab511cbde57b8719a8656a6eea49",
      "20260901110000_restore_reviewed_variant_executor_rpc_acl.sql":
        "f2f59726a5f3cb60f3c48b01b313ab877610bfd8b1c0d4ae8088ba6624573d8e",
      "20260903100000_exclude_reviewed_whey_offer_73_from_automatic_scope.sql":
        "138ad03243e58fb6efac6246dcee528771ae24f7c8c10c290de7670c94c47618",
      "20260903101000_supersede_expired_fit_house_control_plan.sql":
        "27c235580b0a4d253ecb48f99f672a2f09f6103507005caa1e3c268010a18901",
      "20260903130000_exclude_reviewed_whey_offer_73_from_registration.sql":
        "65b173e91a642838a68ab39a61862f96efc2f44e4ef63539eb9640e3a54e2aa4",
      "20260903140000_apply_reviewed_ebay_34_remediation.sql":
        "04e453eacd4c16885564a23b4721b9a2d2eebd582ff8fe786c4fda1d458f6a13",
      "20260904100000_apply_reviewed_whey_okay_existing_variant_3.sql":
        "b6c995c405b441f7fe62dc1efc6a090f9556594a5d2b0ee8e777023b9b978abe",
      "20260905170000_apply_reviewed_ebay_26_remediation.sql":
        "e950ee61197a2e699c311e103ffc2ef34bc3cf4f8a93db8497c3e9a6b9774e1a",
      "20260906143000_allow_10reps_reviewed_new_products_v8.sql":
        "61e12ebe62dc3ebbde696e50842fe5503d5515b9b0e3b35956c37e421be9c05b",
      "20260906150000_allow_10reps_v8_short_source_ids.sql":
        "f0b40f544c308164941987e94147d72409db141999a769805b803c4218d78b91",
      "20260906153000_allow_10reps_v8_sibling_variants_without_default.sql":
        "372c8679c2fdab5cefea3427bb03494526071c7b4891830af3c5562be088119f",
      "20260906200000_allow_10reps_reviewed_new_products_v9.sql":
        "f34f0894612aab107a0796ea2fee9eb092232f4520c8d881c42960057450fc9a",
      "20260906210000_allow_10reps_v9_sibling_variants_without_default.sql":
        "85ee20d9f3c17552c0fe12d216da1dcb429a7b5b1fefaa7e329883a81e3ece1d",
      "20260906220000_allow_10reps_reviewed_catalogue_v10.sql":
        "d3c45368c606db4c69e60c126a1a47342f2295026a030231374913538bff840d",
      "20260907070000_allow_10reps_v10_short_source_ids.sql":
        "c966bee7f212c5acaff3eea9cb0c9d2781725dbcf5038eaeefe2e6dff08609ba",
      "20260907080000_allow_10reps_v10_reviewed_liquid_parent.sql":
        "de2bedfd3e86a351644eb5ff4855117f577d795336410795de57b65ed2ec942a",
      "20260907090000_allow_10reps_v10_sibling_variants_without_default.sql":
        "8b58089c67eab9258b1a842b464ce63db3c5f55fbf83d099498913cc05134553",
      "20260907100000_add_reviewed_catalogue_package_v1.sql":
        "bd4b525fe328f17020ac5bb19ea2bf49d6c8c457b96bbcf1e58ebd843382a704",
      "20260907210000_allow_reviewed_catalogue_count_identity.sql":
        "c89c67a80f32fcebcf65d28368929f2d15b597d2052c85908484b1e8ffbfe3f5",
      "20260908070000_allow_owner_reviewed_energy_supplements_default_create.sql":
        "5e67f0d8ff556c4b8a7e9e261a1647b90415b06a14836d816cbe88c33221cbad",
      "20260908110000_allow_reviewed_catalogue_existing_categories.sql":
        "07a1662c010f4e3c967f87aaa3709d1bb10f3bd139b5fa236653b40e271033cf",
      "20260908113000_allow_reviewed_variant_count_evidence.sql":
        "d25933dac40b9ffc7c9050177c2f432db6ac822d984989b199a540a222da4a84",
      "20260908120000_allow_reviewed_count_sibling_variants.sql":
        "17d4ad4d7d1647240cc8f98c6114f655df900a78f04135478e1bdaf73dea0e04",
      "20260908123000_fix_reviewed_count_sibling_normalization.sql":
        "5e92d95c84488c5e4c9dde874155f6d7a3e2f16479239acb5665b4c4a024e652",
      "20260908100000_add_10reps_offer_sync_registration.sql":
        "abfca02455ffd0e14618857594551d0da0fc6c68a171f7104c2995db578f0826",
      "20260908180000_supersede_interrupted_shared_refresh_plans.sql":
        "0e8ec5a93f6a0d5de280bfef55f23ab150d5ccf963a96f79f8296eb4aef6de87",
      "20260908190000_supersede_expired_discount_jons_refresh_plans.sql":
        "e6520b5d6c688913c33b1016e018d5a09281700a15d3a4d57e0e551fb779194f",
      "20260908200000_serialize_shared_refresh_and_close_partial_jons.sql":
        "0bb7c151f5458302ff4f560d6ffa9f75db494f199343b3a4a385e3eff478e3c5",
      "20260908210000_reuse_atomic_price_history_and_close_jons_retry.sql":
        "f94b4218264c5b321d682f07361b51a0915f5e469915bb351d98bf2f9d35c4b9",
      "20260919113000_supersede_interrupted_jons_refresh.sql":
        "4f3cf75333c9ffa83e660d1851f7cf308edcec3c850d5b88a27d43db8e3db676",
      "20260919120000_supersede_interrupted_10reps_refresh.sql":
        "61eb2057f6f0b83cb690ef30b0e2b4bad842b612d585709ae716478b59a188f0",
      "20260919193000_extend_sequential_refresh_window.sql":
        "9ff531d9e06725a309002cdc85a3e22fddd5ee6444b39701e000445492747b97",
      "20260919200000_extend_10reps_simply_refresh_window.sql":
        "acb3757d3271619a13dcb98d22c71051045f12dc942834a412473b0e4f7b75e9",
      "20260919203000_prepare_sequential_parent_approval.sql":
        "c394abc4f73be5c83c45c46f1711371883ac9cf29734ed7e81ad9b805bec54b9",
      "20260919210000_fix_sequential_parent_approver_identity.sql":
        "8e2235061b90f88a22740f654e0fd87e1a9ffddd9915194dec3ba5ece2fe1659",
      "20260919220000_allow_simply_confirmed_aggregate_price_wave.sql":
        "f8a77042ddfd8ca6cd9bc5f2e7b398ca8e352f67310eacae369f187c7577ec22",
      "20260919223000_apply_simply_confirmed_aggregate_guard.sql":
        "25b48c34d4a17bc7de615c959b3edbfe0e7bd547a4a099dbdca8dd9b4c75cd18",
      "20260922122000_extend_three_dedicated_refresh_windows.sql":
        "1bb146541823a3d36d5b832ea093b1180406f40a892e3b3697a5ccc5f090081b",
      "20260922140000_extend_three_sequential_parent_approvals.sql":
        "600ef1fa27f907fdaf9836916edbd429f531319e45f06fa065f37d375187dd8c",
      "20260922141000_supersede_three_failed_refresh_plans.sql":
        "6557383d44534eca07935b846a6435e56925f6ecf105327e7350763888051204",
      "20260924100000_add_transactional_retailer_control_state_interface.sql":
        "cfd7a93cb20845832b696183f5eb8a500f0474b4173829b85f6ac6bc73d4baaa",
      "20260925100000_add_ra004_staging_preflight_metadata_interface.sql":
        "9d6c1ea4df0bd86f84a4cb779a0824922f4e9bcc91681b734d5d18465a9e91be",
      "20260926100000_create_ra004_staging_10reps_retailer.sql":
        "2948af2c348ebf7cca56b2f46966a393ad022bd4cbfef0876ac9bc899a92ba0e",
      "20260926110000_add_ra004_staging_interface_compatibility.sql":
        "22b7102641d3aabee86f91d4b07185eb7e6cbed3a017ef8da0499fa2c9dfad7f",
      "20260927100000_reissue_transactional_retailer_control_state_interface.sql":
        "699c911289e6b1eccd04ca778e8d26a36cbc2caf57b426eaede7b359991b2977",
      "20260927101000_reissue_ra004_staging_preflight_metadata_interface.sql":
        "6d1e3512792884cf0696e36d4c54f78d9d85e3e68b32cdd475a885f6138dc2f4",
      "20260927102000_correct_ra004_staging_preflight_ledger_contract.sql":
        "25f70527d18113a2282ebcdb1626b8052f7774f3f7f6ee1dbe69e1cd17864b93",
      "20260927103000_consolidate_ra004_supabase_ownership_interfaces.sql":
        "a240a263d7e88084171a73317db9e19f0e2c69c9b71ca84dbe788b624a22c9c4",
      "20260928100000_diagnose_ra004_preflight_acl_rls.sql":
        "58aa82b328b9bb77c09b9975892042027a493254add99fb2e1dcf045303c0b0d",
      "20260928101000_align_ra004_control_export_provider_identity.sql":
        "4454cebd1e462a20d4a612d253025c013b5c8276a4d51aa4e43016a7f248fc91",
      "20260929133000_extend_expired_sequential_plan_close.sql":
        "b0a4cac2d9c30989f00570bf1c63036daf190fffbcc7b08b17c616761bc6a380",
      "20261004120000_add_central_control_plan_readback.sql":
        "cdcad9de57122fd4a78b8fd3cdad4ba19558e7981861c585e2e4fdeef816a3d8",
      "20261006120000_extend_partial_sequential_plan_close.sql":
        "cecf5e78e058adeb32d088ea9e4ef2eb9442c24be535bd8eb026a9516bcf9fe0",
      "20261006170000_add_automation_review_owner_decision_validation.sql":
        "7f2261b3837fa943adc85e83464143084655956c033e864a7da6552459380f99",
      "20261006190000_add_automation_review_verified_postflight_recovery.sql":
        "1f4182a456916c1a8b3c19be89cb46c870d92b4060a2a9c4fbd62291b538f7d8",
      "20261008100000_align_shared_stable_oos_validation.sql":
        "500a02c99919a540e0d34485b94828f255de3e24fc9e78de9f59d94e19d36085",
      "20261009100000_align_shared_sequential_child_capacity.sql":
        "97af9483d3f306a72822de982f18eb9def83f510e12b4d5748ac103782270a4f",
      "20261017131000_add_environment_safe_reviewed_catalogue_bounded_state.sql":
        "255190dafd76732dc67f8c98f6acbd3e4707f0492c633dc4c4b9aae1eeaa7dc6",
      "20261018121000_add_environment_safe_reviewed_catalogue_v3_boundary.sql":
        "30c563420ed0bcb02e4d38b2ec74dc997bff16df52cb07991557aa53e6adb279",
      "20261018191000_fix_environment_safe_reviewed_v3_apply_option_roles.sql":
        "2813af060d0cc09a987f8df5c208383971439db716cdf1cf19fc7ace74da9d76",
      "20261021190000_correct_ghost_lifestyle_energy_drink_metadata.sql":
        "74f3b7bd5baf337bceece57f40b19dd57435f074dc65528ba7c8d9bd38ddb8c1",
    }),
    pending: PENDING_MIGRATIONS.STAGING,
  }),
  PRODUCTION: Object.freeze({
    environment: "PRODUCTION",
    projectRef: "aftboxmrdgyhizicfsfu",
    databaseIdentity: "supplementscout-production:aftboxmrdgyhizicfsfu",
    projectRefEnvironmentKey: "SUPPLEMENTSCOUT_PRODUCTION_PROJECT_REF",
    databaseUrlEnvironmentKey: "SUPPLEMENTSCOUT_PRODUCTION_OWNER_DATABASE_URL",
    requiredDatabaseUser: "postgres",
    ledgerCount: 290,
    ledgerFingerprint:
      "c52b037e0d79938d4f2370223624ea2f36d3feb21f10bd1bc81f142818094eec",
    appliedExcluded: APPLIED_EXCLUSIONS.PRODUCTION,
    excluded: Object.freeze({
      "20261219093000_unify_reviewed_v3_sellable_dimensions.sql": "8d8457b4031a801daf1e1ea49de0dc4d601390b50ec2471886645f279cd7dd7c",
      "20261219081000_align_staging_reviewed_v3_sachet_count.sql": "84838f7bc60de671ae0934eb2195c8a0589b0e1a32fa525f5fd0ad2bd3d83f9a",
      "20261219074000_align_staging_reviewed_v3_per_item_pack_size.sql": "f9a1cab1e5c38773edd680cfa0f590bda5db3a7e8981c6635807071577f9db51",
      "20261218205000_align_staging_reviewed_v3_mass_servings.sql": "31ad0e34b3bba626eed81baa6b96b6286886601d1a37fc80743b0ab80793016e",
      "20261218182500_align_staging_reviewed_v3_container_count.sql": "fd72f818f788a55dcf2d2d07a7a6d5f42a3936a6e66f549b8c454ced0ebfaa79",
      "20261216103000_restore_staging_mixed_batch_executor_target.sql": "bffdcfc805a050ab54454d1ff712aecac67c8119573af956c9427cf70349b8f0",
      "20261209120000_project_reviewed_v3_existing_physical_size.sql": "45479a59b91d9f0830f90dd4c551e69071bb6c595d2484e9430bd2f5db0e6afd",
      "20261109100000_add_owner_catalogue_withdrawal_lifecycle.sql":
        "a9cb6d18c60dda40dbc10322e23971f929e929a4344761e8f97328677b04e29b",
      "20261031120000_add_verified_automation_review_stock_transition_reader.sql":
        "9d1f9c004d58926101c4adc60e7515d8040bc9b6102213180538113e1c925608",
      "20261030120000_create_sealed_artifacts_registry.sql":
        "23ebd020e712074719f7e2a35930ec061f1d7e019b35a3e302e7b8e5f8a676cc",
      "20261028210000_add_reviewed_product_pack_correction.sql":
        "37322f9172aeb841a8d4ce2e2594cb057929346e9e0041838d6c14f3c950df7e",
      "20261009120000_add_compact_other_retailer_fingerprint.sql":
        "b365d247777650aba6333399d4173ecb369d85a1465074bb6961c23b94f2ac84",
      "20261008200000_consolidate_shared_executor_state_reads.sql":
        "a4701b3b94573e453a359f228e0914405d58f338b82d7b5f7158fc5cec385826",
      "20260717120000_create_retailer_catalogue_control_ledger.sql":
        "df8539d1b63cdd37ac58fce40c1bd7fc6165982294b1554ed1f2945a62988270",
      "20260717130000_add_local_retailer_catalogue_child_executor.sql":
        "50965e74cd78f7aa7bcc99dea739123833b7904cf0e13507f48ea08d9cc9643c",
      "20260717140000_add_staging_retailer_catalogue_executor.sql":
        "6dbdc5c2912c9c04a8c24e7905b7c705711c2f1b68b2eff51fab85e132f56512",
      "20260718150000_add_verified_no_change_offer_refresh.sql":
        "9c97854bc8469e1ba376e25803a4c82c81de69c701df6e65870bb0fafefd97e2",
      "20260718160000_add_retailer_offer_mixed_batch_executor.sql":
        "29098f16a10e0aaab2e1fdca1dadf33791ad470e3bfe0cc46bd7b24e60b0f7d1",
      "20260718170000_add_read_only_mixed_batch_validator.sql":
        "09ece7d68328ee7e383375f6d13f55933e7c18be88137fa0108046d69f121510",
      "20260719090000_add_expired_retailer_offer_sync_approval_close.sql":
        "978ee878cbdc93ec4ef942a30aa51da4ae40c8400bceec2ba07a641d3ca72893",
      "20260924100000_add_transactional_retailer_control_state_interface.sql":
        "cfd7a93cb20845832b696183f5eb8a500f0474b4173829b85f6ac6bc73d4baaa",
      "20260925100000_add_ra004_staging_preflight_metadata_interface.sql":
        "9d6c1ea4df0bd86f84a4cb779a0824922f4e9bcc91681b734d5d18465a9e91be",
      "20260926100000_create_ra004_staging_10reps_retailer.sql":
        "2948af2c348ebf7cca56b2f46966a393ad022bd4cbfef0876ac9bc899a92ba0e",
      "20260926110000_add_ra004_staging_interface_compatibility.sql":
        "22b7102641d3aabee86f91d4b07185eb7e6cbed3a017ef8da0499fa2c9dfad7f",
      "20260927100000_reissue_transactional_retailer_control_state_interface.sql":
        "699c911289e6b1eccd04ca778e8d26a36cbc2caf57b426eaede7b359991b2977",
      "20260927101000_reissue_ra004_staging_preflight_metadata_interface.sql":
        "6d1e3512792884cf0696e36d4c54f78d9d85e3e68b32cdd475a885f6138dc2f4",
      "20260927102000_correct_ra004_staging_preflight_ledger_contract.sql":
        "25f70527d18113a2282ebcdb1626b8052f7774f3f7f6ee1dbe69e1cd17864b93",
      "20260927103000_consolidate_ra004_supabase_ownership_interfaces.sql":
        "a240a263d7e88084171a73317db9e19f0e2c69c9b71ca84dbe788b624a22c9c4",
      "20260928100000_diagnose_ra004_preflight_acl_rls.sql":
        "58aa82b328b9bb77c09b9975892042027a493254add99fb2e1dcf045303c0b0d",
      "20260928101000_align_ra004_control_export_provider_identity.sql":
        "4454cebd1e462a20d4a612d253025c013b5c8276a4d51aa4e43016a7f248fc91",
      "20260929133000_extend_expired_sequential_plan_close.sql":
        "b0a4cac2d9c30989f00570bf1c63036daf190fffbcc7b08b17c616761bc6a380",
      "20261004120000_add_central_control_plan_readback.sql":
        "cdcad9de57122fd4a78b8fd3cdad4ba19558e7981861c585e2e4fdeef816a3d8",
      "20261006120000_extend_partial_sequential_plan_close.sql":
        "cecf5e78e058adeb32d088ea9e4ef2eb9442c24be535bd8eb026a9516bcf9fe0",
      "20261006190000_add_automation_review_verified_postflight_recovery.sql":
        "1f4182a456916c1a8b3c19be89cb46c870d92b4060a2a9c4fbd62291b538f7d8",
      "20261008140000_add_active_retailer_parent_inventory.sql":
        "6499f29df0c33311d6810fd33293d1de72d4de3e92b75b3e9027e67a46e317e6",
      "20261017130000_add_reviewed_catalogue_bounded_state.sql":
        "b87256d9cbd4bb6e7533961ea2000af51b268fc0b3239926ce5e992d98480654",
      "20261018120000_add_reviewed_catalogue_v3_boundary.sql":
        "28e6ae565780e86cebe6f0aed487af79c56903f370d12b7d09a9aa7389c7dc10",
      "20261018190000_fix_reviewed_catalogue_v3_apply_option_roles.sql":
        "566114c4a2d312dece3618dc0dd0f54f08186d29921ce38928032417485376a1",
    }),
    pending: PENDING_MIGRATIONS.PRODUCTION,
  }),
});

function invariant(value, message) {
  if (!value) throw new Error(message);
}

function ledgerRowsFingerprint(rows, options = {}) {
  return canonicalLedgerFingerprint(rows, {
    contractVersion: options.contractVersion ?? RA004_LEDGER_FINGERPRINT_VERSION,
    targetEnvironment: options.targetEnvironment,
  });
}

function validateActivationManifest(contract, manifest, sourceDir = DEFAULT_SOURCE_DIR) {
  invariant(contract.environment === "STAGING", "activation manifest is staging-only");
  const fixtureActivation = manifest?.schema_version === RA004_FIXTURE_ACTIVATION_SCHEMA;
  const forwardActivation = manifest?.schema_version === RA004_FORWARD_ACTIVATION_SCHEMA;
  const correctedActivation = manifest?.schema_version === RA004_CORRECTED_ACTIVATION_SCHEMA;
  const finalActivation = manifest?.schema_version === RA004_FINAL_ACTIVATION_SCHEMA;
  const consolidatedActivation = manifest?.schema_version === RA004_CONSOLIDATED_ACTIVATION_SCHEMA;
  const aclActivation = manifest?.schema_version === RA004_ACL_ACTIVATION_SCHEMA;
  const aclReactivation = manifest?.schema_version === RA004_ACL_REACTIVATION_SCHEMA;
  const providerIdentityActivation = manifest?.schema_version === RA004_PROVIDER_IDENTITY_ACTIVATION_SCHEMA;
  invariant(
    fixtureActivation || forwardActivation || correctedActivation || finalActivation || consolidatedActivation || aclActivation || aclReactivation
      || providerIdentityActivation
      || manifest?.schema_version === RA004_ACTIVATION_SCHEMA,
    "activation manifest schema mismatch",
  );
  invariant(manifest?.status === "OWNER_AUTHORIZED_PREPARED_NOT_EXECUTED", "activation manifest status mismatch");
  invariant(manifest?.task_id === "RA-004", "activation manifest task mismatch");
  const expectedActivationId = fixtureActivation
    ? RA004_FIXTURE_ACTIVATION_ID
    : providerIdentityActivation
      ? RA004_PROVIDER_IDENTITY_ACTIVATION_ID
    : aclReactivation
      ? RA004_ACL_REACTIVATION_ID
    : aclActivation
      ? RA004_ACL_ACTIVATION_ID
    : consolidatedActivation
      ? RA004_CONSOLIDATED_ACTIVATION_ID
    : finalActivation
      ? RA004_FINAL_ACTIVATION_ID
    : correctedActivation
      ? RA004_CORRECTED_ACTIVATION_ID
    : forwardActivation
      ? RA004_FORWARD_ACTIVATION_ID
      : RA004_ACTIVATION_ID;
  const expectedBaseline = fixtureActivation
    ? RA004_FIXTURE_ACTIVATION_BASELINE
    : providerIdentityActivation
      ? RA004_PROVIDER_IDENTITY_ACTIVATION_BASELINE
    : aclReactivation
      ? RA004_ACL_REACTIVATION_BASELINE
    : aclActivation
      ? RA004_ACL_ACTIVATION_BASELINE
    : consolidatedActivation
      ? RA004_CONSOLIDATED_ACTIVATION_BASELINE
    : finalActivation
      ? RA004_FINAL_ACTIVATION_BASELINE
    : correctedActivation
      ? RA004_CORRECTED_ACTIVATION_BASELINE
    : forwardActivation
      ? RA004_FORWARD_ACTIVATION_BASELINE
      : RA004_ACTIVATION_BASELINE;
  const expectedMigrations = fixtureActivation
    ? [RA004_FIXTURE_MIGRATION]
    : providerIdentityActivation
      ? RA004_PROVIDER_IDENTITY_ACTIVATION_MIGRATIONS
    : aclReactivation
      ? RA004_ACL_ACTIVATION_MIGRATIONS
    : aclActivation
      ? RA004_ACL_ACTIVATION_MIGRATIONS
    : consolidatedActivation
      ? RA004_CONSOLIDATED_ACTIVATION_MIGRATIONS
    : finalActivation
      ? RA004_FINAL_ACTIVATION_MIGRATIONS
    : correctedActivation
      ? RA004_CORRECTED_ACTIVATION_MIGRATIONS
    : forwardActivation
      ? RA004_FORWARD_ACTIVATION_MIGRATIONS
      : RA004_ACTIVATION_MIGRATIONS;
  invariant(manifest?.activation_id === expectedActivationId, "activation ID mismatch");
  invariant(manifest?.baseline_sha === expectedBaseline, "activation baseline mismatch");
  invariant(manifest?.target?.environment === "STAGING", "activation environment mismatch");
  invariant(manifest?.target?.project_ref === contract.projectRef, "activation project ref mismatch");
  invariant(manifest?.target?.parent_project_ref === "aftboxmrdgyhizicfsfu", "activation parent project mismatch");
  invariant(manifest?.target?.persistent_branch === true, "activation requires a persistent branch");
  invariant(manifest?.production?.authorized === false, "activation must not authorize production");
  invariant(manifest?.production?.selector_unchanged === true, "production selector must remain unchanged");
  invariant(manifest?.apply?.maximum_attempts === 1 && manifest?.apply?.automatic_retry === false,
    "activation must be one-shot without retry");
  if (fixtureActivation) {
    invariant(manifest?.apply?.manual_retry === false, "fixture activation must forbid manual retry");
    invariant(manifest?.canary?.authorized === false && manifest?.canary?.retry_authorized === false,
      "fixture activation must not authorize canary");
    invariant(
      manifest?.pre_activation_ledger?.count === RA004_FIXTURE_PRE_ACTIVATION_LEDGER_COUNT
        && manifest?.pre_activation_ledger?.fingerprint === RA004_FIXTURE_PRE_ACTIVATION_LEDGER_FINGERPRINT,
      "fixture pre-activation ledger mismatch",
    );
    invariant(
      manifest?.post_activation_ledger?.count === RA004_ACTIVATION_PRE_LEDGER_COUNT
        && manifest?.post_activation_ledger?.fingerprint === RA004_ACTIVATION_PRE_LEDGER_FINGERPRINT,
      "fixture post-activation ledger mismatch",
    );
  } else if (providerIdentityActivation) {
    invariant(
      manifest?.pre_activation_ledger?.count === 98
        && manifest?.pre_activation_ledger?.fingerprint === "b4e72276ba2570d2da9957c53b6c209a3799087570302af92b295467a1d4e307"
        && manifest?.pre_activation_ledger?.last_version === "20260928100000"
        && manifest?.pre_activation_ledger?.last_name === "diagnose_ra004_preflight_acl_rls",
      "provider identity activation pre-ledger mismatch",
    );
    invariant(
      manifest?.post_activation_ledger?.count === 99
        && manifest?.post_activation_ledger?.fingerprint === "a6e7693f964925554e807602752e4630d14f537a1d9de4fe82f8433d30c307cc"
        && manifest?.post_activation_ledger?.last_version === "20260928101000"
        && manifest?.post_activation_ledger?.last_name === "align_ra004_control_export_provider_identity",
      "provider identity activation post-ledger mismatch",
    );
    invariant(manifest?.apply?.maximum_attempts === 1
      && manifest?.apply?.automatic_retry === false
      && manifest?.apply?.manual_retry === false
      && manifest?.apply?.include_all === false
      && manifest?.apply?.selected_pending_count === 1,
    "provider identity activation must select one migration without retry or include-all");
    invariant(manifest?.preflight?.maximum_attempts === 1
      && manifest?.canary?.maximum_attempts === 1
      && manifest?.canary?.requires_preflight_pass === true,
    "provider identity activation read attempts mismatch");
    invariant(manifest?.evidence_store?.session_required_before_migration === true
      && manifest?.evidence_store?.authentication_attempts === 1,
    "provider identity activation evidence store gate mismatch");
    invariant(manifest?.execution?.started === false
      && manifest?.execution?.migration_attempt_count === 0
      && manifest?.execution?.preflight_attempt_count === 0
      && manifest?.execution?.canary_attempt_count === 0
      && manifest?.execution?.closed === false
      && manifest?.execution?.retry_authorized === false
      && manifest?.execution?.replayable === false,
    "provider identity activation execution state mismatch");
  } else if (aclActivation || aclReactivation) {
    invariant(
      manifest?.pre_activation_ledger?.count === 97
        && manifest?.pre_activation_ledger?.fingerprint === "bbfc25a25826ebfd4901941099903921e1f5adeb9d952eb6aa93c64939e3849c"
        && manifest?.pre_activation_ledger?.last_version === "20260927103000",
      "ACL activation pre-ledger mismatch",
    );
    invariant(
      manifest?.post_activation_ledger?.count === 98
        && manifest?.post_activation_ledger?.fingerprint === "b4e72276ba2570d2da9957c53b6c209a3799087570302af92b295467a1d4e307"
        && manifest?.post_activation_ledger?.last_version === "20260928100000",
      "ACL activation post-ledger mismatch",
    );
    invariant(manifest?.apply?.manual_retry === false && manifest?.apply?.include_all === false
      && manifest?.apply?.selected_pending_count === 1,
    "ACL activation must select one migration without retry or include-all");
    invariant(manifest?.preflight?.maximum_attempts === 1
      && manifest?.canary?.maximum_attempts === 1
      && manifest?.canary?.requires_preflight_pass === true,
    "ACL activation read attempts mismatch");
    if (aclReactivation) {
      invariant(manifest?.evidence_store?.session_required_before_migration === true
        && manifest?.evidence_store?.authentication_attempts === 1,
      "ACL reactivation evidence store gate mismatch");
    }
  } else if (consolidatedActivation) {
    invariant(
      manifest?.pre_activation_ledger?.count === RA004_CONSOLIDATED_ACTIVATION_PRE_LEDGER_COUNT
        && manifest?.pre_activation_ledger?.fingerprint === RA004_CONSOLIDATED_ACTIVATION_PRE_LEDGER_FINGERPRINT
        && manifest?.pre_activation_ledger?.last_version === "20260926110000"
        && manifest?.pre_activation_ledger?.last_name === "add_ra004_staging_interface_compatibility",
      "consolidated activation pre-ledger mismatch",
    );
    invariant(
      manifest?.post_activation_ledger?.count === 97
        && manifest?.post_activation_ledger?.last_version === "20260927103000"
        && manifest?.post_activation_ledger?.last_name === "consolidate_ra004_supabase_ownership_interfaces"
        && manifest?.post_activation_ledger?.fingerprint === "DERIVED_FROM_VERIFIED_READBACK",
      "consolidated activation post-ledger contract mismatch",
    );
    const fingerprintPayload = { ...manifest };
    delete fingerprintPayload.manifest_fingerprint;
    invariant(manifest?.manifest_fingerprint === RA004_CONSOLIDATED_ACTIVATION_FINGERPRINT
      && stableJsonSha256(fingerprintPayload) === RA004_CONSOLIDATED_ACTIVATION_FINGERPRINT,
    "consolidated activation manifest fingerprint mismatch");
    invariant(manifest?.apply?.maximum_attempts === 1
      && manifest?.apply?.automatic_retry === false
      && manifest?.apply?.manual_retry === false
      && manifest?.apply?.include_all === false
      && manifest?.apply?.selected_pending_count === 1,
    "consolidated activation must be one-shot without include-all");
    invariant(manifest?.preflight?.maximum_attempts === 1
      && manifest?.canary?.maximum_attempts === 1
      && manifest?.canary?.requires_preflight_pass === true,
    "consolidated activation read attempts mismatch");
    invariant(manifest?.old_migrations?.selected === false
      && manifest?.compatibility_migration?.already_applied === true
      && manifest?.compatibility_migration?.selected === false,
    "consolidated activation must not replay historical migrations");
  } else {
    invariant(
      manifest?.pre_activation_ledger?.count === RA004_ACTIVATION_PRE_LEDGER_COUNT
        && manifest?.pre_activation_ledger?.fingerprint === RA004_ACTIVATION_PRE_LEDGER_FINGERPRINT,
      "interface pre-activation ledger mismatch",
    );
    invariant(
      manifest?.post_activation_ledger?.count === (correctedActivation || finalActivation
        ? RA004_CORRECTED_ACTIVATION_POST_LEDGER_COUNT
        : RA004_ACTIVATION_POST_LEDGER_COUNT)
        && manifest?.post_activation_ledger?.fingerprint === (correctedActivation || finalActivation
          ? RA004_CORRECTED_ACTIVATION_POST_LEDGER_FINGERPRINT
          : forwardActivation
            ? RA004_FORWARD_ACTIVATION_POST_LEDGER_FINGERPRINT
            : RA004_ACTIVATION_POST_LEDGER_FINGERPRINT),
      "interface post-activation ledger mismatch",
    );
    if (forwardActivation || correctedActivation || finalActivation) {
      const fingerprintPayload = { ...manifest };
      delete fingerprintPayload.manifest_fingerprint;
      const expectedFingerprint = finalActivation
        ? RA004_FINAL_ACTIVATION_FINGERPRINT
        : correctedActivation
          ? RA004_CORRECTED_ACTIVATION_FINGERPRINT
        : RA004_FORWARD_ACTIVATION_FINGERPRINT;
      invariant(manifest?.manifest_fingerprint === expectedFingerprint
        && stableJsonSha256(fingerprintPayload) === expectedFingerprint,
      "forward activation manifest fingerprint mismatch");
      invariant(manifest?.apply?.manual_retry === false && manifest?.apply?.include_all === false,
        "forward activation must forbid manual retry and include-all");
      invariant(manifest?.preflight?.maximum_attempts === 1,
        "forward activation must authorize exactly one preflight");
      invariant(manifest?.canary?.maximum_attempts === 1 && manifest?.canary?.requires_preflight_pass === true,
        "forward activation canary must be single and preflight-gated");
      invariant(manifest?.old_migrations?.selected === false,
        "superseded migrations must remain unselected");
      if (correctedActivation || finalActivation) {
        invariant(manifest.old_migrations.filenames.includes(
          "20260927101000_reissue_ra004_staging_preflight_metadata_interface.sql",
        ), "defective preflight migration must remain unselected");
        invariant(manifest?.dependency_contract?.count === 30
          && manifest?.dependency_contract?.requires_zero_drift === true,
        "corrected activation dependency contract mismatch");
      }
    }
  }
  invariant(Array.isArray(manifest?.migrations), "activation migrations are required");
  invariant(manifest.migrations.length === expectedMigrations.length,
    "activation migration count mismatch");

  const filenames = manifest.migrations.map((entry) => entry?.filename);
  invariant(
    filenames.every((filename, index) => filename === expectedMigrations[index]),
    "activation migration order mismatch",
  );
  for (const entry of manifest.migrations) {
    const expected = contract.excluded[entry.filename];
    invariant(expected && entry.sha256 === expected, `activation SHA-256 mismatch: ${entry.filename}`);
    invariant(sha256File(path.join(sourceDir, entry.filename)) === expected,
      `activation source SHA-256 mismatch: ${entry.filename}`);
  }
  const deferred = manifest?.deferred_pending_migrations;
  invariant(Array.isArray(deferred) && deferred.length === RA004_HISTORICAL_DEFERRED_MIGRATIONS.length,
    "activation deferred migration count mismatch");
  invariant(
    deferred.every((entry, index) =>
      entry?.filename === RA004_HISTORICAL_DEFERRED_MIGRATIONS[index].filename
        && entry?.sha256 === RA004_HISTORICAL_DEFERRED_MIGRATIONS[index].sha256),
    "activation deferred migration set mismatch",
  );
  return filenames;
}

function selectorContract(environment) {
  const contract = CONTRACTS[environment];
  invariant(contract, `unsupported selector environment ${environment}`);
  const sharedExclusions = excludedMigrationIds(environment);
  const contractExclusions = new Set(
    Object.keys(contract.excluded).map(migrationIdentifier),
  );
  invariant(
    sharedExclusions.size === contractExclusions.size &&
      [...sharedExclusions].every((identifier) => contractExclusions.has(identifier)),
    `${environment} selector exclusions differ from the shared migration policy`,
  );
  return contract;
}

function ledgerIdentifier(row) {
  invariant(
    row &&
      /^\d{14}$/.test(String(row.version)) &&
      /^[a-z0-9_]+$/.test(String(row.name)),
    "invalid remote migration ledger row",
  );
  return `${row.version}_${row.name}`;
}

function validateDatabaseOwner(contract, identity) {
  invariant(
    identity?.current_user === contract.requiredDatabaseUser,
    `${contract.environment} selector requires database owner ${contract.requiredDatabaseUser}`,
  );
}

function validateSelection({
  environment,
  projectRef,
  databaseTarget,
  remoteLedger,
  sourceDir = DEFAULT_SOURCE_DIR,
  activationManifest = null,
}) {
  const contract = selectorContract(environment);
  invariant(projectRef === contract.projectRef, "selector project ref mismatch");
  invariant(databaseTarget?.target_environment === environment, "database target environment mismatch");
  invariant(databaseTarget?.project_ref === contract.projectRef, "database target project ref mismatch");
  invariant(
    databaseTarget?.database_identity === contract.databaseIdentity,
    "database target identity mismatch",
  );
  invariant(Array.isArray(remoteLedger), "remote migration ledger is required");
  invariant(fs.statSync(sourceDir).isDirectory(), "migration source directory is missing");

  const allFiles = fs
    .readdirSync(sourceDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".sql"))
    .map((entry) => entry.name)
    .sort();
  invariant(
    allFiles.every((filename) => MIGRATION_FILE.test(filename)),
    "unexpected SQL file in migration source directory",
  );

  for (const [filename, expected] of Object.entries(contract.excluded)) {
    const file = path.join(sourceDir, filename);
    invariant(fs.existsSync(file), `excluded migration is missing: ${filename}`);
    const actual = sha256File(file);
    invariant(SHA256.test(actual) && actual === expected, `excluded migration SHA-256 mismatch: ${filename}`);
  }
  const pendingHashes = {};
  for (const pending of contract.pending) {
    const pendingFile = path.join(sourceDir, pending.filename);
    invariant(fs.existsSync(pendingFile), `expected pending migration is missing: ${pending.filename}`);
    const pendingHash = sha256File(pendingFile);
    invariant(
      SHA256.test(pendingHash) && pendingHash === pending.sha256,
      `pending migration SHA-256 mismatch: ${pending.filename}`,
    );
    pendingHashes[pending.filename] = pendingHash;
  }

  const excluded = excludedMigrationIds(environment);
  const appliedExcluded = new Set(contract.appliedExcluded || []);
  const defaultSelectedFiles = allFiles.filter(
    (filename) => !excluded.has(migrationIdentifier(filename)) || appliedExcluded.has(filename),
  );
  invariant(
    allFiles.length - defaultSelectedFiles.length === excluded.size - appliedExcluded.size,
    "selector excluded an unexpected number of migrations",
  );

  const activatedFiles = activationManifest
    ? validateActivationManifest(contract, activationManifest, sourceDir)
    : [];
  const admissibleFiles = [...defaultSelectedFiles, ...activatedFiles];
  const admissibleSet = new Set(admissibleFiles.map(migrationIdentifier));
  const remoteIdentifiers = remoteLedger.map(ledgerIdentifier);
  const fixtureActivation = activationManifest?.schema_version === RA004_FIXTURE_ACTIVATION_SCHEMA;
  const providerIdentityActivation = activationManifest?.schema_version === RA004_PROVIDER_IDENTITY_ACTIVATION_SCHEMA;
  const expectedLedgerCount = activationManifest
    ? fixtureActivation
      ? RA004_FIXTURE_PRE_ACTIVATION_LEDGER_COUNT
      : providerIdentityActivation
        ? activationManifest.pre_activation_ledger.count
      : activationManifest.schema_version === RA004_ACL_ACTIVATION_SCHEMA
        || activationManifest.schema_version === RA004_ACL_REACTIVATION_SCHEMA
        ? activationManifest.pre_activation_ledger.count
      : activationManifest.schema_version === RA004_CONSOLIDATED_ACTIVATION_SCHEMA
        ? RA004_CONSOLIDATED_ACTIVATION_PRE_LEDGER_COUNT
      : RA004_ACTIVATION_PRE_LEDGER_COUNT
    : contract.ledgerCount;
  const expectedLedgerFingerprint = activationManifest
    ? fixtureActivation
      ? RA004_FIXTURE_PRE_ACTIVATION_CANONICAL_LEDGER_FINGERPRINT
      : providerIdentityActivation
        ? activationManifest.pre_activation_ledger.fingerprint
      : activationManifest.schema_version === RA004_ACL_ACTIVATION_SCHEMA
        || activationManifest.schema_version === RA004_ACL_REACTIVATION_SCHEMA
        ? activationManifest.pre_activation_ledger.fingerprint
      : activationManifest.schema_version === RA004_CONSOLIDATED_ACTIVATION_SCHEMA
        ? RA004_CONSOLIDATED_ACTIVATION_PRE_CANONICAL_LEDGER_FINGERPRINT
      : RA004_ACTIVATION_PRE_CANONICAL_LEDGER_FINGERPRINT
    : contract.ledgerFingerprint;
  invariant(remoteLedger.length === expectedLedgerCount, "remote ledger count mismatch");
  invariant(
    new Set(remoteIdentifiers).size === remoteIdentifiers.length,
    "duplicate remote migration ledger identifier",
  );
  const remoteOnly = remoteIdentifiers.filter((identifier) => !admissibleSet.has(identifier));
  invariant(remoteOnly.length === 0, `remote-only migrations: ${remoteOnly.join(",")}`);

  const remoteSet = new Set(remoteIdentifiers);
  const selectedFiles = activationManifest
    ? allFiles.filter((filename) =>
      remoteSet.has(migrationIdentifier(filename)) || activatedFiles.includes(filename))
    : defaultSelectedFiles;
  const selectedIdentifiers = selectedFiles.map(migrationIdentifier);
  const pending = selectedIdentifiers.filter((identifier) => !remoteSet.has(identifier));
  const expectedPending = (activationManifest ? activatedFiles : contract.pending.map(({ filename }) => filename))
    .map(migrationIdentifier);
  invariant(
    pending.length === expectedPending.length,
    `pending migration count mismatch: ${pending.join(",")}`,
  );
  invariant(
    pending.every((identifier, index) => identifier === expectedPending[index]),
    `unexpected local migration sequence: ${pending.join(",")}`,
  );
  const ledgerFingerprint = ledgerRowsFingerprint(remoteLedger, { targetEnvironment: contract.environment });
  invariant(
    ledgerFingerprint === expectedLedgerFingerprint,
    "remote ledger fingerprint mismatch",
  );

  const pendingFiles = activationManifest
    ? activatedFiles
    : contract.pending.map(({ filename }) => filename);
  const selectedPendingHashes = activationManifest
    ? Object.fromEntries(activatedFiles.map((filename) => [filename, contract.excluded[filename]]))
    : pendingHashes;
  const singlePending = pendingFiles.length === 1;
  return {
    result: "PASS",
    environment,
    project_ref: projectRef,
    database_target: databaseTarget,
    ledger_count: remoteLedger.length,
    ledger_fingerprint: ledgerFingerprint,
    activation_schema: activationManifest ? activationManifest.schema_version : null,
    activation_id: activationManifest?.activation_id || null,
    excluded_files: activationManifest
      ? allFiles.filter((filename) => !selectedFiles.includes(filename))
      : Object.keys(contract.excluded),
    selected_files: selectedFiles,
    remote_only: [],
    unexpected_local: [],
    pending: expectedPending,
    pending_files: pendingFiles,
    pending_sha256s: selectedPendingHashes,
    pending_file: singlePending ? pendingFiles[0] : null,
    pending_sha256: singlePending ? selectedPendingHashes[pendingFiles[0]] : null,
  };
}

function assertWithin(allowedRoot, target) {
  const root = path.resolve(allowedRoot);
  const resolved = path.resolve(target);
  invariant(resolved !== root, "workdir cannot equal its allowed root");
  invariant(
    resolved.startsWith(`${root}${path.sep}`),
    "workdir must remain inside its allowed root",
  );
  return resolved;
}

function materializeSelectedWorkdir({
  selection,
  sourceDir = DEFAULT_SOURCE_DIR,
  configFile = DEFAULT_CONFIG_FILE,
  workdir = DEFAULT_WORKDIR,
  allowedWorkdirRoot = path.join(ROOT, "tmp"),
  copyFile = fs.copyFileSync,
}) {
  invariant(selection?.result === "PASS", "validated selection is required");
  const destination = assertWithin(allowedWorkdirRoot, workdir);
  const build = assertWithin(
    allowedWorkdirRoot,
    `${destination}.build-${crypto.randomUUID()}`,
  );
  const sourceBefore = new Map(
    fs.readdirSync(sourceDir)
      .filter((filename) => MIGRATION_FILE.test(filename))
      .map((filename) => [filename, sha256File(path.join(sourceDir, filename))]),
  );

  try {
    const supabaseDir = path.join(build, "supabase");
    const migrationsDir = path.join(supabaseDir, "migrations");
    fs.mkdirSync(migrationsDir, { recursive: true });
    copyFile(configFile, path.join(supabaseDir, "config.toml"));
    for (const filename of selection.selected_files) {
      const source = path.join(sourceDir, filename);
      const copied = path.join(migrationsDir, filename);
      copyFile(source, copied);
      invariant(sha256File(copied) === sha256File(source), `copied SQL content mismatch: ${filename}`);
    }

    for (const [filename, before] of sourceBefore) {
      invariant(
        sha256File(path.join(sourceDir, filename)) === before,
        `original migration mutated: ${filename}`,
      );
    }

    fs.writeFileSync(
      path.join(build, "selection-manifest.json"),
      `${JSON.stringify({
        schema_version: 1,
        generated_at: new Date().toISOString(),
        environment: selection.environment,
        project_ref: selection.project_ref,
        activation_schema: selection.activation_schema,
        activation_id: selection.activation_id,
        ledger_count: selection.ledger_count,
        ledger_fingerprint: selection.ledger_fingerprint,
        excluded_files: selection.excluded_files,
        pending: selection.pending,
        pending_files: selection.pending_files,
        pending_sha256s: selection.pending_sha256s,
        pending_file: selection.pending_file,
        pending_sha256: selection.pending_sha256,
        selected_file_count: selection.selected_files.length,
      }, null, 2)}\n`,
    );

    if (fs.existsSync(destination)) fs.rmSync(destination, { recursive: true });
    fs.renameSync(build, destination);
    return destination;
  } catch (error) {
    if (fs.existsSync(build)) fs.rmSync(build, { recursive: true });
    throw error;
  }
}

function loadEnvFile(file) {
  const values = {};
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (match) values[match[1]] = match[2].trim().replace(/^(['"])(.*)\1$/, "$2");
  }
  return values;
}

function loadCredentialEnvironment(options, contract, processEnvironment = process.env) {
  if (options.credentialSource === "file") return loadEnvFile(options.envFile);
  return {
    [contract.projectRefEnvironmentKey]: processEnvironment[contract.projectRefEnvironmentKey],
    [contract.databaseUrlEnvironmentKey]: processEnvironment[contract.databaseUrlEnvironmentKey],
  };
}

function parseArgs(argv) {
  const values = {};
  const allowed = new Set([
    "environment",
    "project-ref",
    "workdir",
    "env-file",
    "activation-manifest",
    "credential-source",
  ]);
  for (const argument of argv) {
    const match = argument.match(/^--([^=]+)=(.+)$/);
    invariant(match && allowed.has(match[1]) && values[match[1]] === undefined, `invalid argument ${argument}`);
    values[match[1]] = match[2];
  }
  invariant(values.environment && values["project-ref"], "--environment and --project-ref are required");
  const production = values.environment === "PRODUCTION";
  const credentialSource = values["credential-source"] || "file";
  invariant(["file", "process"].includes(credentialSource), "credential source must be file or process");
  invariant(
    !(credentialSource === "process" && values["env-file"]),
    "process credential source cannot use an environment file",
  );
  invariant(!(production && credentialSource === "process"), "process credential source is staging-only");
  invariant(!(production && values["activation-manifest"]), "activation manifest is staging-only");
  return {
    environment: values.environment,
    projectRef: values["project-ref"],
    workdir: values.workdir
      ? path.resolve(values.workdir)
      : production ? DEFAULT_PRODUCTION_WORKDIR : DEFAULT_WORKDIR,
    credentialSource,
    envFile: credentialSource === "process"
      ? null
      : values["env-file"]
        ? path.resolve(values["env-file"])
        : production ? DEFAULT_PRODUCTION_ENV_FILE : DEFAULT_ENV_FILE,
    activationManifest: values["activation-manifest"]
      ? path.resolve(values["activation-manifest"])
      : null,
  };
}

async function readRemoteState(databaseUrl) {
  const client = new Client(postgresClientConfig({
    connectionString: databaseUrl,
    applicationName: "supabase-environment-migration-selector",
    defaultReadOnly: true,
  }));
  await client.connect();
  try {
    await client.query("begin read only");
    const identity = (await client.query(`
      select current_user,current_database(),
             current_setting('transaction_read_only') read_only,
             current_setting('app.safe_update',true) safe_update
    `)).rows[0];
    invariant(identity.read_only === "on", "database transaction is not read-only");
    invariant(!identity.safe_update, "database SAFE_UPDATE must be unset");
    const databaseTarget = (await client.query(
      "select public.retailer_catalogue_actual_database_target() target",
    )).rows[0].target;
    const remoteLedger = (await client.query(`
      select version,name
      from supabase_migrations.schema_migrations
      order by version
    `)).rows;
    await client.query("rollback");
    return { identity, databaseTarget, remoteLedger };
  } finally {
    await client.end();
  }
}

async function main(argv = process.argv.slice(2)) {
  invariant(!process.env.SAFE_UPDATE, "process SAFE_UPDATE must be unset");
  const options = parseArgs(argv);
  const contract = selectorContract(options.environment);
  const env = loadCredentialEnvironment(options, contract);
  invariant(
    env[contract.projectRefEnvironmentKey] === options.projectRef,
    "credential environment project ref mismatch",
  );
  invariant(env[contract.databaseUrlEnvironmentKey], `${options.environment} database URL is missing`);
  const remote = await readRemoteState(env[contract.databaseUrlEnvironmentKey]);
  validateDatabaseOwner(contract, remote.identity);
  const activationManifest = options.activationManifest
    ? JSON.parse(fs.readFileSync(options.activationManifest, "utf8"))
    : null;
  const selection = validateSelection({
    environment: options.environment,
    projectRef: options.projectRef,
    databaseTarget: remote.databaseTarget,
    remoteLedger: remote.remoteLedger,
    activationManifest,
  });
  const workdir = materializeSelectedWorkdir({
    selection,
    workdir: options.workdir,
  });
  console.log(JSON.stringify({
    ...selection,
    selected_files: undefined,
    workdir,
    database_identity: remote.identity,
    database_writes: 0,
  }, null, 2));
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = {
  CONTRACTS,
  ledgerIdentifier,
  ledgerRowsFingerprint,
  RA004_LEDGER_FINGERPRINT_VERSION,
  loadCredentialEnvironment,
  materializeSelectedWorkdir,
  parseArgs,
  readRemoteState,
  selectorContract,
  sha256File,
  validateActivationManifest,
  validateDatabaseOwner,
  validateSelection,
};
