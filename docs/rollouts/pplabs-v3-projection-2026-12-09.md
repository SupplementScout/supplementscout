# Reviewed V3 physical size projection and PPLabs staging approval

The owner accepted a three-row staging canary using existing variants. The draft changes only the private V3 legacy projection and records a staging-only release proposal. Production retailer 17 and the original 20 V2 plans stay on their existing execution path.

The old projection counted only raw size and count roles even after V3 accepted reviewed manufacturer evidence. The correction runs only for an explicit existing variant when neither raw role nor any raw size/count option key is present. It calls the existing reviewed-evidence checker, verifies that its positive size and unit equal the expected variant, and checks the evidence family against the active canonical product. It requires a dated review that follows the evidence capture and rejects future package authorisation. The projected value exists only in the legacy validator's private copy. The original envelope, plan fingerprint, raw options, approved state and mapping payload carry the original data. Creation paths and valid raw-option paths retain their existing logic.

The [forward migration](../../supabase/migrations/20261209120000_project_reviewed_v3_existing_physical_size.sql) and [rollback](../../supabase/rollbacks/20261209120000_project_reviewed_v3_existing_physical_size_rollback.sql) replace one block in the known projection body. They bind the exact staging target, function body and owner-only privileges. They reject outstanding V3 approvals and preserve function metadata. The migration is excluded from both normal selectors pending separate staging approval.

## Disposable PostgreSQL evidence

The focused regression passed the exact reviewed-size path, missing evidence, wrong weight and unit, conflicting or unresolved raw size options, a mismatched Shopify variant, a mismatched canonical family, ambiguous facts, and missing or stale review timestamps. The existing raw-option control returned the same validation result before, during and after the migration. The test exercised separated privileges, a late price-history fault with zero partial writes, successful retry of the original approval, a consumed replay returning the same offer with zero writes, and exact function-body restoration by rollback.

The three exact owner-accepted rows then passed guarded validation, approval, apply and readback on the isolated staging lineage. The test used a disposable staging retailer identity. It verified both stock states, both shipping tiers, delivered totals, direct and tracked variant URLs, unchanged raw options, one initial history row per offer, and zero duplicate writes on replay. The isolated delta was +3 mappings, +3 offers, +3 history rows and zero canonical edits. The private result SHA-256 is 1381cef9c110938ca2389fe5ac2202f018a47507f46d7a4d967551190cccc93e.

The existing production-lineage V3 suite passed, including the production-target migration refusal and the guarded new-parent cases. The atomic importer, bounded state, retailer bootstrap and URL identity PostgreSQL suites passed. Project Guardian and the existing test inventory passed. The quick gate reported 1,648 passes and the full gate 4,682 passes, each with zero failures and three existing skips.

## Pending staging approval package

| Item | Exact scope |
| --- | --- |
| Target | Existing STAGING project `hxnrsyyqffztlvcrtgbf` |
| Ledger before | 120, `31dc3e6e90dab56dd00843bef441cfba400e1d9480d2940f41b46cfff6e32277` |
| Ledger expected after | 121, `9333b901bb0ad6799cef3b89bc17d49086738fc9181e6e6cd7cee0148788da6c` |
| Forward SQL SHA-256 | `45479a59b91d9f0830f90dd4c551e69071bb6c595d2484e9430bd2f5db0e6afd` |
| Rollback SQL SHA-256 | `b32c5c5097b3316f51d0686b93a7c9d03f516bded415057b10dd1aba27dfc4b4` |
| Projection body SHA-256 | `a5a684dd4dfc5d7598b5664d224c2121c7de80a3fa757e8bca9788057fe00d90` to `e14b76c7ddeaa5d55f1c0acd29bf97368ee558af056890f80900aa48a5f61453` |
| Migration business delta | Zero catalogue, retailer, offer, history or approval rows changed |

Read-only staging preflight verified the ledger and live projection body, found zero unconsumed live V3 approvals, and independently confirmed the three target identities. The prepared staging selection overlay admits only this SQL file and defers all three unrelated pending files. It passed the existing selector and post-ledger derivation offline against the attested staging baseline. Its SHA-256 is `aea78886be9f48406282a805ebb27387ce51f41f1e1b36f2e7df4e9849c1542c` and the existing applicator confirmation for the verified one-file selection is `66d35f68007faa2f`. The overlay and read-only evidence are retained under `tmp/retailer-feeds/pplabs/staging-canary/`. The production selection contract is identical under this overlay.

The staging retailer identity bootstrap passed the guarded read-only validator. Its pending fingerprint is `7c1317bdc4c664956d0bfdde00e811bb` and expires at 14:04:20 UTC on 9 December. It proposes +1 staged retailer and zero other business changes. Revalidate or refresh it before an authorised execute. The actual staging ID comes from independent readback after bootstrap.

| Staging profile | Shopify variant | Existing staged product / variant | Shipping | Stock |
| --- | --- | --- | --- | --- |
| Paid | `60943627944270` | `742 / 795` | GBP 2.49 | In stock |
| Paid | `60943627977038` | `742 / 798` | GBP 2.49 | Out of stock |
| Free | `60943593177422` | `178 / 735` | GBP 0.00 | In stock |

After the authorised migration and bootstrap, bind the existing `staging-canary-paid-2` and `staging-canary-free-1` scopes to the actual staging retailer and revalidate the three source identities. Seal the two V3 manifests with reviewed physical-size and single-pack evidence, then obtain exact package authority under the usual clean-main and separated role controls. Postflight must confirm +3 mappings, +3 offers, +3 initial history rows and zero canonical changes. It must also verify stock, shipping, delivered totals, direct and tracked variant URLs and consumed replay returning the same result without writes. The intentional staging business writes are separate from the migration's zero delta.

The original production V2 packages do not require this staging V3 correction. V2 has its own reviewed validation and approval path, and the existing exact V2 rehearsal and production read-only check covered the 20 sealed plans. After successful live staging qualification, refresh the production source and exact V2 preflight. Obtain separate production publication approval, apply the four free-shipping rows with independent readback, then apply the 16 paid-shipping rows with their own readback. Retain the 301 candidates in their 17 batches for fresh bounded validation and separate approval after the pilot.
