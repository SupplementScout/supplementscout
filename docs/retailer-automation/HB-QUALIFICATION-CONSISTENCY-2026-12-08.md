# H&B qualification consistency — 8 December 2026

Status: **MANUAL PRODUCTION RECOVERY VERIFIED — SCHEDULED RECOVERY PENDING**.
The bounded owner-approved correction, standard release and one H&B production
run are verified. PR603, PR604 and migration276 remain completed and unchanged.
New migrations: ZERO. No new migration or further production run is authorized.

## Root cause and existing mechanism

The failed run48042793993 passed source/common SQL validation but registration
blocked28 price changes at or above25%. The common two-capture selector used
its50%/GBP20 rule to reconsider HARD_PRICE_ANOMALY rows. It did not intersect
that eligibility with the stricter existing H&B registration policy. Thus a
confirmation proof could rescue a row that the frozen registration SQL rejects.

The existing H&B profile already owns the25% and GBP20 limits. The common
confirmed-price adapter entry now references that profile's registration price
policy; it contains no duplicated numeric price limit. The shared qualifier
uses the narrower of the common and registration limits, with the same exact
integer-pence comparison. Planner, observations and Review Queue all obtain
the same policy through the existing confirmedPricePolicyFor mechanism.

The registration limit is qualification metadata; the common SQL proof remains
bound to the unchanged global rule. Neither the H&B business-profile config nor
its installed policy fingerprint changes. Source85%, baseline4732, shipping,
identity, stock, aggregate guards, native25% SQL and all other retailer policies
remain unchanged. No retailer-ID branch or separate pipeline is introduced.

## Compatibility and preflight bounds

The bounded profile/registration census finds H&B's extra native price bound.
Gladiator/KIOR have older25% profile fields but their current shared registration
path permits the separately approved common confirmation rule. They receive no
new qualification binding and their behavior stays unchanged. Existing atomic,
frozen and inactive adapters retain their paths. This is a shared-contract check,
not14 new audits or live write probes.

Runtime classifier source bytes and new source/execution artifacts necessarily
change. Historical artifacts are not resealed. Global proof fingerprint and H&B
policy fingerprint stay unchanged; migration binding remains276/pending0.

The retained source and archived DB state from run48042793993 are replayed against
an isolated PostgreSQL restored from the current native schema, with no network
or production credentials. Local database-target attestation records describe
the disposable database; business/security/approval/execution SQL is unchanged.
All original source files remain byte-identical. Replay capture times are local
test metadata, not a claim of another real feed observation.

Full native replay PASS:158 rows applied,61 held, registration/parent
approval/child approval/executor/postflight PASS; fresh-source idempotency proposes
zero price/stock changes. Reusing a consumed native approval returns
RSBI_REPLAY_BLOCKED/NOOP with zero writes. Real source binding/reconciliation
and native Review Queue RPC PASS:61 cards, zero catalogue writes. A negative
control restores the old qualification in memory and reproduces the existing
registration rejection with zero partial control/business writes. These are
local results, not assumed live counts. No business/security SQL function is
stubbed or changed. Local identity-attestation rows and external transports are
explicitly test fixtures; the disposable database has network=none.

The existing integration file contains the artifact-bound regression. It requires
HB_NATIVE_REPLAY_FIXTURE (native-schema.sql/native-context.json) and
HB_NATIVE_REPLAY_ARCHIVE (the retained failed-run material), skips explicitly
when those archives are absent, and never reads production credentials. The
test inventory stays377 files:313 safe,60 integration,4 artifact-bound,73 quick.
One modified shared-SQL fixture was retested because qualification at exactly
25% now correctly holds the old H&B example; the existing Gladiator exact-pence
regression still covers the PR602 arithmetic. No migration audit was repeated.

[Sanitized isolated preflight](evidence/HB-QUALIFICATION-PREFLIGHT-2026-12-08.json)
records source/schema hashes, native stage outcomes and limitations. The exact
reviewed HEAD1bb5728d5e8f7f10428d6d0a665036288c3faeda also passed the complete
native replay with no skipped testcase. Historical preflight evidence is intact.

Boundary tests cover both directions, exact25%, above25%, pence, stock/shipping/
identity and unchanged other-retailer behavior. Exactly24.99% with integer pennies
requires a GBP100 base (or multiple), so its minimum GBP24.99 change also fails
the existing GBP20 guard. Representable changes immediately below25% remain
eligible only when every other policy and two-capture condition passes.

## Released and independently verified

PR605 was normally squash-merged at13:17:43UTC as
d6e36cb2873c1947577871568b2d5bfc66c51ed9; reviewed/released tree parity PASS.
Production dpl_CV6GwQXPPt9x67FPX42AHJvArGSq is READY for that commit/project
at13:18:19.048UTC. Quality Gate and Guardian on PR/main, PR GitGuardian PASS.
Local quick:1644 PASS; full:4673 PASS; zero failures, three existing archive
skips in each gate. The separately supplied retained-source/native replay
passed without skips. Focused71 and the changed existing H&B SQL testcase PASS;
TypeScript, ESLint (zero errors/five existing warnings), build and inventory PASS.

Pre-dispatch readback found no active workflow/control plan or natural H&B
recovery. One existing manual apply was dispatched with retailer=holland-barrett,
operation=apply, confirmations_only=false, validation_context=workflow_dispatch.
Run48069566498 on the released commit PASS. Fit House, Gladiator,10Reps and
control recovery skipped. Source4394/4732 (92.8571%), HTTP200, Last-Modified
8 December10:05:37UTC; source85% and baseline4732 unchanged. Eight native batches,
registration, parent/child approvals and apply PASS. Actual158 offers refreshed:
118 confirmations and40 price updates. Price history+40; no catalogue/mapping
creation, shipping, stock, URL or non-H&B offer changes. DB postflight PASS;
fresh-source SQL idempotency:158 VERIFY_NO_CHANGE, zero changes/writes.

All61 held offers remain byte-identical:16 missing source variants,6 canonical
conflicts,30 hard price anomalies,8 shipping drift,1 source identity drift.
Existing Review Queue publication PASS:28 new cards,33 refreshed, zero catalogue
writes. No guard was weakened and no held record was forced through apply.

Independent read-only snapshots at13:22:45.225 and13:28:43.072UTC confirm H&B
commercial freshness0 to158. Observed all-retailer freshness1997/3675 (54.3401%)
to1956/3675 (53.2245%) also includes199 unchanged6Pack commercial offers expiring
past24h during this interval. This is ageing, not an H&B write/regression.
At the same13:28:43 clock, the archived pre-state has1798 fresh offers and the
post-state1956: the isolated H&B gain is+158. Products with fresh prices728 to743;
products with multiple retailers172 to174. No6Pack action was taken.

Fresh category offers, observed before/after (H&B contribution): whey368/340
(+15), creatine88/91 (+6), pre-workout409/412 (+10), bars90/73 (+4), mass64/52
(+3). The other H&B gains belong to existing categories. Ageing explains the
negative observed category/net totals; no source observations were rewritten.

Public homepage and five existing category routes returned200 after the run;
whey page exposes H&B. Existing public caching remains unchanged; a DB freshness
gain does not assert immediate exposure of every offer in every cached page.
Native276 ledger, five captured SQL bodies/ACLs/security, products, variants,
mappings, retailers and all non-H&B offers are unchanged. No open control plan.

[Sanitized live recovery evidence](evidence/HB-QUALIFICATION-RECOVERY-2026-12-08.json)
contains deployment/run/artifact IDs, native stages and the independently checked
coverage deltas. H&B technical blockers: none;61 source/identity/price/shipping
cases remain in existing review. Scheduled recovery is still pending: manual
success does not prove GitHub Scheduler delivery. Phase A,10Reps, cron, SEO,
all other retailer policies and earlier completed repairs remain untouched.
OpenSEO credits and manual SQL business writes: ZERO. No additional run started.
