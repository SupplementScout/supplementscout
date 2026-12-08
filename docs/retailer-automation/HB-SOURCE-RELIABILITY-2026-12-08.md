# H&B source reliability — 8 December 2026

Status: DEPLOYMENT VERIFIED; H&B RECOVERY BLOCKED by the existing25% price guard.
SQL migration276 and PR603 are released. One authorized production run was
performed; no offer, mapping, catalogue or price-history value changed.
Owner authority: 8 December source-reliability task and its replacement global
migration-compatibility instruction. Base main:716eb8a52ee3e0c968bc2db5c88d8e4f46b6ec10.
PR602 and the completed Fit House/Gladiator repairs are not reopened.

## Migration impact preflight (before writing the migration)

Native selected-migration readback: PRODUCTION CURRENT275,
fingerprint4e8510bd1bb6b710a7e2ecfb3f14a8aa128b3614ea8fb4a2b315bb6abb8d9435.
STAGING CURRENT120, fingerprint31dc3e6e90dab56dd00843bef441cfba400e1d9480d2940f41b46cfff6e32277,
with its same three unrelated pending migrations. Both native preflights pass.
Read-only owner inventory finds zero active catalogue parents or queued/running
Review Queue executions. This must be rechecked immediately before apply.

| Mechanism | Current dependency | Migration impact | Required change | Compatibility evidence required |
|---|---|---|---|---|
| Central migration binding/selector | Exact ordered identifiers and canonical environment fingerprint | PRODUCTION275 ->276 | Existing pending selection and receipt-derived central closeout only | Native before/after readback; selector/derivation tests |
| STAGING | Its separate exclusions and three pending entries | Production-only H&B policy is not installed there | Exclude this production-only migration through existing mechanism | Native STAGING preflight remains120; isolated PostgreSQL exercises production contract |
| SQL ledger assertion | Strict actual/expected equality | Old275 packages would otherwise fail after276 | Existing assertion may recognize only the exact reviewed275/276 compatibility pair; no general prefix allowance | Old/new sealed requests against276; every other mismatch rejected |
| Child ledger and approval storage | Child guard has its own exact check; approval stores the asserted fingerprint | A central-only allowance would still break old approvals/execution | Reuse the central guard after the existing exact staging exception; preserve the package's expected fingerprint in existing approval fields | Captured real child/approval functions and unchanged executor replay against276 |
| Shared mixed validator | Installed private common ordinary/confirmed-price implementation | Approved H&B source minimum85%; all others retain90% or stricter | Guarded in-place update, trusted registry/retailer identity and exact approved policy pin | Isolated real SQL; forged scope/policy, thresholds, price/stock and rollback negatives |
| Policy fingerprints | Deterministic per-profile configuration/effective guardrails | Only H&B's two source-minimum values change | Pin new H&B policy only; preserve other profiles and common price-proof rules | All14 profile contracts; native H&B validator readback |
| Runtime source hashes | Concrete producer/classifier source bytes | Shared runtime JS stays unchanged | No unrelated runtime hash reseal | Existing source-pin and execution-contract tests |
| Immutable contracts/sealed artifacts | Source commit, scope, immutable hash and ledger | New contracts bind276; historical contracts remain untouched | Exact compatibility pair rather than rewriting historical artifacts | Existing contract/publication/idempotency tests plus transition negatives |
| Approval manifests/registration | Frozen identity and owner authority | H&B219 manifest unchanged | No manifest/identity/approval expansion | Native frozen registration and isolated approval/rollback tests |
| GYM HIGH,6 Pack,eBay atomic paths | Existing reviewed plans, atomic validators and guarded executors | No table or atomic-import function changes | No individual baseline or retailer-policy rewrite | Existing atomic/executor/profile suites; no production write probe |
| Review Queue | Existing publisher, seals, worker and parent gates | H&B manual apply must use existing source/publication selectors | Extend only H&B's existing selector using the Gladiator pattern | Manual operation matrix and sealed publication tests |
| Guardian/Quality Gate | Existing task governance and complete test inventory | Tests extend existing files | Preserve inventory; standard focused/quick/full/build gates | Before/after Guardian and exact-head CI |

The only transition exception contemplated here is a closed, fully fingerprinted
pair: exact actual276 plus exact predecessor275 identifiers/fingerprint for this
one reviewed backward-compatible migration. An arbitrary prefix, future ledger,
wrong target or forged fingerprint must still fail. The assertion continues to
report the actual database fingerprint. Function ownership, ACL, volatility and
security settings must remain identical. This is a change to the existing
contract, not a new registry, RPC, migration system or relaxed global policy.

## Bounded implementation and release conditions

Keep source baseline4732. H&B source-health and classifier thresholds both become
85% (4022 BLOCK,4023 PASS). Reuse the existing partial classifier: missing or
changed-identity rows remain quarantined and never acquire false freshness/OOS.
Use genuine workflow_dispatch, explicit H&B selection, the existing write lock,
approval/executor, DB postflight, idempotency and sealed Review Queue publication.

Before release, require isolated SQL/rollback/security and ledger-transition
proof, standard project gates and all14 profile contracts. Do not mark a
contract-only retailer check as live verification. Apply through the existing
selected-migration rehearsal/applicator, consume its exact receipt, verify both
environments and release the matching code through normal exact-head squash.
After release, recheck natural recovery/concurrency and perform at most one
authorized H&B apply. Existing safeguards may legitimately stop it.

No cron, Phase A,10Reps execution, SEO/content, paid tool, new infrastructure,
catalogue expansion or direct production business-data write is authorized.

## Local verification before migration

Isolated PostgreSQL17: three common-price/H&B policy tests PASS, no skips.
They exercise the captured production ordinary/confirmed-price implementation,
trusted registry and offer ownership, exact275/276 transition, forged identity/
policy/source evidence,4022/4023 boundaries, PR602 pence arithmetic, active-control
atomic rejection, and exact rollback of function bodies/ACL/owner/security.
Seven existing mixed-batch/Gladiator SQL integration tests also PASS.
Transport/atomic-validator doubles are explicitly identified in the isolated
fixture; these results do not claim a production end-to-end execution.

The negative source-evidence test exposed SQL three-valued NULL acceptance.
The same new migration now explicitly rejects an unknown source count, baseline
or minimum; valid other-retailer policies are unchanged. The offline connector
fixture uses the existing canonical timestamp helper, matching the real reader.
No production runtime JavaScript or historical artifact was changed.

Reviewed migration SHA256:
`787f147c7bacfbcfc0ca6aed69b7d5771dffdd88d958d7f856028a01f7d0b9c9`.
Approved H&B policy fingerprint:
`fb28e4c4f053031d27aca2ac98a377f5c2c3dafea66b20fde8589854d65545d5`.
Expected276 ledger fingerprint:
`f0ff415da8b40f941200b8fd7475b66415b07f25ec64acc2c742df81134fde67`.
Test inventory remains377:313 safe,60 isolated integration,4 artifact-bound;
73 quick files. No test file was added or removed.

| Retailer | Compatibility coverage | Live claim for this release |
|---|---|---|
| GYM HIGH | Existing atomic/reviewed executor contracts | None |
| Whey Okay | Existing shared refresh/sealed contract tests | None |
| Discount Supplements | Existing shared refresh/sealed contract tests | Natural-run readback only |
| Dolphin Fitness | Existing shared refresh/sealed contract tests | None |
| Simply Supplements | Existing shared refresh/sealed contract tests | None |
| KIOR Health | Existing shared refresh/sealed contract tests | Natural-run readback only |
| Fit House | Existing shared refresh/approval/isolation tests | Natural-run readback only; prior recovery stays closed |
| Jon's Supplements | Existing shared refresh/sealed contract tests | None |
| 6 Pack Supplements | Existing atomic/executor/profile contracts | None |
| eBay UK | Existing atomic pilot/contracts | None |
| Predators Gear | Existing frozen/read-only profile contracts | None; no activation |
| 10 Reps | Existing shared profile/interrupted-refresh contracts | None; external403 remains |
| Gladiator Nutrition | Existing shared refresh/approval and isolated SQL | Natural-run readback only; prior recovery stays closed |
| Holland & Barrett | New85% and existing partial/approval/SQL contracts PASS | Run48042793993 blocked by preserved price registration guard |

Full Quality Gate covers the existing14 profile suites. Only H&B business
configuration changes. SQL preserves existing roles and atomic RPCs; all native
mixed consumers reuse the central binding. Historical approvals and seals are
not rewritten. Production migration/release/run evidence follows only after
actual execution; this section is local verification, not release completion.

Native STAGING preflight remains120 with the same three pending migrations.
Native PRODUCTION preflight and the existing applicator's rollback-only
rehearsal PASS for exactly the reviewed migration. Rehearsal commits nothing;
catalogue counts remain1494 products,4228 variants,4665 mappings/offers and
71476 history rows. No active parent/Review Queue execution blocked preflight.

The final contract review also identified two real transition dependencies:
the child-ledger guard did not delegate the central assertion, and both existing
approval implementations stored actual ledger fingerprint in the expected-binding
field. The same migration therefore changes five existing functions in place:
shared validator, central assertion, child assertion and two approval stores.
The child assertion retains its existing exact staging exception then delegates
to the central guard. Approvals store the immutable producer expectation and
continue reporting the actual database fingerprint separately. Under exact
ledger equality this leaves behavior unchanged; during the reviewed transition
it preserves correct execution/replay bindings. No new function or table.

The additional captured SQL test fixture exercises real approval functions and
the unchanged executor's replay path. Nested parent/child approvals remain
explicit test doubles here and are covered by the existing isolated registration/
sequential suites. Runtime executor, registration, approval permissions, sealed
artifacts and historical evidence are unchanged. Final applicator rehearsal is
required again for this completed five-function package before production apply.

Completed package verification: isolated PostgreSQL3/3 PASS, including real
child-ledger delegation, both real approval stores, immutable expected binding,
actual276 reporting, unchanged executor replay/forgery rejection and exact
five-function rollback. Focused selector/policy/H&B113/113 PASS. Local quick/full,
TypeScript, ESLint, build and Guardian PASS; first PR CI also PASS. The final
five-function rollback-only native rehearsal PASS and commits nothing. Final
exact-head CI is required before apply; production migration and live run remain
pending at this checkpoint.

## Production migration checkpoint (before code release)

PR603 HEAD9d4e3837ddc0b7466bb824bf92f81eb9c902005a passed Quality Gate,
Project Guardian, migration baselines and GitGuardian with no blocking reviews.
After a fresh no-concurrent-run readback, the existing applicator committed
exactly the reviewed787f147c migration. Native postflight: CURRENT276,
fingerprintf0ff415da8b40f941200b8fd7475b66415b07f25ec64acc2c742df81134fde67,
zero pending production migrations. Receipt-derived repository closeout:
[actual applicator receipt](evidence/HB-PRODUCTION-276-CLOSEOUT-2026-12-08.json).

Independent READ ONLY readback verifies all five exact reviewed function bodies
and identical owner/ACL/security/volatility/search_path. Old275 assertion succeeds
and reports actual276. Catalogue counts are unchanged:1494 products,4228 variants,
4665 mappings/offers,71476 price-history rows. STAGING remains120 with its same
three pending migrations. No H&B workflow dispatch or business-data apply has
occurred at this checkpoint. Final matching-code checks/merge/deployment and the
single authorized H&B recovery remain pending.

## Final release and controlled-run outcome

PR603 was normally squash-merged at10:38:08UTC as
`55fca543878e227ae85a71e02b6f3f1e5ce67484`, with exact reviewed-tree parity.
PR/main Quality Gate, baseline and Guardian PASS; PR GitGuardian PASS. Final
local quick1641/full4670 PASS with three existing archive skips; SQL3/3 and
focused113/113 PASS after receipt-bound276. Shopping Production
`dpl_756p37MgnFLuvHgiPf2tTHvKJSKd` is READY for that exact commit/project,
aliased to www.supplementscout.co.uk at10:38:42.288UTC. Independent public
homepage and five existing category routes return200. Application/runtime
JavaScript, dependencies and the13 other retailer policies are unchanged.

The sole authorized dispatch is
[run48042793993](https://github.com/SupplementScout/supplementscout/actions/runs/48042793993),
on main55fca543. Fit House, Gladiator,10Reps and control recovery jobs were
SKIPPED. Current feed: HTTP200,4394 rows,92.8571% of unchanged baseline4732;
Last-Modified8December10:05:37UTC. Source health85% and common SQL validation
PASS. Classification proposed118 confirmations and68 price updates, with33
quarantined rows:16 missing,6 canonical conflicts,2 hard-price anomalies,
8 shipping drift and1 source-identity drift.

Registration then rejected the package with `RSBI_GUARDRAIL_EXCEEDED`:
`H&B delivery and hard-price guards require owner review`. Independent native
READ ONLY confirms the unchanged registration guard requires a price change
strictly below25%. Exactly28 proposed rows violate this preserved limit; none
of those28 changes shipping or breaches GBP20. The common two-capture rule
accepts changes below50%/GBP20, so these rows pass common validation but fail
H&B's stricter existing registration boundary. Example: offer4504, Optimum
Nutrition Creatine317g, GBP16.50 -> GBP22.00 (+33.33%). This is a price-policy
qualification mismatch, not source degradation, SQL85% rejection or a276 ledger
mismatch. No guard was weakened and no second dispatch was performed.

Parent approval, approver and executor were NOT RUN. Workflow DB postflight and
idempotency were SKIPPED. Independent repeatable-read DB postflight confirms
every product, variant, mapping, offer and retailer is unchanged, no active
control remains, and history stays71476 rows. Recovered fresh commercial offers:
ZERO. Fresh candidates remain1998/3676 (54.35%), products with current prices729,
products with multiple retailer storefronts172, exact variants with multiple
retailers304. H&B remains0 fresh offers. No partial business-data writes.

Existing Review Queue publication PASS:33 new cards,32 superseded,76 resolved
by source, one publication seal,283 queue/control writes and ZERO catalogue
writes. Do not confuse these publication writes with approved offer apply;
the28 native price-limit rows were not added to the33-row quarantine count.

Natural8December events for the target shared/Discount/KIOR workflows are still
absent at the final readback. This remains an upstream schedule-delivery issue;
this manual failure does not close it.10Reps remains the separate external403.

Smallest next correction: apply the existing stricter H&B25% price bound in
the existing partial qualification before registration, quarantine those28 rows
and leave other eligible rows on the same pipeline. Do not raise the SQL price
limit or create another executor. This correction and another production run
were not performed; the one-run authorization is consumed. Recovery remains
BLOCKED; do not label it MANUAL PRODUCTION RECOVERY VERIFIED.

Durable sanitized evidence, exact violation rows, before/after coverage and
14-profile contract/live distinctions:
[production outcome](evidence/HB-RECOVERY-BLOCK-2026-12-08.json).
