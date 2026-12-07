# Retailer reliability incident — 7 December 2026

Status: **FIX VERIFIED — SCHEDULED RECOVERY PENDING**.
Base: `f7c45b8e1c3b9507a8476066e65ca309bec8aa7a`.
Branch: `fix/retailer-reliability-20261207`.

The initial P0 preparation was followed by explicit owner release approval for
PR602 at `9e3d1252d9b81211d5775cd974047f26d2431149`. The normal squash release
and its verification below are complete. Production business-data/control writes,
dispatch, schedule/permission changes and paid operations remain unauthorized.
This is the designated retailer incident, not RA-002 or a new consolidation
programme. PR600/601 and protected SEO experiments stay closed. The earlier
observations below retain their original timestamps and are not recovery proof.

## Confirmed causes

1. **Fit House: aggregate isolation runs after identity isolation.** The first
   identity pass correctly removes unsafe stock transitions. The aggregate
   classifier still records MASS_OOS, but the next isolator assumes it must
   remove another row and throws `AGGREGATE_RISK_ISOLATION_EMPTY`. First retained
   occurrence: [47640971767](https://github.com/SupplementScout/supplementscout/actions/runs/47640971767),
   6 December10:55:54UTC; repeated [47816999656](https://github.com/SupplementScout/supplementscout/actions/runs/47816999656),
   7 December12:10:07UTC. The common price activation introduced the earlier
   identity pass; the later existing identity check remains intact.
   A GET/HEAD-only live-source reproduction on7December returned284 approved
   active records,262 unchanged executable plans and22 quarantined rows
   (4 missing,1 owner hold,16 source-flavour conflicts,1 canonical-flavour
   conflict). Original code throws on that exact input; corrected code builds
   the262 plans while preserving every quarantine, with zero database writes.

2. **Gladiator: incomplete stock-change report.** The shared producer selected
   only action `UPDATE_STOCK`; its real plans also contained
   `UPDATE_PRICE_AND_STOCK`. The strict publication validator correctly rejected
   `Gladiator Nutrition executable stock-change IDs drifted` before apply.
   Retained [47546685509](https://github.com/SupplementScout/supplementscout/actions/runs/47546685509)
   shows this on5December17:17:19UTC; [47677600481](https://github.com/SupplementScout/supplementscout/actions/runs/47677600481)
   repeats it on6December17:13:22UTC. That captured report lists1 stock ID,
   while the12 mixed plans plus1 stock-only plan have13 real stock changes.

3. **Holland & Barrett: floating-point guard metrics disagree with SQL numeric.**
   Run47677600481's fourth validation batch failed
   `RSBI_EXPECTED_STATE_MISMATCH`, with no writes. Captured offer4645 changes
   GBP6.40 toGBP8.00. Pound subtraction yields a ratio below0.25 in JavaScript;
   PostgreSQL correctly counts an exact25% change. The diagnostic's17 failed
   offer IDs contain exactly this float/decimal disagreement. The shared
   classifier already uses integer pence; the request's guard-metric builder
   did not. The first retained failed H&B validation is5December17:18:46UTC,
   run47546685509; that earlier artifact has not been asserted to contain the
   same offer. The policy limits themselves are not changed.

These are distinct code defects at existing shared boundaries. None requires a
new importer, executor, database function, migration, dependency or approval path.

## Separate source and platform blockers

**10 Reps:** run47816999656 stops at the existing source reader:
`CSV feed HTTP status 403`, after its existing three bounded attempts. No
database validation or write follows. Latest retained complete scheduled refresh
is29November. The27November recovery record already described intermittent403;
this report does not invent an exact start date for the continuous denial or
infer the retailer's WAF/account settings. Restore agreed feed access with the
retailer; no alternate feed, bypass, larger retry or fabricated source is added.

**Schedule delivery:** repository/default branch and all listed workflows are
active; Actions are enabled and the repository is not archived. At observation,
queued runs were0 and observed jobs received runners within seconds. Cron definitions
are present on main. Actual schedule-event run creation is hours after configured
UTC times, and the30-minute worker has multi-hour gaps. Existing27November
recovery evidence already records missing upstream schedule events. API evidence
cannot identify GitHub's internal delivery reason, certify account billing or
assign every late run to one intended occurrence. No new public GitHub incident
on7December was reported by its status page. This is not proof of a specific
global GitHub outage, exhausted billing or a shared database connection failure.
No workflow was re-enabled, rescheduled or manually dispatched.

**Monitoring:** watchdog47775443083, observed7December07:53:53UTC, already reports
`FAILED_SYSTEM` and `REVIEW_QUEUE_WORKER_SCHEDULE_BROKEN` (468minutes). The monitor
did detect the incident. Independent notification delivery is not verified:
read-only Vercel project inspection returns `live:false`; its latest Production
deployment `dpl_91YWnicEBinN8pWT4aZLRWh2iXtU` is ERROR,
`BUILD_UTILS_SPAWN_1`, `node controlled-live-test.js` exited1. The isolated ops
configuration still has an empty Cron list and disabled Git deployment.
No authenticated observer request, SMTP/state operation, unpause or deployment
was attempted. This preserves the existing separate operational-verification gate.

## Fourteen-profile observation

Stage and immutable execution-contract readback:7December18:03–18:06UTC.
Commercial GET-only snapshot:18:02:02UTC. All times below are UTC;8December
entries are configured next occurrences, not guarantees or claims of future runs.
HEALTHY means the approved automated partition executed and passed DB postflight
and idempotency; it does not mean every historical/review offer is fresh.

| Retailer | Daily cron | Last actual scheduled run | Last complete refresh stage | Fresh commercial offers | Classification | Next configured UTC |
|---|---|---|---|---:|---|---|
| GYM HIGH |04:13|7Dec15:06,47849859559|7Dec15:11|48|HEALTHY;1 candidate unavailable|8Dec04:13|
| Whey Okay |02:17|7Dec11:35,47811698213|7Dec11:40|481|HEALTHY in approved589 scope;179 candidates unavailable overall|8Dec02:17|
| Discount Supplements |06:47|6Dec15:58,47670172694|6Dec16:00|0|MISSED SCHEDULE; no timely new run observed; prior run succeeded|8Dec06:47|
| Dolphin Fitness |05:27|7Dec17:20,47877603762|7Dec17:23|1|HEALTHY for one approved offer;2 legacy unavailable|8Dec05:27|
| Simply Supplements |05:07|7Dec16:51,47871528921|7Dec16:54|105|HEALTHY with review;3 unavailable candidates|8Dec05:07|
| KIOR Health |07:37|6Dec16:33,47673741236|6Dec16:35|0|MISSED SCHEDULE; no timely new run observed; prior run succeeded|8Dec07:37|
| Fit House |02:47|7Dec12:08,47816999656|5Dec11:17|0|FAILED: aggregate isolation|8Dec02:47|
| Jon's Supplements |04:47|7Dec16:22,47865676853|7Dec16:26|361|HEALTHY with review;10 unavailable candidates|8Dec04:47|
| 6 Pack Supplements |03:17|7Dec13:24,47830161393|7Dec13:43|199|HEALTHY partition;269 executed,235 review,187 unavailable candidates|8Dec03:17|
| eBay UK |05:43|7Dec17:30,47879694583|7Dec17:45|226|HEALTHY partition;96 review,89 unavailable candidates|8Dec05:43|
| Predators Gear |none|no authorized scheduled apply|not established|0|NOT DUE: manual/read-only, owner-deferred scope|none|
| 10 Reps |02:47 shared|7Dec12:08,47816999656|29Nov11:11|0|EXTERNAL RETAILER BLOCKER:403|8Dec02:47|
| Gladiator Nutrition |08:17 shared|6Dec17:11,47677600481|5Dec14:45 manual;4Dec17:05 scheduled|0|FAILED: incomplete stock-change report;7Dec job not yet observed|8Dec08:17|
| Holland & Barrett |08:17 shared|6Dec17:11,47677600481|4Dec17:07|0|FAILED: validation metrics;7Dec job not yet observed|8Dec08:17|

The same shared workflow deliberately skips profiles belonging to its other
cron. Those expected skips are not refresh failures. No current DISABLED,
CANCELLED or QUEUED state explains the active retailers above. Successful
contracts attached to failed profiles are historical last-good evidence, never
proof of current recovery. Review Queue source binding/publication is separately
blocked for Gladiator before apply and skipped for the failed07December pair;
the ordinary Review Queue worker's schedule is independently broken.

## Commercial impact and honest before/after

The existing market-audit pagination and shared24-hour `isOfferFresh` function
read4665 physical offers,4661 eligible active product/variant offers and3663
in-stock candidates with positive prices and known delivery. Of those,1421 are
fresh and2242 are not current. Fresh offers cover573 products;121 products and
175 exact variants have offers from at least two named storefronts. Business
ownership independence is not verified by retailer IDs and is not claimed.
The candidate population includes approved review and legacy scopes;2242 is
not a promise that all those offers can automatically be restored.

Public page readback7December18:08UTC:

| Page | Fresh offers | Storefronts | Products with multiple storefronts |
|---|---:|---:|---:|
|/whey-protein|197|5|9|
|/creatine|55|6|not stated by this public readback|
|/protein-bars|36 exact-pack|4|1|
|/pre-workout|268|5|21|
|/mass-gainer|45|4|4|

The earlier17:06 whey snapshot was166 offers/4 storefronts/0 multi-storefront
products. Its later197/5/9 follows the natural scheduled eBay refresh. It is
not an effect of this unreleased fix. Database category labels and public
product/variant eligibility are different scopes; raw DB category aggregates
must not be substituted for the public table. Original observations, prices,
source snapshots and timestamps are preserved. No freshness limit is extended.

## Prepared repair and validation

- Shared classifier accepts relevant risk already held in quarantine, while
  retaining the empty/unrelated-risk failure, all held rows and original guard
  evidence. Identity and owner checks remain before planning and execution.
- Shared reporting selects actual `changed_fields.stock`, covering mixed actions.
- Shared validation metrics use pence, matching the unchanged classifier and SQL.
- Existing source-hash regression pins are updated for precisely the two changed
  runtime files. Historical manifests, SQL, policy/approval fingerprints and
  receipts are not resealed or rewritten. No test file is added or removed;
  quality-gate inventory remains unchanged.
- Branch Preview deployment is disabled before push; shopping/ops production
  settings and all workflow schedules remain unchanged.

The three new unit regressions fail on original code and pass after repair.
Focused current suites104/104 PASS. Existing isolated PostgreSQL integration
2/2 PASS, including correct6.40-to8.00 acceptance and rejection of the original
miscount, plus forged/widened-authority, unchanged sentinel and rollback checks.
Windows checkout CRLF in the retained baseline SQL initially caused a lineage
preflight failure; the successful run used the unchanged Git LF bytes locally,
then restored checkout line endings. No SQL content is changed in the PR.
Quick1641 cases:1638 PASS,0 FAIL,3 pre-existing archive skips. Initial local
quick failures from missing isolated ops dependencies and old source-hash pins
were corrected using the existing locked dependencies and precise pin updates.
Final full gate4670 cases:4667 PASS,0 FAIL,3 unchanged archive skips. TypeScript,
ESLint, migration baseline, Next16.2.9 build and before/after Project Guardian
PASS. Inventory377 files (313 safe,60 isolated integration,4 artifact-bound;
73 quick) is unchanged. The final PR records exact-head CI and GitGuardian
results separately; local checks do not prove production recovery.

## Release boundary and closure condition

Incident remains OPEN pending scheduled recovery. After the verified release,
verify effective execution, DB postflight,
idempotency, Review Queue publication and actual freshness through normal
scheduled runs. Fit House's262 prepared plans are not applied.10Reps source
access and GitHub schedule delivery remain separate external blockers; the
existing independent observer needs its separately authorized operational
verification. No support message or notification has been sent.

Use `FIX VERIFIED — SCHEDULED RECOVERY PENDING` only after deployment and live
verification, when the required natural scheduled recovery is still pending.
Do not call this production incident resolved from local tests or a PR.

## Owner-approved release receipt — 7 December 2026

PR602 was marked ready and normally squash-merged with the exact approved HEAD
required by `--match-head-commit`; no security setting or bypass was changed.
Squash/main: `cc4041657efd6ff6f690f529d9715b7853e0b9d4`, merged18:31:54UTC.
Approved and released trees both equal `5b6fe02341bd6d2b0fb2b29a4f8b9be723ccd12b`;
the full tree diff is empty. Exact-head PR Quality Gate47889692379,
Guardian47889692211 and GitGuardian succeeded. Main Quality Gate
[47891734608](https://github.com/SupplementScout/supplementscout/actions/runs/47891734608)
and Guardian
[47891734713](https://github.com/SupplementScout/supplementscout/actions/runs/47891734713)
succeeded; the unchanged integration CI job was skipped. Completed local gates
were not repeated; Project Guardian passed before/after this evidence closeout.

Automatic shopping Production deployment `dpl_DVKj8xSV4UVHmEXwobaPwtJfZxhR`,
project `prj_nvEdQJHTuwd1QA2KhLCshs7a9p7c`, binds that exact main commit and
the public domain. It reached READY at18:32:27.734UTC (release T0).
Independent public GET readback at18:39:19–18:39:20UTC returned200 for `/`,
`/whey-protein` and `/pre-workout`, with expected titles and no Vercel error.
This verifies deployed code, not execution of the pending retailer refreshes.
No manual production business-data write or workflow dispatch was performed.

## Remaining systems — read-only follow-up

**GitHub schedule delivery:** worker cron `8,38 * * * *` still has latest observed
scheduled runs00:05:51 and07:54:11UTC on7December (47720115474,47775626258);
there is no later scheduled run at the post-release recheck. Watchdog47775443083
detected the worker gap. The retained delayed retailer runs and immediate runner
starts above localize the observed delay before execution, not to these repaired
retailer checks. GitHub documents that
[scheduled events can be delayed or dropped](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).
The exact provider-side cause is not exposed by the available API. The smallest
next action is GitHub Support investigation with these workflow/run times and
the retained cron evidence. No ticket was sent; no new scheduler, retry,
schedule change, freshness relaxation or mass dispatch is proposed here.

**Existing independent observer:** the public `/api/liveness` alias returned503
`DEPLOYMENT_PAUSED` at18:35:06.653UTC, before the function handler. This is
stronger evidence than the ambiguous `live:false` project field. The alias
resolves to older READY `dpl_FaFv33LHx4HKyem4xg3VeBbEK7k9`; the latest attempted
deployment `dpl_91YWnicEBinN8pWT4aZLRWh2iXtU` is ERROR, with build log
`STATE_PREFLIGHT_OR_BUILD_BLOCKED:BLOB_GET_HTTP_403` and
`node controlled-live-test.js` exit1. The underlying reason for that Blob403
is not established. The isolated tracked builder intentionally emits disabled
observer/notification switches and no Cron; Git deployment is disabled.
PR593's corrected runtime OIDC handling is already on main, but a shopping
deployment does not deploy this separate ops project. Reuse the existing
[Phase A operational procedure](WATCHDOG-CORRELATION-HARDENING-2026-11-19.md):
resolve the existing private-state access preflight, verify the corrected isolated
artifact in the separately owner-approved attended OIDC/notification test,
complete the documented temporary-bypass cleanup, then consider activation of
the existing observer through its existing approval gates. No authenticated
observer call, Blob/SMTP operation, unpause, activation or setting change occurred.
Alerts can expose missing events; they cannot repair GitHub's delivery service.
10Reps HTTP403 remains a separate external retailer blocker.
