# Shared watchdog correlation hardening

## 2 December 2026 — independent read-only Phase A Draft

This section supersedes only the earlier independent-clock proposal below.
It is offline code readiness, not a release, activation or operational recovery.
Starting main cbae731925d44e272684a36ab5eb78281310eaa0 / tree
604ff1ec50ff4096edad77af638fb7087b8de7cc. The approved local owner-decision package
hash is 9f38afdbfccc452f0e9d253f4ac312061a35b80265f685ab6693cffbe75d088f.
No duplicate implementation PR was found. PR586–590 and the six completed
Dec2 recoveries (1890 offers) are not reopened. The incident remains
OPEN PENDING OPERATIONAL VERIFICATION.

### Single shared policy and isolated build

`scripts/lib/automation-schedule-liveness.js` contains the existing pure
workflow/retailer liveness, profile selection, stage matching and run summary
functions, plus the shared listing/freshness-anchor acquisition. The watchdog
imports these exact functions, retains its eager job acquisition, commercial
SQL, correlation, backlog, result schema and exit semantics. No copied liveness
policy or commercial executor is introduced. Source-definition hash bytes
remain equivalent to the previous canonical hash of a string.

`ops/schedule-liveness` is a standalone CommonJS Node22 package with no runtime
dependencies, lockfile, framework, CLI installation or public-app import.
`node build.js` works from that directory and explicitly copies five runtime
files into Build Output API v3: the handler, observer, bounded metadata client,
shared module and existing config. The function artifact contains no PostgreSQL,
Supabase, artifact extraction, source adapters, approval or executor code.
A local closure test loads the emitted handler and verifies every require edge.
Future Vercel Root Directory is this operations directory; enable/verify
[shared source access outside Root Directory](https://vercel.com/docs/monorepos/monorepo-faq)
before accepting its remote build. This setting has not been configured.

Selected future mechanism: supported Cron Jobs HTTP GET, one UTC hourly cadence
at minute23, protected by CRON_SECRET. The
[November5 Schedules beta](https://vercel.com/changelog/vercel-schedules-is-now-in-public-beta)
offers private functions and per-schedule pause controls, but requires experimental
schedule/v1beta integration and a handler SDK for private functions. Its announced
Pro run charge is USD5/million (~USD0.0036/720), before function usage. The
[current comparison](https://vercel.com/docs/schedules) also documents jitter and
preview/custom-environment execution. This Draft chooses the established HTTP
contract without that SDK, queues or a second scheduler implementation.
[Cron Jobs remain supported](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing)
but are legacy and subject to future migration. Confirm support and actual Pro/
Enterprise hourly eligibility before activation; current team entitlement,
remaining credits and project quotas have not been verified.

### Inert candidate and credential boundary

Root vercel.json changes only this exact branch's existing false deployment
rule. It contains no cron/schedules or operations routing. The operations
vercel.json disables Git deployments and has an empty crons list. Build Output
has an empty crons list and explicitly pins SCHEDULE_LIVENESS_ENABLED=false.
Thus neither a root app build/merge nor an operations build registers a schedule.
No operational Preview/project/deployment is created.

The only future route is GET /api/liveness on the separate operations project.
Other methods/paths/query inputs are rejected. CRON_SECRET (at least32 characters)
is checked with constant-time comparison before observation. Missing enablement,
non-production environment or detected inherited commercial/DB credentials
fails closed. Do not copy shopping environment variables. Future permitted
credentials are CRON_SECRET, SCHEDULE_GITHUB_APP_ID,
SCHEDULE_GITHUB_INSTALLATION_ID and SCHEDULE_GITHUB_APP_PRIVATE_KEY only;
SCHEDULE_LIVENESS_ENABLED is a non-secret switch. No credentials were read,
created, installed or used by the component during development.

The client uses built-in crypto for a short-lived GitHub App JWT and requests an
installation token restricted to SupplementScout/supplementscout with Actions:read
and Contents:read. It validates returned permissions, repository and expiry.
The one POST is solely token issuance; all repository requests are allowlisted
GETs. No Actions:write, arbitrary API/proxy, user-selected repository/workflow,
dispatch, retry, approval, publication or source route exists.
[GitHub installation-token contract](https://docs.github.com/en/rest/apps/apps#create-an-installation-access-token-for-an-app).
Injected synthetic JWT/fetch providers make offline tests deterministic; no live
token issuance or live component observation occurred.

### Observation semantics and limitations

Membership comes from existing enabled retailer profiles; null-workflow frozen
Predators is INTENTIONALLY_NOT_SCHEDULED and incurs no workflow requests.
Observe13 configured retailers/10 commercial workflow files, existing worker and
watchdog:12 distinct workflow targets and16 output rows including Predators.

Retailer HEALTHY<=24h, DELAYED>24h through33h, BROKEN>33h/confirmed absence and
worker60/120min thresholds are unchanged. One self-observation cadence360min is
stored in the existing config and contract-tested against the unchanged native
watchdog cron11 */6. Derive HEALTHY through one cadence, DELAYED through two,
BROKEN thereafter/confirmed absence. This warns after the first six-hour gap
without an independently maintained grace threshold;12h is an observation band,
not delivery authority or an intended cron slot.

Only natural schedule events reset these clocks. Expected disjoint shared skips
require historical workflow definition at the exact run SHA; definitions and
jobs are cached per observation. An unresolved queued/shared selection,
truncated required history, malformed data, future timestamp or API uncertainty
stays UNKNOWN. A failed selected job proves delivery, not commercial success.
Business metadata completion and observed publication failure are separate.
Execution failure/queued evidence can demand attention even while creation age
is HEALTHY. Worker audit cause is not diagnosed or repaired.

No new early offer-expiry timer is invented. Scheduled stage success is not a
verified per-offer last_checked_at, and manual recoveries can restore freshness
without restoring natural delivery. The report explicitly disclaims commercial
freshness/coverage and intended cron attribution. Existing public24h, homepage1h
margin, watchdog9h warning and6h cadence remain authoritative. Phase A cannot
guarantee warning before expiry, fix a source/DB/runner outage, or replace safe
commercial recovery and owner approvals.

### Request bounds, costs and measurements

Hard per-observation limits include authentication:71 HTTP attempts, no retries,
28s client deadline inside30s function maxDuration,5s HTTP timeout,1MiB per
response and8MiB aggregate response bytes. Acquisition is sequential (concurrency1,
no burst). At most two run-history pages of five, four shared candidate runs and
two job pages of100 are inspected where needed. Exact definitions cap at the
examined shared runs; duplicate siblings reuse responses. Required evidence
outside those bounds is UNKNOWN, not healthy or confirmed absence.
Rate exhaustion/Retry-After stops subsequent requests without sleeping/retrying.
No artifacts, logs, retailer requests or DB reads occur.

Offline fixtures measure25 requests for all-empty confirmed history and39 for
the complete configured set (24 history/anchor GET,13 jobs GET, one definition
GET, one synthetic authentication POST). The hard-limit fixture performs71
including authentication and blocks request72 before network. Actual production
traffic may differ; nominal720 observations/30days implies18000–51120 requests,
normally28080. Additional duplicate platform deliveries multiply nominal cost.

Local build and synthetic CPU/wall/byte measurements and final focused/quick/full
results are recorded on the single Draft PR; they are not production benchmarks.
Synthetic response bytes are lower than untrimmed real GitHub payloads. Planning
bandwidth0.3–1.5MiB/observation (~0.21–1.05GiB/30days) remains an estimate; parsed
response cap8MiB gives5.625GiB/720 invocations, excluding headers/transport.
The emitted function allocates2GB; modeled0.1–0.5s active CPU/3–10s wall per
observation yields0.02–0.10CPU-h and1.2–4GB-h/30days. At published regional
[Fluid rates](https://vercel.com/docs/functions/usage-and-pricing), modeled compute
is aboutUSD0.015–0.096 plus roughlyUSD0.000432 for720invocations, before credits,
edge/network/observability/build/tax/duplicates. This is not a total bill or
zero-cost guarantee. Existing team Pro charge evidence does not establish current
entitlement/headroom. Runtime DB reads/writes, retailer quota/captures and Actions
minutes are zero for Phase A; ordinary automation remains unchanged.

### Notification decision and48h retention

One compact structured report identifies workflow/profile/status, last verified
selected natural run ID/time, observed age, execution/publication outcome,
limitations/reasons and owner-attention need. No raw GitHub response or secret is
logged. Healthy observations have notification.candidate=false. Unhealthy reports
have a stable incident signature (excludes advancing age/observation timestamp)
ready for a future adapter, but notification.delivered=false/channel=NOT_CONFIGURED.
There is no speculative adapter framework, in-memory notification state or
claim that logs deliver a notification.

Bounded repository inspection found workflow summaries/admin audit visibility,
but no verified authorized independent custom notification destination.
Built-in Vercel anomaly alerts are not assumed to detect these conditions.
**Separate notification decision before unattended activation:** owner must name
one existing authorized destination and approve a narrowly scoped adapter with
durable suppression of unchanged incidents and an explicit resolution/reminder
policy. No channel, destination, credential, subscription, email/Slack service or
Observability Plus purchase is authorized or created by this Draft. Without that
decision, Phase A is an attended verification candidate, not the final owner-
workload solution.

[Basic Pro logs retain one day](https://vercel.com/docs/logs/runtime).
Future48h verification must export only sanitized operational reports to the
existing local tmp evidence mechanism at0/12/24/36/48h (each slice before expiry),
record UTC/observed IDs and file hashes, and retain them locally for review.
No new permanent storage/log drain/workflow/table or retention setting is needed.
These exports and trial activation have not been performed.

### Exact future activation gates — prepare only

1. Independently review the one Draft, its exact HEAD/tree, shared-watchdog parity,
   safe full CI, source closure and Preview suppression. No merge approval now.
2. Separately approve the exact release. Confirm current Vercel plan, hourly Cron
   support, project/cron quotas, spend limits and available team budget.
3. Separately approve creating ONE isolated operations project in the existing
   team, same repository/root ops/schedule-liveness, no customer domain/alias.
   Verify outside-root source availability, no shopping build or inherited env,
   zero runtime dependencies and the emitted five-file closure.
4. Separately authorize repository-limited read-only App credentials/CRON_SECRET
   provisioning. Verify effective read-only token permissions and repository,
   production-only secret placement and invocation protection. Never copy admin,
   DB, retailer, approver or executor secrets.
5. Resolve the notification decision above, or explicitly authorize attended trial
   limitations. Do not represent unattended alerting as ready.
6. With separate infrastructure/deployment/activation approval, enable Git
   deployment only for approved main and disable Preview; change the isolated
   build's pinned enable switch only for the approved activation. Register exactly
   one Cron23 * * * * for /api/liveness in this isolated Build Output configuration.
   Root app config and native GitHub schedules remain unchanged.
7. Conduct one approved read-only operational verification: unauthorized/no-op
   requests yield no outbound reads; authorized result matches selected profiles,
   permissions, public-app isolation, budget and log visibility. No retailer,
   database or dispatch operation.
8. Observe48h with the local evidence slices above; measure actual request/byte/
   CPU/memory/cost and alert usefulness. Confirm no duplicate healthy alerts and
   clear UNKNOWN/source/execution/publication distinctions.
9. Disable: turn the operations enable switch false (before any token request)
   and disable that project's Cron through its supported project control. Keep
   all GitHub schedules intact. Roll back only the operations release; normal
   guarded code rollback applies if extraction parity regresses. No DB rollback,
   commercial replay, cache invalidation or forced redeploy.
10. Only a subsequent explicit owner decision may assess Phase B. No fallback
    credentials, workflow inputs or admission/execution system are added here.

Local development/fixture observation uses no live GitHub token, source or DB.
Production reads0, business/control-plane writes0, dispatches0, approvals0,
publication0, deployments0, projects/secrets/grants/schedules created0.
Whey685/870 BLOCK SHA f3f0846a9cf53478986fe40cfa599ef6ceb824a1acb99382245643769b0f75c8,
Simply1030/12614 and109 prices, eBay4768, memberships, H&B714762,10Reps403,
Predators, public caches/freshness, identity/nutrition/history and frozen SEO/
experiments/guides remain protected; Stage3OFF. Next owner decision is independent
Draft review only; no merge/infrastructure/activation authority is implied.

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
