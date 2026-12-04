# Review Queue lifecycle repair — 4 December 2026

**Status:** IMPLEMENTED FOR REVIEW; production verification pending.

**Owner authority:** continue the approved root-cause repair using the existing
system only. One scoped RA-001 follow-up; no retailer migration or second runtime.
No merge, deployment, production SQL/data write, dispatch or source capture.
Phase A belongs to the separate support incident and is outside this task.

**Baseline:** main `153125501986eec5c384ea8268414cefe669dddb`, tree
`6c385e4c5b4073c83414c83383ea393560b8e3df`. Work takes place in a clean,
separate worktree; the owner's older checkout and local changes are preserved.

## Confirmed incidents

The stage-one read-only evidence is retained in
`tmp/review-queue-root-cause-stage1-20261204/` in the original workspace.
`findings.json`, `replay-result-isolated.json`, the archive provenance and
`evidence-manifest.json` are the evidence index. These dated observations are
not claims about a later production state.

| Incident | Evidence and cause |
|---|---|
| Whey Okay publication | Last success: run46725404373, 1 December19:30 UTC. First confirmed failure: run46923315856, 2 December16:18 UTC. PR586's shared compatibility predicate admitted historical SOURCE_FAILURE/SOURCE_MISSING cards685/870 (offers119/428) into the fresh589-offer publisher, although both offers are outside that approved catalogue. The cards must remain BLOCK and untouched. |
| eBay publication | Run47280452429 failed4 December06:39 UTC on approved review12324/offer2735: proposal45.04 versus fresh44.98, before45.16. Its queued request21d669b6-7d7e-4207-a5ea-c47cd705884f expired1 December17:41 UTC. Earlier worker attempts were blocked by the owner-decision audit's Simply duplicate7:670; the later worker expired the request4 December09:55 UTC. Review12325 was an unchanged negative control. |

The eBay publisher correctly refused to replace approved evidence. The missing
contract was atomic expiry of a bound, unstarted request during reconciliation.
Do not remove that guard, carry approval onto fresh evidence, or infer authority
from a timestamp alone. The global owner-decision audit remains intact; its
Simply integrity failure and scheduler delivery are not repaired by this change.

## Existing contracts repaired

1. In `shared-retailer-automation-review-source.js`, lifecycle ownership is
   bounded by both the existing profile predicate and the sealed catalogue IDs.
   Incoming review IDs outside that scope still fail. Historical out-of-scope
   cards remain in the full baseline count, stay visible in the queue, receive no
   operations, and are explicitly listed in reconciliation evidence. A foreign
   lifecycle on an incoming offer still blocks publication. Legacy compatibility
   for in-scope Simply cards remains covered by its existing regression.
2. Both existing reconciliation builders read active execution-request metadata
   through one shared read helper. Changed/disappeared APPROVED commercial
   evidence may generate the existing EXPIRE operation only with exactly one
   matching QUEUED request, matching retailer/review/plan/operation/mode,
   evidence expired before the fresh capture, and no started/completed execution
   or business writes. Unchanged approvals are preserved. Manual cards, missing
   requests, live approvals and DISPATCHED/EXECUTING requests still block changed
   evidence. No business execution is added to reconciliation.
3. The SQL proposal replaces only `publish_automation_review_queue_changes`.
   It rechecks expiry against database time and capture time, locks requests
   before reviews, rejects concurrent claims/binding drift, and invokes existing
   `record_automation_review_execution_checkpoint` in the same transaction.
   The request and old review become EXPIRED together. Fresh evidence creates a
   new PENDING card without inheriting the owner decision. Receipt/idempotency,
   audit, full retailer baseline, catalogue checks, role boundaries, sealed
   artifacts and existing apply guards remain. Control-write counts include
   execution request/event writes; business writes remain zero.
   Coupled expiry uses version2 of this same RPC request. Older RPC definitions
   reject it before writes; ordinary publication remains version1. The new RPC
   refuses an APPROVED expiry disguised as version1. Forward preflight also pins
   the existing checkpoint body, owner, ACL and security settings.
4. The legacy transaction-shaped publisher cannot apply this new expiry path;
   it requires the existing atomic publisher RPC. No queue, table, importer,
   executor, approval path, schedule, dependency or retailer-specific core branch
   is introduced.

## Local evidence

The worktree's ignored `tmp/review-queue-lifecycle/replay-result.json` records an
offline replay of the verified archived sources and captured rows:

- Whey Okay:10 CREATE +10 SUPERSEDE;685/870 remain untouched. The archived first
  failed source from2 December passes the same repair.
- eBay:5 CREATE +84 REFRESH +2 RESOLVE_BY_SOURCE +1 EXPIRE, closing only12324.
  Review12325 is preserved. Historical QUEUED status is proved from request
  events before reconstructing the pre-worker state. Every CREATE is PENDING.
- Zero network attempts, production credentials or production writes. Inputs
  remain unchanged. Archived sources are test inputs, not fresh apply authority.

Regression evidence:

- Both incident regressions failed for their original causes before code changes.
- Publisher/reconciliation:156 tests PASS, including legacy Simply compatibility,
  other retailer profiles and negative expiry/binding/ownership cases.
- Publication RPC/retry contracts:105 tests PASS; combined final focused261 PASS.
- The existing disposable PostgreSQL integration runner includes the new SQL
  scenario; its inventory classification remains integration-only. No JavaScript
  test file was added/removed/renamed; the existing375-file manifest seal passes.
- Docker was unavailable because local WSL is disabled. No WSL/system setting
  was changed. The same real migrations, hashing helpers, audit/request triggers,
  publisher and checkpoint were tested on temporary native PostgreSQL17.12,
  bound only to127.0.0.1:55483 with a random test password, then stopped. Only
  scratch copies of the test connection guard were adapted to this exact port;
  application SQL was unchanged. Official EDB archive checksum verified:
  `a2cd8a774389347b70be7748ac4a37ef43cb6ee539c5fc3e85ae264b15e4a04c`.
- Native PostgreSQL: existing36 flat/nested negative cases PASS; new17 expiry
  negative cases PASS, atomic rollback after an earlier CREATE, audit/counts,
  fresh PENDING, idempotency and unchanged catalogue PASS. Forward and rollback
  definition preconditions PASS. The preceding RPC rejects version2 with no
  writes before upgrade. Log: `tmp/native-postgres.log`.
- `verify:quick` PASS after installing the existing pinned local test dependencies;
  the initial missing-dependency attempt is not a product failure.
- `verify:full` PASS (4620 passed,3 skipped), including TypeScript, ESLint,
  deterministic safe tests, migration baseline and production build. A final
  repeat plus the final focused/version-handshake tests cover the last hardening.
- `verify:project` and `verify:inventory` PASS. Broad `verify:integration` was
  attempted and failed on Docker-dependent historical cases because the local
  Docker engine is unavailable. It is not reported as passing; the changed SQL
  has the separate real native PostgreSQL proof above. No unrelated tests or
  local system settings were changed to hide this limitation.
- This Draft branch alone is excluded from automatic Vercel deployment using
  the existing `vercel.json` branch map. No external deployment setting changed.

## Separate release gates

The SQL is intentionally under `supabase/proposals/`, outside automatic migration
selection. Its paired rollback restores the preceding function only and never
revives expired approvals or deletes history. The proposal pins the preceding
function body, owner, ACL and security/search-path settings and fails on drift.
Code must not be described as production repaired before the matching RPC
contract is separately approved and applied through the existing guarded process.

Before an owner-approved release: verify the current main and exact production
function/ACL/checkpoint readback; retain the synthetic PostgreSQL proof, confirm
the reviewed SQL/code pair and full gates, and stop on conflicting evidence.
After release: use ordinary scheduled publication/worker artifacts and read-only
queue/receipt/event checks to verify bounded ownership and expiry. Do not use old
archives for production retries or trigger jobs to manufacture release evidence.

PR576, SEO20, Predators, Stage3OFF, the six Experiment01 URLs/cohort, existing
guides, identity, nutrition mappings, catalogue and price history remain protected.
IndexNow/Google submissions, infrastructure, credentials, Phase A and Phase B
remain outside this repair.
