# H&B qualification consistency — 8 December 2026

Status: IN PROGRESS. The owner authorizes a bounded qualification correction,
standard release and one H&B production run after end-to-end preflight. PR603,
PR604 and migration276 are completed and remain unchanged. No new migration is
authorized; stop before preparing one if the remaining native contracts need it.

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
records source/schema hashes, native stage outcomes and limitations. Final
quality/CI gates and the authorized release/run remain pending.

Boundary tests cover both directions, exact25%, above25%, pence, stock/shipping/
identity and unchanged other-retailer behavior. Exactly24.99% with integer pennies
requires a GBP100 base (or multiple), so its minimum GBP24.99 change also fails
the existing GBP20 guard. Representable changes immediately below25% remain
eligible only when every other policy and two-capture condition passes.
