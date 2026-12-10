# Reviewed variant physical counts

The canonical selection can remain “60 servings” while the exact pack has 120 capsules. The selected variant already loads its nutrition override. Store reviewed physical facts there using existing unit-count, unit-type and verified-serving names. The optional units-per-serving value requires independent evidence. Pack count and product format retain their current meanings. The product and variant identities, slugs, URLs and offer bindings retain their existing storage.

The installed owner-only nutrition function accepts the exact powder nutrition shape and rejects the count fields. The current import code rejects Shopify physical-count Size options in the ordinary size parser. The installed V2 guard expects that option to equal the structural size, and V4 compares physical unit count against the canonical display name or variant key. Those identities can legitimately describe servings. The correction separates the physical comparison from the structural comparison using the existing raw option data and count parser.

## Exact proposal

- Forward `supabase/proposals/20261210163000_reviewed_variant_physical_count.sql`, SHA-256 `ea6a26f464952a6ec4118b49b2c0a304713f71bbb889b0e846c8cf9be1438052`.
- Rollback `supabase/rollbacks/20261210163000_reviewed_variant_physical_count.sql`, SHA-256 `cb09e3665b41f6042de5642ada1f861c405d230cd069b0eaa8b95d7b83c22aed`.
- Exact lineage for the four replaced functions is enforced in both directions. The proposal remains outside active migrations while awaiting owner review. Production ledger 277 and historical staging lineage are unaffected by the draft.

The migration extends `apply_reviewed_product_variant_nutrition(jsonb,boolean)`, both internal standard-plan cores and `atomic_import_private.assert_standard_plan(jsonb)`. It adds private validation helpers with no direct API grants. The owner-only metadata function continues using its existing approval ledger and transactions. The V2 and V4 executor roles, protected approval functions, commercial policy and original validators retain their existing boundaries.

The extension permits `unit_count`, `unit_type`, optional `units_per_serving`, a separately verified `serving_count_verified` where absent, and the bounded `reviewed_physical_count` evidence object. Existing override facts must compare exactly. The reviewed manifest binds the manufacturer evidence hash and the exact set of attached mapping identities, each with a reviewed evidence hash. Fresh validation checks the canonical variant ID, name, key, dimensions and override before-state, checks each attached retailer identity and rejects any contradictory count. No serving or unit value is inferred.

The metadata operation uses the existing locked variant with an indexed lookup and bounded row locks on attached mappings. Apply updates one override per exact row and records one existing-ledger receipt for the batch. Dry run and consumed replay write zero rows. Public requests use the already loaded override. Import qualification compares the same selected row and sealed native count evidence. No new full-catalogue scans, client calls, infrastructure or running costs are expected.

Rollback restores the exact previous function hashes and grants before any reviewed metadata is applied. Once a physical-count application exists, the rollback guard requires separately reviewed data recovery. It preserves stored facts and audit receipts.

## Isolated qualification

Disposable PostgreSQL passed the full forward and rollback definition checks against the four installed function fingerprints. It passed owner-only dry run, exact metadata application, zero-write consumed replay and rejection of schema rollback after a physical-count application. The exact V2 and V4 read-only and lower apply cores accepted the 120-capsule, 60-serving selection and rejected the 60-capsule alternative. The fixture rolled both catalogue applications back and retained the original 60-serving structural identity. The standard guarded outer approvals and live selected-page qualification remain release checks.

## Release boundary

Proceed from a fresh target-specific lineage and ledger check. Promote the exact forward file into the existing one-file migration selection only under separate owner authorization. Apply independently approved metadata only after protected dry run. Verify exact selected pack presentation and the source and canonical count evidence before preparing the existing V2 or V4 publication authority. Retain the old contract for already bound refresh offers and confirm target-specific V2 and V4 wrapper qualification before any new count-based publication.
