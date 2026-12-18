# Shared watchdog correlation hardening

## 18 December 2026 — Current budget authorization

The owner authorized USD 5 per billing cycle for Schedule Liveness and
removed the earlier requirement to guarantee a USD 1 maximum. Vercel Spend
Management now has an active project budget for
`supplementscout-schedule-liveness` (`prj_TR72qIXovoOXaHuvW7fhwMViiJV9`).
The CLI readback confirms notifications at 50%, 75% and 100%, with project
production pausing at 100%. The closest native early warning is USD 2.50.
Vercel exposes no USD 3 threshold on this project budget. A before/after
comparison confirmed the other budgets were identical.

Vercel checks on-demand usage after included credit at intervals. Production
pausing can lag the reported threshold. Continue reporting actual costs for
the isolated project. The production release still requires a Vercel Support
response for the standard Cron Jobs HTTP 503, Phase A live evidence and
controlled recovery evidence with the existing execution safeguards.
[Project budgets](https://vercel.com/changelog/set-budgets-for-projects-and-products-in-spend-management)
· [Spend check timing](https://vercel.com/changelog/improved-hard-caps-for-spend-management)

## 18 December 2026 — Phase A controlled production result

The isolated trial deployment `dpl_3WrXCLnT44u7iZJZnaAnESQ7Jhoy`
reached READY and its build verified the exact 82-byte private Blob state.
At 10:03:23 UTC the one Bearer-free request returned the application's
`401 UNAUTHORIZED`. Both trial schedules were inactive before invocation.
The first schedule's one manual execution `schx_33EYJFD8ZGTXPC2MME5YN2RX9X`
reached the expected function at 10:03:39 UTC, then returned HTTP 503 in 8 ms.
The request and invocation records correlate by `5v882-1797588219491-633eeddef5a5`.
Runtime logs contain neither a reservation receipt nor an observation for that
request, so the exact preflight rejection, runtime Blob access, SMTP delivery
and deduplication remain unverified. The second schedule was not invoked.
[Trial deployment](https://vercel.com/supplement-scout/supplementscout-schedule-liveness/dpl_3WrXCLnT44u7iZJZnaAnESQ7Jhoy)

Cleanup restored the original active deny rule in Firewall version 4. CLI
readback recorded `paused=true` and both schedules inactive. The draft handler
emits a fixed preflight code for an authenticated rejection. Notification validation can name the
configuration field that failed without emitting credentials or tokens. The
diagnostic is local to the draft and leaves the closed trial's usage intact.

The owner approved one additional controlled attempt. Deployment
`dpl_5yFUBMwz4qEenvvoNBkrS6WYFLLq` again reached READY. The build verified the
same 82-byte state and passed all four configuration checks for the Cron
secret shape, SMTP sender approval, sender format and password format. The
one Bearer-free GET returned application HTTP 401 at 10:22:00 UTC. The native
first slot `schx_0D5TBYG8ZM30T5G8YZM2PJS6PW` returned HTTP 503 in 15 ms at
10:22:06 UTC. CDN and function invocations correlate by
`2phcm-1797589326122-27ed21272284`. Runtime log readback returned zero records
and the provider trace lookup returned 404. The Vercel Deployment Files API
confirmed that the uploaded diagnostic wrapper matches the qualified file
byte for byte. This consumed the separately approved attempt. The second
slot was left inactive. The
project readback confirms `paused=true`, enabled team OIDC, both schedules
inactive and the original deny rule restored in active Firewall version 6.
Runtime OIDC, private state writes, SMTP, deduplication and hourly delivery
still need production proof. [Additional trial deployment](https://vercel.com/supplement-scout/supplementscout-schedule-liveness/dpl_5yFUBMwz4qEenvvoNBkrS6WYFLLq)

The two request IDs above identify the outstanding provider investigation.
Ask whether the path target received a platform runtime OIDC header and which
component generated the 503, and why the completed function invocations have
no matching runtime logs or lookup trace. The builds and CDN records can be
inspected from the paused project without further scheduler execution.

The owner authorized a third bounded attempt with a diagnostic response map.
The sealed package SHA-256 was
`c7e968a65804474053fceba03cb58b38b7a987702d4fe06884f1981946a230b3`.
Nine files match released main `fbf3ea02c904f00f2e3431e913670dbcb5a54ad3`
byte for byte. The ops configuration only overrides the build command. The
other two files are the controlled build and runtime wrapper. Their uploaded
bytes match the sealed package. Fourteen local failure simulations exercise
the response map. The positive simulation admits the first request, accepts
one simulated SMTP send, suppresses the second and refuses a replay. The
controlled build simulation verifies the 82-byte state and the 20-minute
window with an empty legacy Cron list.

Deployment `dpl_AJFmemUU9Lb5wGgPNHCWnDiwPNHW` reached READY. Build logs
confirmed the original 82-byte state, all four credential-shape checks and
the 11:15:59.306–11:35:59.306 UTC window. Both trial schedules were disabled
before their manual test. The only Bearer-free request returned the
application's HTTP 401. The first native execution
`schx_4R6MQ5097TSVX37TQJEVHZRRT5` fired at 11:19:17.905 UTC. The function
metric records HTTP 503 in 14 ms for request
`czt9k-1797592757906-e6c149df4a7e`. None of the mapped diagnostic statuses
appeared. Runtime logs returned no matching records and the trace lookup
returned 404. The private state still has its original size and SHA-256. The
new trial receipt prefix is empty. The second schedule has zero executions.
Firewall version 10 restores the exact deny rule. The project is paused and
both schedules are inactive. [Diagnostic deployment](https://vercel.com/supplement-scout/supplementscout-schedule-liveness/dpl_AJFmemUU9Lb5wGgPNHCWnDiwPNHW)

The third request gives Vercel Support a deployment with byte-verified
diagnostics. Ask which layer generated the unclassified 503, which Build
Output handler was selected, whether the runtime OIDC header reached that
handler and whether the scheduler preserved the handler response status on
the deployment hostname. Successful build-time OIDC and the control 401
remain verified. End-to-end runtime observation, SMTP, deduplication and
hourly delivery still require production proof.

The current trial usage readback rounds to USD 0.00 after credits and shows
one scheduler execution. The second execution is still settling. Prior project
usage was USD 0.0336. At published IAD rates, 744 hourly invocations with the
configured 45-second maximum, one active vCPU and 2 GB memory cost up to
USD 1.38756 in compute alone before storage and request charges. The current
USD 5 project budget is recorded above. [Function pricing](https://vercel.com/docs/functions/usage-and-pricing)

## 18 December 2026 — Phase B read-only recovery qualification

`node scripts/automation-schedule-recovery-dry-run.js` evaluates the Watchdog
and Review Queue Worker against the existing schedule grace thresholds. It reads
recent main-branch history and separately checks each nonterminal run status so
an older queued or running job cannot be missed by the history time filter.
Incomplete, stale or mismatched metadata stops qualification. A recent alternate
delivery applies a cooldown. A delivered run with a failed conclusion calls for
execution triage. The command has no dispatch or write capability.

A candidate records the most recent expected UTC occurrence past the delay
allowance, the workflow ID and the `main` workflow definition's Git Blob SHA.
The allowance is the gap between the two existing age thresholds. Missing
source, an unsupported calendar, a cadence mismatch or an occurrence outside
the verified run-history window stops qualification. The expected occurrence
comes from the calendar. GitHub run metadata only identifies when GitHub
created a run. Admission still needs an independent race-proof binding for
a native event that arrives after recovery.

The production metadata check on 18 December identified Watchdog run
`50229565392` as delivered with a failed conclusion and Review Queue Worker run
`50253481824` as delivered successfully. Both decisions withheld dispatch.
[Watchdog](https://github.com/SupplementScout/supplementscout/actions/runs/50229565392)
[Review Queue Worker](https://github.com/SupplementScout/supplementscout/actions/runs/50253481824)

At 10:45 UTC the production dry run found a Review Queue recovery candidate
for the 09:38 UTC occurrence and withheld dispatch. A separate provider probe
used the existing Production OIDC session and the real private Blob SDK on
one temporary `phase-b/validation/515554c1-c5bd-4302-84bc-c07093534e72.json`
object. Both simulated execution contenders read the same origin ETag. Both
submitted a conditional write. The outcomes were `EXECUTION_RESERVED` and
`ADMISSION_LOST_RACE`, with exactly one durable execution receipt. The probe
made zero GitHub dispatch requests. Listing confirmed deletion of the test
object. Firewall version 8 restored the original rule at 10:50:22 UTC. The
project remained paused with zero active schedules. The real GitHub runner and
the isolated admission function still require an end-to-end qualification.

A creation gap qualifies only as a candidate. Before enabling dispatch,
scheduled and recovery runs need a shared durable admission claim ahead of
execution. After a recovery run finishes, its concurrency group can admit a
late native run. The Review Queue worker keeps its existing request approvals
and guarded execution. Phase A live proof and admission race proof still
gate production recovery.

The draft puts the Watchdog's scheduled and recovery dispatch paths behind the
same admission contract when `SCHEDULE_ADMISSION_ENABLED` is set. Both the
GitHub repository gate and the isolated Vercel function default to disabled. The
function verifies GitHub's OIDC signature, audience, repository IDs, caller and
reusable workflow references, first attempt and current run metadata. Its
GitHub App token remains read-only. Only the separate admission job requests
`id-token: write`. Existing manual and owner-approved execution paths retain
their exact request checks.

GitHub's repository configuration returned `use_default: true` for OIDC
subject claims. Metadata from the existing Watchdog schedule, Review Queue
fallback and both manual dispatch paths matched the exact workflow paths,
repository ID, `main` branch and first-attempt fields checked by admission.
These reads verify the configured subject template and REST record shape.
The runner still has to present a live token in the controlled release test.

Draft PR #717 wires Review Queue's native schedule, eligible Watchdog fallback
and marked single-request dispatch to the same admission workflow. The
separate `SCHEDULE_REVIEW_QUEUE_ADMISSION_ENABLED` repository variable is
unset by default. The draft pins the entire proposed workflow and tests that
removing only the new admission input, gate, and jobs restores the exact
owner-reviewed workflow digest. The existing owner decisions, exact request
requirements and worker steps stay in force. A production release requires
review of the proposed digest and controlled GitHub runner evidence.

A late native Watchdog can emit a completed event after admission skipped
its monitoring job. The read-only fallback preflight verifies the exact
upstream Watchdog job and uses the existing stale-schedule check before
claiming the queue reservation. This avoids claiming the slot for a fallback
that would intentionally defer to a routine queue run. The admitted worker
keeps its owner audit and resource checks. The simulation makes native,
fallback and marked dispatch deliveries read the same ETag and allows one
execution reservation.

The isolated project claims one execution window per workflow through an
origin read and ETag conditional write to its private Blob. The ledger retains
dispatch reservations and execution receipts. A recovery dispatch requires a
matching single-use intent. Review Queue also binds the intent to the exact
approved execution request UUID. A 15-minute execution cooldown spans schedule
boundaries. GitHub concurrency can keep a native run queued beyond that
cooldown. When a native run claims a later window after a recovery, admission
reads the recovery run named by its durable receipt. Admission skips the
native run if GitHub created it before or at the verified completion time.
Missing or mismatched completion evidence withholds execution. A native run
created after confirmed completion can proceed through the original ETag
check. The simulation covers a native run created at 00:11 UTC during a
recovery that ends at 00:30 UTC, with admission delayed until 00:36 UTC.
The origin read, recovery-completion lookup and conditional write share the
same 3.5-second deadline. A lookup that consumes that deadline cannot start
another write window. The regression advances elapsed time during the lookup
and verifies that the ledger contains only the previous execution receipt.
The independent observer checks the exact Watchdog and Review Queue execution
steps. If admission completes successfully and the requested job is skipped,
the observer retains the scheduled run ID and reports unverified execution.
A missing ledger, a lost CAS race or an unconfirmed write issues no
permission to run. Offline tests forced both contenders to read the same
ETag, allowed one execution, refused retries after an ambiguous committed
write and kept exact request binding. The draft sender supports Watchdog and
the owner-approved Review Queue schedule recovery on `main`. It checks fresh
run evidence and the exact workflow Blob SHA pinned at build time. The existing
GitHub App then uses a separate repository-scoped Actions-write token for a
single dispatch to the selected workflow. A committed reservation allows one
dispatch per affected workflow and occurrence. A failed or ambiguous response
leaves the reservation in force. GitHub's returned run ID is mandatory for
admission of a Review Queue recovery. All dispatch and admission flags default
to disabled. Real GitHub runner and isolated function evidence is pending.

Production artifact readback on 18 December bound each archive to the SHA-256
published by GitHub. The native and Watchdog-triggered Review Queue audits
each covered 455 historical decisions with zero approved queued requests and
zero execution calls. The contemporaneous Watchdog artifact contains no
execution request UUID field. These reports describe existing runs. A missed
Review Queue tick cannot obtain current queue eligibility from them.
[Native Queue](https://github.com/SupplementScout/supplementscout/actions/runs/50253481824)
· [Queue fallback](https://github.com/SupplementScout/supplementscout/actions/runs/50296270579)
· [Watchdog](https://github.com/SupplementScout/supplementscout/actions/runs/50295610708)

A Review Queue recovery dispatch needs a durable GitHub acceptance
receipt binding the intent to the exact run ID. An early runner receives a
pending decision before execution admission. Its client checks once more
after a bounded wait. A receipt without a run ID, a different run ID, an
unconfirmed response or an unavailable admission endpoint withholds
execution. The tests cover a runner arriving before the receipt write and
preserve the existing owner and resource checks.

The owner authorized the App to request an ordinary Review Queue pass after a
missed occurrence. Vercel stores the batch scope on the existing reservation.
Admission ties that scope to the signed runner identity, the exact
`workflow_dispatch` intent and the accepted GitHub run ID. The admission
workflow exposes the batch result only after the atomic execution reservation
wins. The runner checks its GitHub event and reuses the scheduled worker's
ordered batch of up to five queued requests. The owner audit and the adapters'
fresh approval status, fingerprints, expiry, resource limits and idempotency
checks apply to each selected request. Vercel has no queue or production database
credentials. A manual dispatch still requires its original exact UUID.

On 18 December at 13:34 UTC, the dry run found the 12:08 UTC Review Queue
schedule gap after the ordinary 30-minute cooldown had elapsed. GitHub's
job metadata confirms that the fallback created at 12:34:22 UTC ran the
queue execution step successfully. The revised policy withholds a dispatch
candidate if a fallback was created at or after the expected occurrence.
It records the fallback's run ID and conclusion for inspection. This rule
also withholds qualification for a failed fallback and leaves the native
schedule warning and the shared execution reservation in place. At 13:35
UTC, the revised dry run returned `HOLD_REVIEW_QUEUE_FALLBACK_PRESENT` for
the same occurrence and identified run `50296270579`. The Watchdog decision
remained `HOLD_NATIVE_EXECUTION_FAILED` for run `50295610708`. Neither dry run
had dispatch or production write capability.
[Queue fallback](https://github.com/SupplementScout/supplementscout/actions/runs/50296270579)
· [Watchdog](https://github.com/SupplementScout/supplementscout/actions/runs/50295610708)

At 13:36 UTC the Phase A observer ran locally with fixture App authentication
and six read-only GitHub CLI API calls for the two platform workflows. It
detected the missing native Review Queue schedule, linking the last native
run `50253481824`. It separately detected the failed Watchdog execution on
run `50295610708` while classifying the Watchdog schedule delivery as healthy.
The report was an alert candidate and did not invoke SMTP. This verifies
classification on real metadata through a local observer.

When Watchdog recovery is enabled, the observer evaluates it before SMTP and
reserves the full 14-second notification window. A fresh dispatch reservation
defers a gap alert for up to 30 seconds while another observer records the
outcome. A recorded GitHub acceptance with the exact run ID permits up to
30 minutes for execution. After that grace period, deferral requires the
execution receipt for the same occurrence and a successful Watchdog step on
the first GitHub run attempt. Successful admission alone does not supply that
evidence. Failed, unconfirmed or expired recovery leaves the gap eligible
for the existing notification rules. The raw observation retains the natural
schedule result. Other alerts and previously open notification incidents
remain eligible under the same notification rules.

GitHub may start the runner while the observer is recording its dispatch
response. If the runner's reservation changes the Blob ETag first, the observer
refreshes the ledger and tries the receipt write once within the original
deadline. Both records survive. The observer still sends a single dispatch
POST, and an ambiguous receipt-write failure stops the write attempt. The
regression forces the runner to commit between the receipt read and write.

With Watchdog recovery enabled, the existing notification CAS also retains
up to 24 changes in recovery decision, including the occurrence, GitHub run
ID and receipt outcome when known. Repeated decisions occupy one entry. This
uses the normal notification state write and its existing size and timeout
limits. A blocked or failed notification state write leaves the decision in
the runtime report. The admission ledger remains authoritative for execution
claims and dispatch outcomes.

After minting its scoped dispatch token, the sender rechecks the workflow ID,
active state, exact bytes on `main`, recent run history and all five active run
statuses. An updated definition, disabled workflow, or newly queued, running
or completed native delivery withholds the dispatch before the Blob reservation.
An incomplete read, changed occurrence or exhausted deadline also withholds
dispatch. These eight reads run in parallel for a qualified candidate within
the original deadline. GitHub resolves `main` when dispatching, and the shared
CAS protects execution if a native run arrives after the last read. The
regression simulates a workflow disable, ID change and byte change while
minting the token, and verifies zero reservations and zero dispatches for each.

### Controlled production verification for Review Queue

The Draft authorizes offline qualification. Before any production dispatch
trial, obtain the Vercel Support response required for the isolated monitor,
qualify Phase A in its separately authorized window and review the exact
release on `main`. Verify the USD 5 project-only Spend Management action and
the current isolated deployment, Firewall version and GitHub variables. Keep
the ordinary queue's writer concurrency group and owner approvals in force.

1. Verify the isolated admission endpoint and its initialized durable Review
   Queue ledger. Reuse the existing private Blob and runtime OIDC. Preserve an
   existing ledger and leave the Review Queue admission variable unset until
   the endpoint is verified. Confirm the GitHub App can mint the expected
   repository-scoped token without adding database credentials or secrets.
2. In a separately authorized window, set the GitHub
   `SCHEDULE_REVIEW_QUEUE_RECOVERY_ENABLED` variable to `admission-only` and
   enable the shared Review Queue admission gate. Set the same mode on the
   isolated Vercel receiver and sender for the duration of the window. The
   origin ledger records `admissionOnly: true` on the intent at reservation
   time and carries it into the execution receipt. Admission may succeed for
   that run, with `review_queue_admission_only` as evidence. The business
   execution job stays skipped even if an approved item is waiting or either
   environment subsequently switches to live recovery. The canary consumes
   the slot and leaves the schedule-gap alert eligible under normal rules.
3. Let the live coordinator evaluate one real eligible missing occurrence
   during the authorized window. Record the expected UTC occurrence, scoped
   App dispatch result, returned run ID, Blob dispatch and execution receipts,
   and the GitHub admission and skipped worker conclusions. If the native
   delivery or fallback appears during the pre-send check, expect zero
   dispatches. If a competing delivery reaches admission after dispatch, verify
   that only one claimant can execute and preserve both decisions as evidence.
   A successful single-run canary leaves live overlap proof pending when no
   competing delivery arrives. Treat missing run IDs, conflicting receipts and
   uncertain outcomes as a stop condition. Never send a second dispatch for the
   same occurrence.
4. Restore the pretrial variables, sender state and any temporary firewall
   change as soon as the result is captured or the window expires. Confirm
   the automated sender is disabled and check ordinary native or fallback
   Review Queue and retailer runs. Review the exact runner and race evidence
   before separately changing the GitHub and Vercel recovery mode to `true`.
   Production evidence must include a safely processed approved request or a
   verified empty queue, along with the actual monitoring cost.

## 18 December 2026 — Phase A controlled-test qualification

The 17 December production build verified build-time OIDC and the exact
82-byte private notification state. The deployed classifier treats four jobs
skipped during the PPLabs schedule as incomplete. Replaying those same GitHub
job records and their exact workflow definition with the current main
classifier returns `EXPECTED_SKIP` for all four. Bind the next controlled
test to the current released classifier before using the request allowance.
[Controlled deployment](https://vercel.com/supplement-scout/supplementscout-schedule-liveness/9cgyDZpkJ7XRPumex6iMDNfhdSmu)
[Scheduled run](https://github.com/SupplementScout/supplementscout/actions/runs/50193212401)

The isolated observer uses the same profile activation predicate as Watchdog.
For the controlled release, set `PPLABS_REFRESH_ENABLED` in the isolated
Production environment to the verified GitHub repository variable. This
enables observation of the existing schedule. Apply the same configuration
change to the observer when the owner changes that GitHub gate. The observer
keeps its existing metadata permissions.

Runtime OIDC, authenticated observation, SMTP acceptance and inbox delivery,
private state writes and suppression still require the controlled test. Its
limits are one unauthenticated GET, two authenticated GETs and one SMTP attempt.
The production schedule and automated recovery remain pending live verification.

## 3 December 2026 — PR593 request-scoped runtime OIDC correction, same Draft

Independent review accepts dependency HEAD `340c88e478dd4e20b7baa3479581ba4333e759b7`
/ tree `9b04c5c6a3963d316e09e2c9db7d8b9a348842d6` technically, not for merge.
That exact package/lock is preserved. Owner authorizes the concrete runtime
contract correction in the same PR; no deployment or live authentication test.

The installed OIDC3.8.10 `getContext()` reads Vercel's request context symbol.
Its synchronous token helper also falls back to process.env; its asynchronous
helper can refresh through local CLI credentials. Neither token helper is used
by the runtime correction. After method/path, CRON_SECRET, enabled Production
and environment-isolation guards, the handler reads `getContext().headers`.
For the standalone Node Build Output handler, the same documented platform
`x-vercel-oidc-token` on `req.headers` is supported. Matching sources agree;
conflicting values, arrays and duplicate raw header fields fail closed. The
boundary relies on Vercel's injected header, the existing authenticated caller
gate, and Blob's cryptographic/provider-side store authorization. Client-supplied
data or decoded claims never grant store access.

One bounded compact JWT must have a parseable protected header/payload, a signed
algorithm and a nonexpired numeric exp. Existing locked jose performs decoding;
this is syntax/expiry screening, not local signature/issuer/audience verification.
Blob remains responsible for token and isolated-store authorization. There is no
JWKS/network verification, token issuance/exchange, refresh or new dependency.
The token is copied into a fresh local notification env and passed explicitly as
the existing SDK `oidcToken` option, together with the existing fixed store ID.
The shared env, process.env and GitHub observer env are not modified. Tokens are
not cached, logged, persisted or returned. No environment-token fallback exists
for runtime requests; the unchanged controlled build still uses build-time env
OIDC for its single exact-state preflight.

The existing fail-closed notification validator is unchanged. HTTP503 retains
NOTIFICATION_CONFIGURATION_REQUIRED with only a fixed reason:
RUNTIME_OIDC_MISSING, RUNTIME_OIDC_INVALID, RUNTIME_OIDC_AMBIGUOUS or
NOTIFICATION_CONFIGURATION_INVALID. Unauthorized/disabled/isolated requests do
not resolve tokens or perform I/O. Read-only GitHub permissions, fixed recipient,
CAS, durable pending, suppression/recovery, request/time/size limits and empty
Cron remain unchanged. The closure test permits only the two existing direct
packages plus already-locked OIDC/jose, and proves all imports resolve inside
the isolated emitted function.

Before the correction, three new regressions fail on the accepted reviewed
runtime: header/context-only authentication returns503, sanitized diagnostics
are absent, and an old env token is reused when the next request has no token.
Afterward,102 focused tests pass. Actual SDK context uses AsyncLocalStorage
fixtures; consecutive and concurrent calls remain isolated. The real private
Blob SDK wire test matches each request's authorization on GET and conditional
PUT, preserves412/CAS behavior and rejects provider403 without writes or SMTP.
MockAgent disables network; no live token, SMTP or state operation occurs.
Existing test-file inventory is unchanged. Final gates/commit evidence are on
PR593; no unrelated historical audit is repeated.

Storage consideration is now explicit in the canonical cost table below:
the unchanged32-package runtime is about11.6MB uncompressed, with a conservative
allowance for two retained ops deployments of up to16MiB each in both Deployment
Storage and Functions Storage for a full month. The USD0.007 rounded allowance
raises the conditional20%-inclusive estimate to USD0.978043. Pausing does not
stop storage charges. No retention/deletion or billing setting is changed; the
model is conditional on retained count, measured storage/usage and existing
limits, not a provider-level cost guarantee.

The previous503 could reflect SMTP format, missing runtime OIDC or both; this
code fix does not establish the original live cause or verify the replacement
password. The existing deployment remains paused, the original state remains
owner-verified82 bytes, and temporary bypass cleanup below remains pending.
The next attended test must use separately approved released corrected code
and a newly bound artifact, preserving the short buildCommand procedure.
No merge, deployment, unpause, active Cron, credentials change, live OIDC/SMTP,
Blob/DB write, retailer execution or Phase B. INCIDENT OPEN PENDING OPERATIONAL VERIFICATION.

## 3 December 2026 — isolated ops dependency security correction, Draft only

Owner-reported attended test evidence is retained, not rerun: deployment
`dpl_FaFv33LHx4HKyem4xg3VeBbEK7k9` READY; build-time exact Blob state/OIDC
preflight PASS; unauthorized GET401; authenticated GET503
NOTIFICATION_CONFIGURATION_REQUIRED. Owner reports the project paused and the
82-byte state unchanged. The replacement SMTP app password was independently
checked by ChatGPT at15:14:23 UTC as Sensitive/Production-only. Its behavior in
a fresh deployment remains untested. This task does not unpause or redeploy.

### Minimal durable dependency correction

[GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5)
affects Zod below4.6.6. Official npm metadata confirms patched4.6.6 and its
published SHA512 integrity, recorded in the ops lockfile. Existing Blob2.8.1
resolves OIDC3.8.10, CLI config0.3.1 and exact Zod4.1.11. Latest Blob2.9.0 still
requires OIDC^3.6.1; newest matching OIDC remains3.8.10 with that exact vulnerable
CLI config pin. Official metadata for the0.3.x line identifies0.3.6 as its first
release requiring patched Zod;0.3.1 through0.3.5 retain the vulnerable pin.

Only `ops/schedule-liveness/package.json` adds the version-specific override
`"@vercel/oidc@3.8.10": { "@vercel/cli-config": "0.3.6" }`; its lock changes only
CLI config0.3.1 ->0.3.6 and external Zod4.1.11 ->4.6.6. The CLI config bundle
also changes its embedded Zod4.1.11 to patched4.6.7; merely overriding external
Zod would leave the embedded vulnerable implementation intact. The real bundled
schema regression reproduces129 issues before the upstream fix and one bounded
size error afterward. OIDC's four CLI config imports and schema/encode APIs stay
compatible. Blob2.8.1, OIDC3.8.10, Nodemailer10.6.3, xdg-app-paths5.5.1 and all
other resolved packages remain unchanged. No downgrade, force audit fix or root
dependency change; the separately reviewed runtime boundary correction is above.

Clean `npm ci --omit=dev --ignore-scripts` succeeds. `npm ls` confirms the exact
chain and scoped override. `npm audit --omit=dev` reports zero vulnerabilities,
including zero high/critical. The new real-chain regression fails before the fix
on Zod4.1.11, then passes real CLI config parsing, validation, passthrough,
encoding, bounded bundled validation and fixture-only OIDC token lookup after
the fix. Existing notification/metadata, private SDK get/put,
cache bypass, OIDC, ETag/412, retry/abort and delivery safety tests pass97/97,
without live credentials or network connections. Test file inventory is unchanged;
final quick/full and exact-commit CI results belong on the Draft PR.

The actual isolated builder emits disabled flags, retry0 and an empty Cron.
Runtime dependencies remain32. Fresh function contents grow from1,567 to1,751
files,9,321,590 to11,570,444 uncompressed bytes; sum of individually gzipped file
sizes grows from2,389,931 to2,986,614 bytes (comparison metric, not a provider ZIP size).
The root package and lock hashes are unchanged; no shopping bundle source or
import changes. Local validation uses Node24.18.0 (npm warns about the exact22.x
engine); existing PR CI targets Node22. Runtime resource settings remain
2048MB/45s and the observer/cadence/request limits are unchanged, so the existing
compute/cadence assumptions stay unchanged; the retained-artifact storage
allowance is included in the updated canonical budget table below.

### Configuration gate before any next deployment artifact

No next deployment artifact is prepared here. Reuse the already validated
`controlled-live-test.js` / short matching buildCommand procedure only after
separate exact-commit/artifact owner approval. The previous artifact remains
historical and still contains the old dependency lock; never deploy it as fixed.

The unchanged notification validator requires both runtime switches true,
Production, sender authorization exactly `true`, a lowercase permitted sender
at supplementscout.co.uk, exactly20 lowercase SMTP password letters, a valid
store ID, nonempty `env.VERCEL_OIDC_TOKEN`, retry string `0`, and no legacy Blob
token. CRON_SECRET must be at least32 characters; the handler also rejects
inherited shopping/admin/retailer credentials. No secret values were accessed.

The reviewed contract mismatch is corrected above: [Vercel documents runtime OIDC
in the request header](https://vercel.com/docs/environment-variables/system-environment-variables#vercel_oidc_token),
whereas the old handler required the environment variable before invoking the
SDK. An offline fixture against that old boundary with
all other valid fields but no env OIDC returns CONFIGURATION_REQUIRED; adding a
fixture env token returns READY. Build-time OIDC PASS does not establish runtime
env availability. This does not prove the cause of the previous live503; it is
a separately recorded historical failure; the corrected boundary still requires
an authorized live test before any operational-success claim.
The password replacement alone cannot establish successful configuration or mail.

### Cleanup of the specific attended-test protection bypass

CLI `vercel curl` created an automation bypass for the authorized negative GET
against the deployment above. After controlled testing, revoke only that
temporary entry on project `prj_TR72qIXovoOXaHuvW7fhwMViiJV9`, team
`team_1RQu0vdcBjVpCZcW3JqGdZcz`: Settings -> Deployment Protection -> Protection
Bypass for Automation. Match its creation time/CLI label to that test; do not
display/copy its secret. If metadata cannot identify exactly one entry, retain
it pending owner identification rather than revoke unrelated entries. No bypass
ID is available in the retained evidence. Keep normal Deployment Protection/SSO
enabled and the project paused; do not run another GET merely to test cleanup.
Revocation is a credential change, not performed by this task. Cleanup remains
pending; no secret was exposed and no bypass was created by this task.

This Draft branch alone has Git Preview disabled through the existing root
`vercel.json` branch map. No changes to main, merges, production deployment,
unpause, Cron, credentials, OIDC issuance, SMTP send, Blob/DB state, retailer
execution or Phase B. INCIDENT OPEN PENDING OPERATIONAL VERIFICATION.

## 3 December 2026 — Phase A notification completion, offline Draft

**PR592 independent-review correction (same Draft):** reviewed HEAD
`0cc632eb00e37a7f6ea1f7fd3516d538ab920b1a` / tree
`af77635b1f8dac371760d06069ee3e74f9a97619` incorrectly required a numeric run ID
for recovery while the shared observer returns strings. Before changing that
runtime, the corrected fixture and an actual observer-to-notification lifecycle
test both failed at recovery (UNCHANGED instead of SMTP_ACCEPTED, incident held).
Recovery now requires a string starting1–9 and containing ASCII digits only;
there is no numeric coercion, whitespace normalization or new observer behavior.
Fixtures use the actual string contract. The deterministic observer regression
passes unmodified report objects through in-memory delivery/state: new incident,
same run, different run ID, one recovery/removal, healthy suppression and later
recurrence. Negative cases retain incidents for invalid/missing IDs, UNKNOWN,
incomplete execution, missing publication, timestamp or owner-attention failures.
Focused96 PASS (notification31 + observer65), quick1586/full4612 PASS,0 FAIL,
3 historical SKIP; exact-HEAD CI results belong to the same Draft PR. Test-file
inventory/seal is unchanged.
Transport, conditional-write/ambiguity safeguards, runtime limits, dependencies,
USD0.808036/0.969643 model and all activation/provisioning prohibitions remain.

PR591 is CODE RELEASE VERIFIED / NOT ACTIVATED at main
`2a862b5bfe1617e1048f6750b8d8e7b2c770afca`, tree
`951ac9117fd582606984fe8c76f55d233eebb05a`. Its assessment, release and commercial
recoveries are not repeated. The dated owner approval (SHA256
`40ca18d94676063a9cda566e9f4469cbd9173c1fa26c96b75aeddd84077aef22`) authorizes
one offline Draft, existing Purelymail, maximum incremental USD1/month, no upgrade,
new provider or additional paid subscription. It authorizes no activation or live
SMTP connection. The earlier Draft-only history below remains historical.

### Minimal isolated runtime and durable delivery boundary

The existing observer/shared liveness policy, hourly cadence, 71-request ceiling,
28-second metadata deadline, response limits and selected-profile completeness stay
unchanged. One operational module adds delivery policy and its two provider edges.
Only the standalone package adds locked `@vercel/blob@2.8.1` and
`nodemailer@10.6.3` (32 total locked production packages, Node >=20 compatible with
the existing Node22 runtime). Root dependencies, application imports, public
queries, client runtime, retailer jobs and native schedules are unchanged.
The existing CI installs the separate runtime lock with `--omit=dev --ignore-scripts`;
it receives no operational credentials. No new workflow is introduced.

Retained configuration/repository evidence establishes no reusable isolated
notification state; the shopping database is excluded, not inspected. The only
proposed durable resource is a private Blob store connected exclusively to the
future operations project, containing `phase-a/notification-state-v1.json`.
Nothing is provisioned. The fixed pathname, 32KiB body limit, version and known
profile keys bound storage; no append-only notification history or per-run objects.
No automatic deletion, TTL, reset, expired-lock stealing or missing-state bootstrap.
An absent object returns INITIAL_STATE_REQUIRED, preserving the possibility that
incident/delivery history was lost rather than silently treating it as a first run.

[Private storage](https://vercel.com/docs/vercel-blob/private-storage) and the
[current SDK contract](https://vercel.com/docs/vercel-blob/using-blob-sdk) support
`access: private`, `get(..., useCache:false)`, returned body ETag and conditional
`put(..., allowOverwrite:true, ifMatch:etag)`. An old/cached body can never authorize
delivery without the matching successful CAS. Initial owner-controlled creation
uses `allowOverwrite:false`, not an unconditional replacement. The pinned SDK
supports these options; a network-disabled MockAgent regression exercises its
actual cache-bypass URL, conditional header and HTTP412 exception. The exception
is detected with the SDK's constructor (its `.name` is still Error), not by string
matching a provider message. Runtime writes use explicit Vercel OIDC/store ID;
no static Blob token or production DB credential is accepted. SDK retries are
pinned to zero and configuration fails closed if the retry guard is absent.

Durable state keeps the last observed UTC time, one last-notified condition per
known profile, last reserved email UTC hour and at most one unresolved delivery.
Incident identity is the fixed profile/workflow; meaningful condition includes
status, execution/publication result and sorted reason codes. New run ID, age and
observation timestamp alone cannot generate another incident email. Original
report signatures are diagnostic only; they do not authorize sending.

Before SMTP, one CAS reserves the entire consolidated change set and deterministic
Message-ID. A conflict never sends. Accepted completion CAS acknowledges the
notified profile signatures; a change deferred within the same UTC hour is not
acknowledged and remains eligible next hour. At most one SMTP attempt per UTC
hour across invocations; no healthy or unchanged hourly reports. A partial report
cannot clear incidents. UNKNOWN remains an incident, never recovery. Recovery
requires the existing HEALTHY selected natural-run metadata, complete execution,
run identity/time and required publication success. Email explicitly says this is
metadata recovery, not verified commercial freshness or durable publication proof.

Known SMTP rejection, SMTP timeout, unknown acceptance and no-attempt deadline
cases have distinct outcomes. Each retains the reservation and requires owner
attention; none automatically retries. A process death with RESERVED state,
ambiguous reservation write or SMTP acceptance followed by failed completion
persist also blocks automatic sending. The report returns HTTP503, a fixed status
and reserved Message-ID, without raw provider errors. Future observations retain
the unresolved changes and report DELIVERY_UNRESOLVED. Recovery of delivery state
requires a separately authorized, exact-state reconciliation after inspecting
Purelymail logs/Message-ID; never delete/reset the object to resend. This module
does not add a reconciliation executor or claim exactly-once SMTP delivery.

### Fixed Purelymail transport and complete deadline

[Purelymail server settings](https://support.purelymail.com/support/solutions/articles/159000430778-server-settings-imap-smtp-pop3-and-managesieve-protocols)
and [scoped App Passwords](https://support.purelymail.com/support/solutions/articles/159000412945-how-to-create-and-scope-app-passwords-imap-smtp-only-dav-)
specify `smtp.purelymail.com:465` with implicit TLS and a dedicated SMTP-only App
Password. No mailbox password, IMAP/POP3/DAV/Sieve, external SMTP host, arbitrary
recipient, CC/BCC, attachments, remote/file content, template input or debug logger.
Recipient/envelope are fixed to `marcus@supplementscout.co.uk`; From equals the
single configured, owner-authorized existing mailbox at supplementscout.co.uk.
Address/password syntax and an authorization switch are fail-closed configuration
checks, not proof of provider permission or SMTP-only scope. Those remain owner
verification gates. The App Password must be stored without formatting spaces.

[Vercel Node Functions allow port465](https://vercel.com/kb/guide/serverless-functions-and-smtp).
Nodemailer is awaited and receives an absolute seven-second AbortSignal supported
by the pinned transport; no background sends/custom SMTP protocol. TLS certificate
verification is mandatory, minimum TLS1.2. DNS/greeting limits2s, connection/socket
limits3s are inside that absolute send budget. Accepted recipient plus final250
is SMTP_ACCEPTED, never confirmed inbox delivery. No response text or credentials
are logged or persisted. A later inbox test needs separate explicit authorization.

The total function ceiling increases from30s to45s specifically for notification
work: metadata28s + notification14s fits within a44s handler deadline/45s function.
One state GET2s + reservation PUT2s + SMTP7s + completion PUT2s =13s, with one-second
notification margin. Insufficient remaining time prevents reservation/sending.
Each state request/body stream has the abort signal; no SDK or SMTP retry. Limits
are at most one state read, two conditional writes and one SMTP attempt per call.
The report stays <=16KiB, email text <=8KiB and pending state <=32KiB. Both enable
flags remain false in emitted output, retries zero, Git deployment false, Cron
lists empty, and this Draft branch is explicitly excluded from shopping Preview.

### Conservative 31-day incremental budget model

The original USD 1 ceiling applied when this estimate was prepared. The
current USD 5 authorization and project budget are recorded above. The
original estimate used owner-supplied billing evidence through 3 December
08:00 UTC. Available credit and tax treatment were unverified at that point.

Assume744 hourly observations and a full duplicate of each (1488 invocations),
the unchanged hard71 GitHub attempts/call, full45s memory residency at2GB and a
conservative **modeled**, not enforced, one active CPU second/call in iad1. A local
cold import of observer/SDK/SMTP used about375ms CPU/354ms wall and74MB RSS; this
is offline evidence, not production load or a CPU billing upper bound.
SMTP reservations cap attempts at744/month despite duplicate invocations.
The operations Git deployment remains disabled; allow two charged Standard-build
minutes/31days for a separately approved deployment, not every shopping commit.

| Incremental item | Bounded count/model | USD/31days |
| --- | --- | ---: |
| Function invocations | 1488 at0.60/million | 0.000893 |
| Active CPU | 1488 seconds at0.128/hour | 0.052907 |
| Provisioned memory | 37.2GB-hours at0.0106 | 0.394320 |
| Private state storage | One32KiB object at0.023/GB-month | <0.000001 |
| State reads | <=1488 simple operations at0.40/million | 0.000596 |
| Conditional write attempts | <=2976 advanced operations at5/million | 0.014880 |
| Purelymail incremental mail | <=744 attempts; conservative external send+receipt and bandwidth/storage | 0.196440 |
| Standard builds allowance | Two charged minutes at0.014 | 0.028000 |
| Retained deployment and function storage | Two deployments,16MiB in each of two categories, full month at0.10/GB-month; rounded up | 0.007000 |
| Network/CDN allowance | Bounded reports/state/messages, request overhead and transfer reserve | 0.100000 |
| Basic logging allowance | <=1488 compact reports; no drains/Plus | 0.020000 |
| Subtotal | No reliance on included credits/free mail | **0.815036** |
| Additional20% contingency | Tax/measurement allowance; actual tax remains unverified | **0.163007** |
| Planning total | Assumptions above | **0.978043** |

Rates: [Functions](https://vercel.com/docs/functions/usage-and-pricing),
[Blob](https://vercel.com/docs/vercel-blob/usage-and-pricing),
[networking](https://vercel.com/docs/manage-cdn-usage),
[builds](https://vercel.com/docs/builds/managing-builds),
[deployment/function storage](https://vercel.com/docs/deployment-storage),
[Purelymail advanced pricing](https://purelymail.com/advancedpricing).
Deployment and Functions Storage are each0.10/GB-month at Pro list rates;
Vercel sums daily maximum retained storage. The storage allowance models at most
two16MiB deployments in each category (USD0.006711, rounded to0.007), including
paused retained output, without free allowance/deduplication. More retained
deployments, larger stored outputs or more regions require a new usage review.
No deployment deletion/retention adjustment is authorized here. Existing owner
Pro/headroom and Purelymail billing confirmations are reused, not re-audited.
Existing Purelymail annual base fees/seats are not new incremental subscriptions;
actual Simple/Advanced plan and available balance still need owner confirmation.
Mail allowance includes external send0.23/1000 + receipt0.03/1000 and USD0.003 for
message bandwidth/storage. Same-account mail or Simple inclusion may cost less.
Two charged build minutes are a planning constraint, not a provider-enforced limit.

Maximum GitHub attempts in the duplicate model105648; at the retained8MiB cap,
11.625GiB of external response bodies could be received, never forwarded to the
CDN/client. This is distinct from the bounded Function response and private Blob
download transfer. State reads <=46.5MiB, write bodies <=93MiB, report bodies
<=23.25MiB; no artifact/retailer downloads or DB calls. Basic logs use existing
retention, with no paid logging/retention product. More than2x duplicate traffic,
larger measured active CPU, higher regional rates, more builds, unmodeled charges
or different tax can increase the actual monthly bill above the planning
total. Compare actual provider usage with this estimate after activation.

### Remaining activation checklist — not performed

1. Independent Draft review and a separate exact-HEAD release approval. Do not
   activate on PR merge. Current PR591 release remains closed/verified.
2. Owner checks Vercel team SupplementScout: plan beside team name, Usage/current
   billing cycle, Settings > Billing > Spend Management (amount, scope, actions).
   Confirm hourly Cron on active Pro/Enterprise, iad1 pricing, tax/headroom and
   Standard build policy; no upgrade or global pause/limit change. Confirm existing
   Purelymail Billing > Plan Type/balance and actual incremental charges.
3. Owner verifies the existing sender mailbox/domain/From permission and approves
   one SMTP-only App Password (all other scopes unchecked) plus one authorized
   delivery test to marcus@supplementscout.co.uk. No secret goes into chat/repo.
4. With separate provisioning approval, one isolated ops project, root
   ops/schedule-liveness with required outside-root source access, and one private
   Blob store bound only to it. No shopping environment inheritance or customer
   domain/alias. Initialize the one object using allowOverwrite:false with
   `{"version":1,"observed_at":null,"active":{},"pending":null,"last_email_hour":null}`.
   Never bootstrap/reset a previously used state without exact owner reconciliation.
5. Separately provision only read-only repository GitHub App/CRON_SECRET and
   operations credentials. Existing four names remain CRON_SECRET,
   SCHEDULE_GITHUB_APP_ID, SCHEDULE_GITHUB_INSTALLATION_ID,
   SCHEDULE_GITHUB_APP_PRIVATE_KEY. Notification names: SCHEDULE_SMTP_USER,
   SCHEDULE_SMTP_APP_PASSWORD, SCHEDULE_SMTP_SENDER_AUTHORIZED, BLOB_STORE_ID and
   platform-issued VERCEL_OIDC_TOKEN. No static Blob token, DB/admin/retailer key,
   GitHub write permission or shared service role. VERCEL_BLOB_RETRIES must be0.
6. Separately approve the activation change addressing the build's pinned false
   flags; setting project environment alone is not claimed sufficient. Authorize
   one exact isolated deployment and a temporary enabled, Cron-free invocation
   window for the delivery/negative/concurrency test, then disable it again.
   Confirm SMTP acceptance separately from inbox receipt, correct From/To, actual
   provider scope, state CAS, one unchanged-incident suppression and verified
   metadata recovery. Nothing has yet been delivered or live-validated.
7. Only after successful gates, explicitly authorize unattended enablement and one Cron
   `23 * * * *` for /api/liveness. No recurring CI, source calls, DB access, main
   Git auto-deployment or Phase B. Keep Git deployments disabled unless separately
   approved with a refreshed build-cost model.
8. Use existing local sanitized evidence exports0/12/24/36/48h, not new paid
   retention. Review project-only Functions/Blob/CDN usage and Purelymail billing
   at24/48h, then weekly/current-cycle projection. At projected incremental spend
   above USD0.80/month or any unexpected billing/duplicates, disable ops first and
   obtain an owner budget decision; the provider bill can lag and this is not a cap.
9. Disable both operational switches, then that project's Cron. Preserve the state
   object/pending delivery and all shopping/native GitHub schedules. Never pause
   the team/public app, invalidate caches, replay commercial work or reset history.

Focused notification regressions cover all requested incident, recovery, unknown,
concurrency, stale-state/CAS, SMTP rejection/timeout/uncertainty, accepted-then-lost
completion, missing credentials, disabled configuration, recipient/secret and cost
boundaries. Existing Phase A regression suite remains intact, with the emitted
closure assertion extended for the isolated locked runtime dependencies. The test
inventory adds one deterministic file and is reviewed/resealed; no integration
test or production-write authority is added. Final exact-HEAD gate evidence belongs
on the single Draft PR; no activation evidence is claimed here.

Initial reviewed-candidate validation: notification28/28 and Phase A64/64 focused PASS;
quick1582 PASS/0 FAIL/3 historical SKIP; full4608 PASS/0 FAIL/3 historical SKIP,
including the safe shopping build. Project Guardian and reviewed inventory seal
PASS. The emitted package is about9.32MB with its32 locked production packages;
both provider libraries load from that emitted package, with no root dependency
fallback. Customer application source/root dependencies and shared policy/config
are unchanged. No live SMTP, Blob store or GitHub App execution was used.

Production business/control-plane writes0, SMTP connections/sends0, resources/
secrets/permissions/Cron/deployments created0, source/DB reads0, dispatches0.
Stop at independent Draft review. INCIDENT OPEN PENDING OPERATIONAL VERIFICATION.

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
