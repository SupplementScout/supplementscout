# Shared watchdog correlation hardening

## 2 December 2026 — bounded commercial freshness / liveness Draft

Current owner authority is one offline Draft from main
`a76a397ec7b5af5e669a7c4451380a1d8e12ce77`. Earlier sections below are historical
correlation work, not a request to reopen its release. No merge or production
operation is authorized here; the incident remains OPEN PENDING OPERATIONAL
VERIFICATION.

### Evidence and demonstrated gap

Retained watchdog46792305409/artifact15560554537 reports14 retailers, five failed,
and REVIEW_QUEUE_WORKER_SCHEDULE_BROKEN at314.8743min. Its database evidence is
48h-only: it contains neither stock/delivery cohorts nor a24h distribution.
The owner's1December incident snapshot (3648 in-stock positive-price offers,
142 fresh with delivery, zero qualifying comparisons) is context, not a dataset
from which missing offer-age distributions can be invented. A deterministic
synthetic actual-run regression returns old PASS for an expired26h offer with
otherwise valid48h execution evidence. The extension returns commercial FAIL.

### Contract and status compatibility

The existing read-only aggregate and its original active/historical/owner/48h
columns remain. Added candidates are active canonical offers, not owner-withdrawn,
in stock with a finite positive price. Known nonnegative finite shipping is
separate from unknown delivery. Timestamp cohorts use the public policy in
`app/lib/offerFreshness.ts` directly via Node's existing native TypeScript support:
exactly24h is current, older is expired, null/future/nonfinite checks are unverified.
No app file, public query, pricing formula, policy constant or dependency changes.

These are **offer candidates**, not verified Deals rows or multi-retailer exact
variant comparison coverage. The inexpensive aggregate does not repeat pack,
mapping, URL, ranking and cross-retailer normalization. Fresh candidates can
therefore overstate usable comparison coverage; zero fresh candidates is useful
loss evidence, positive counts are not proof the homepage has a comparison.

Warning is within9h of public expiry, including the exact warning boundary.
This budgets6h polling + the existing1h homepage margin + about2h execution
(primary retailer jobs allow up to90min, watchdog up to20min). It is a planning
window, not a guaranteed repair deadline. Exact23h/23h+1ms homepage and
24h/24h+1ms public boundaries retain their existing tests; no separately
maintained23h monitoring rule is introduced. Unknown delivery is never fresh;
when there is no current known-delivery candidate, missing delivery has its own
failure code rather than a false commercial PASS.

Report schema2 and SUCCESS/WAITING_FOR_DECISION/FAILED_SYSTEM plus existing
PASS/PASS_WITH_REVIEW/PASS_WITH_MONITORED_BACKLOG/FAIL consumers are retained.
`legacy_integrity_result` preserves the prior execution/48h/backlog result;
actual job attempts and correlations remain under stages. Added commercial
metrics and schedule liveness expose their own reasons. Approaching expiry is
a warning, not an execution failure. New unmonitored unavailable offers fail
after legacy backlog handling; no old ceiling can suppress that new code.
Unavailable review rows require complete IDs, correlated valid scope and linked
successful publication. Only explicitly approved stale identities can use the
existing tolerated48h cohort commercially; count-only ceilings retain their
legacy result but cannot hide commercial unavailability at any age. All unavailable
offers remain absent from fresh counts, even when legitimately monitored.

### Schedule semantics

Reuse runStages, workflowHistoryPage/cache, workflowProfileSelection,
scheduledJobCron, actual per-profile attempts and workflowLivenessResult.
Current configured retailer selections are each daily, verified against their
existing workflow definitions. Observed selected schedule creation age<=24h is
HEALTHY, >24h through33h DELAYED, >33h/confirmed absence BROKEN. The9h delay band
matches the commercial warning horizon; it is not platform delivery authority.
No created_at value is assigned to a precise intended cron occurrence, including
across midnight. Manual recovery can restore fresh data but never resets this
schedule clock. Failed selected jobs prove delivery, not successful execution.
Expected disjoint sibling skips do not reset another retailer's clock. Shared
queued/ambiguous selection, missing evidence, future timestamps and truncated
history are UNKNOWN with failure evidence, never healthy by assumption.
Dedicated queued creation is visible separately from incomplete execution.
UNKNOWN is additive within retailer liveness; platform checks and root enums
remain unchanged. Existing workflow summary is the only runtime report consumer;
it prints separate candidate, creation-liveness and execution information.

Retained evidence alone would add DELAYED observed-creation gaps for Discount,
KIOR, Gladiator and H&B at its recorded generated_at; it cannot retrospectively
measure commercial cohorts. H&B's later4149/4732 SOURCE_DEGRADED and10Reps403
remain source/execution incidents; no importer, baseline or authorization changes.
Simply's109 prices remain unapproved, v3 awaits ordinary verification, reviews
1030/12614 untouched. Predators' frozen/no-workflow registration stays explicit;
reported commercial unavailability does not grant recovery or write authority.

### Cost and independent-clock decision

Data aggregate requests1->1; existing role-session SQL calls5->5, joins2->2,
returned aggregate rows<=14. Same retailer offer subset; the retained snapshot
has4661 eligible offers. New ID arrays are bounded by that subset, not one query
per offer. No additional GitHub request, history page, artifact download/upload,
schedule, paid service, table, migration or index. Nominal watchdog frequency
remains four runs/day; delivery is not guaranteed. Actual SQL scan plan/timing
and managed-service billing were not inspected in production.

An explicitly synthetic serialization stress example uses4661 unavailable candidate IDs,
never historical commercial measurements. Local Node24,100 evaluations: about
1.7ms additional signal evaluation per14 retailers, excluding DB/HTTP and
module startup. Formatted example479778->617583bytes (+137805bytes); this is a
measured serialization example, not a deployed report-size prediction. Memory
is additional bounded ID collections, O(N); heap peak was not measured. SQL adds
per-row aggregate predicates; actual query performance needs separately approved
production evidence if a concern arises. Focused tests assert one aggregate,
read-only TLS/role proof, no DML and cached shared-history request count.

Six-hour polling cannot guarantee warning before loss when its own GitHub
schedule is delayed; historical9–17h delays exceed the warning window. Increasing
GitHub frequency alone does not remove that shared dependency. Repository
configuration defines no independent Vercel/Supabase watchdog trigger; production
timer/billing state was not queried. **Separate owner decision, not implemented:**
consider an independent read-only check of the watchdog's run metadata using
existing hosting and liveness logic. An hourly option budgets24 invocations and
24 GitHub metadata reads/day (720 each/30days), zero DB queries/artifact downloads
or retailer dispatches. Existing-plan quotas and any charge must be confirmed
before approval; no free-plan capability or monetary zero-cost claim is made.
No external scheduler, Vercel Cron, database job or recovery path is added here.

### Verification / handoff

Existing catalog-health and homepage suites cover healthy/warning/expiry/margin,
missing delivery/time/database evidence, known and growing backlog, published
reviews, manual versus scheduled recovery, delayed/missing/queued/shared/unknown
history, sibling independence and cached requests. Existing eBay split-run and
publication-correlation negative tests remain. Clean Node import verifies the
real policy import without the test compiler. Existing workflow/permissions,
status/exit consumers, test inventory and public contracts remain protected.
Final focused/quick/full and exact-HEAD CI results are recorded on the Draft PR.
No production read/write, source capture, dispatch, merge or deployment.

## Historical 19 November scope

Status: **NEEDS_OWNER_APPROVAL**. This is a separately reviewed change after
PR556, not another production release of that repair. No migration, business
write, review publication, worker dispatch, merge or deployment is authorized.

## Incident and resulting behaviour

Native watchdog44593875565 correctly retained its worker-schedule failure and
six retailer failures. Two monitoring contracts were inconsistent with the
shared workflow: an08:17 schedule that ran Gladiator/Holland was treated as an
unresolved Fit House/10Reps attempt despite their empty SKIPPED jobs, and their
publication bindings still named internal composite steps rather than the
wrapper names exposed by GitHub Jobs API. Applicable ordinary44508522817 and
later other-profile44576527715 remain distinct. A successful manual READ ONLY
never replaces an ordinary failed attempt or earns ordinary observation credit.

The existing watchdog now binds those shared profiles to exact job names.
Missing/failed/queued jobs remain incomplete; another executor cannot supply
their capture or stages. A skipped job is EXPECTED_SKIP only when the workflow
definition fetched at that run's immutable SHA proves disjoint scheduled and
manual branches, and a job that actually started proves a different cron.
The supported condition is the existing restricted schedule/dispatch shape;
unknown expressions, missing jobs, same-cron skips and ambiguous selection stay
unresolved. Repository expressions are never evaluated as JavaScript. Manual
SKIPPED is recorded as NOT_SELECTED with expectation UNKNOWN, not a proved safe
scheduled skip. No retailer, offer, product or historical run ID is hardcoded
in the new implementation.

Only the exact native publication wrapper names are changed for Fit/10Reps.
Same-run, exact-profile, artifact, fingerprint, postflight and review durability
validation remain in place; whole-job SUCCESS is insufficient.

## Bounded history and safety

The existing25-row/four-page budget is unchanged. Once the latest attempt and
complete success are known, remaining pages use GitHub's event=schedule filter
instead of spending the whole budget on manual activity. Results are deduplicated
and ordered across both streams. Current queued/in-progress runs are included
so they cannot disappear behind a completed-only listing. Exhaustion still sets
WORKFLOW_HISTORY_TRUNCATED; missing contracts and old ordinary failures still
fail. Source definitions are bounded to256KiB and cached per workflow/run SHA
in the existing history cache. Every request uses the existing read-only client;
the existing20-minute workflow timeout remains. No HTTP retry was introduced.

Real API replay confirms44576527715 as an expected other-schedule skip for both
Fit/10Reps while retaining their actual ordinary44508522817. Gym's latest ordinary
44528441465 remains failed and its history remains truncated: raw successful
43589870967 from14November lacks the now-required DB-postflight stage, so it
cannot become a fabricated compatible complete anchor. Filtering does not
manufacture a PASS from an old top-level SUCCESS.

No backlog limits or allowed offer IDs changed. Reviewed identities, execution
RPCs, publisher, SQL, cron definitions, credentials and sealed-artifact controls
are untouched. Older native receipts remain historical FAIL, not rewritten
results of the proposed code.

## Evidence and verification

Production base:3a0ee9a1953b2715053182b8a0ec2e80357de9bd, CURRENT269,
fingerprint f54057cd49ea4422a3b8b849ac15ce38b518496a44a8d4dceb2f480f8f97eb66,
production pending=[]. READ ONLY21:07 confirms the same4580 identities and all
mapping-state hashes. History is now57254: one eBay2735 record was created at
20:24 before this task; the older57253 receipt is preserved, not overwritten.
The extra row is outside the completed Gym65/Discount106 scope.

The old evidence branch retains40bea16f and local archival commit2c6cd421.
No old worktree or its runtime changes were copied into this branch.

Regression tests are added to the existing catalog-health.test.js: disjoint
scheduled skip; same-cron unexpected skip; missing/ambiguous jobs; immutable
definition SHA; unknown conditions; failed/queued selected jobs; unrelated
executor; manual READ ONLY after ordinary FAIL; event-filtered bounded history;
exhaustion/missing artifacts; exact publication names for all four shared
profiles. Existing tests retain old/new fingerprint and same-run negative cases.
The371-file gate inventory is unchanged and its seal verifies; no test file was
added, renamed or omitted. Final test receipts are recorded with this Draft PR.

## Release boundary

Local/API validation is not a deployed native watchdog PASS. Global status stays
BLOCKED until an approved release and actual native monitoring plus a natural
worker schedule prove recovery. Publication gaps for Simply and new10Reps
identity reviews are separate policy/integration changes. Owner approval of the
final PR SHA and a controlled deployment is required; no production execution
is included in this Draft PR.
