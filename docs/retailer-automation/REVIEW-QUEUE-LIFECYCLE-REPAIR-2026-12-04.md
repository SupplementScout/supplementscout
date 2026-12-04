# Review Queue lifecycle repair — 4 December 2026

**Status:** SQL APPLIED; receipt-derived CURRENT274; owner-approved runtime release in progress; live repair verification pending.

**Latest owner release authority:** the owner answered `zawierdzam` to the exact
production rehearsal/apply, receipt closeout, guarded PR594 merge and automatic
shopping deployment packet. The one migration is applied; catalogue counts are
unchanged and staging remains120. The [release evidence](evidence/REVIEW-QUEUE-RELEASE-2026-12-04.json)
and [actual applicator receipt](evidence/REVIEW-QUEUE-PRODUCTION-274-CLOSEOUT-2026-12-04.json)
record the new state. Earlier Draft-only/pending statements below are historical.
No manual retailer job, source capture, credentials/infrastructure or Phase A action
is included. Runtime/live verification remains pending.
This SQL-closeout snapshot precedes runtime merge. Final exact-commit CI, merge,
automatic shopping deployment and public/read-only postflight evidence are recorded
on [PR594](https://github.com/SupplementScout/supplementscout/pull/594). Ordinary
source-cycle verification remains required before claiming live repair.

**Earlier implementation authority (historical):** continue the approved root-cause repair using the existing
system only. One scoped RA-001 follow-up; no retailer migration or second runtime.
No merge, deployment, production SQL/data write, dispatch or source capture.
Phase A belongs to the separate support incident and is outside this task.

**Current pre-release evidence:**
[review and exact migration packet](evidence/REVIEW-QUEUE-PRE-RELEASE-REVIEW-2026-12-04.json).
The existing selector now registers the identical SQL as one pending PRODUCTION
migration. CURRENT remains273; staging remains120 with its existing three pending
entries. No production migration was applied or marked current.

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
- Docker was initially unavailable because local WSL was disabled. Before the
  later owner-approved Docker startup, no local system setting was changed.
  The same real migrations, hashing helpers, audit/request triggers,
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
- `verify:project` and `verify:inventory` PASS. The initial broad integration
  attempt failed because Docker was unavailable; the follow-up below supersedes
  that verification limitation and retains the actual command outcomes.
- This Draft branch alone is excluded from automatic Vercel deployment using
  the existing `vercel.json` branch map. No external deployment setting changed.

## Owner-approved Docker follow-up — 4 December 2026

The owner authorized local Docker startup and accepted Windows UAC. WslService
changed from Disabled to Manual and started; the existing manual Docker service
and Docker Desktop started. No production infrastructure setting changed.
Application/test/SQL code remains exactly `239058ee3722c823942b3446235b80e238d42261`.

The existing `npm run verify:integration` executed all59 registered integration
files on disposable local Docker databases. Its first batch passed110/110;
the second passed90 with one setup failure and zero skips. The modified atomic
publication runner, including the17 expiry negatives, pre-upgrade version
rejection and rollback, passed against real Docker PostgreSQL17.10.

The single failing file was unchanged `shared-import-contracts.integration.test.js`.
It explicitly uses `--pull never`, requires exact PostgreSQL17.6 and requires
zero mounts. First the pinned image was absent. After downloading the official
image, its declared anonymous data volume correctly failed that test's no-mount
assertion. No SQL or application failure was observed in these setup attempts.

The existing `SUPPLEMENTSCOUT_PG17_IMAGE` option was used for a temporary local
fixture. Its filesystem comes from the exact official image digest
`sha256:00bc86618629af00d2937fdc5a5d63db3ff8450acf52f0636ec813c7f4902929`;
only image configuration inheritance is omitted, preserving the no-mount guard.
Reproducible fixture Dockerfile (local QA only, no application runtime change):

```dockerfile
FROM postgres:17.6@sha256:00bc86618629af00d2937fdc5a5d63db3ff8450acf52f0636ec813c7f4902929 AS source
FROM scratch
COPY --from=source / /
ENV PATH=/usr/lib/postgresql/17/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
ENV LANG=en_US.utf8
CMD ["postgres"]
```

The failed file alone was rerun with that image using the existing quality gate's
`sanitizedEnvironment()` and checked integration classification:9/9 PASS, zero
skips. It verifies the exact version/locale, no network/mounts/ports, real helper
DDL, private access/RLS, approval contracts and actual concurrent lock behavior.
PR576 files and all test guards remain untouched. Other200 passing cases were
retained; no unchanged passing test needed another run. This establishes complete
integration coverage with a configured retry, **not** a successful fresh run of
the entire command. The original command's nonzero exit remains recorded.

Evidence in this worktree: `tmp/verify-integration-docker.log` (110 PASS plus90 PASS
and one missing-image failure), `tmp/verify-integration-docker-targeted-retry.log`
(official-image volume rejection), `tmp/verify-integration-docker-configured-retry.log`
(9 PASS), `tmp/docker-postgres-17-6-fixture-build.log` and
`tmp/docker-service-start-result.json`. No code fix, new queue/executor, test
weakening, production write, dispatch or deployment was needed for this follow-up.

## Separate release gates

The proposal and pending migration are byte-identical:
`20261204180000_expire_unstarted_review_execution_at_publication.sql`, SHA256
`dcbb1892470a34f0dd2932a79572323dcba55df91824b2ffc552dc67a46e7da2`.
The paired rollback SHA256 is
`a6e1a1963e3bf7b7eb74e05277ca9bde90ddc41fa8b389d662746d786afd4b5e`.
The proposal pins the preceding function body, owner, ACL and security/search-path
settings and fails on drift. It remains excluded from CURRENT and from staging.

Pre-release technical review:

- Three actual concurrent-session probes PASS: worker claim first causes the
  publisher to roll back; publisher expiry first rejects a late worker claim;
  concurrent publication replay returns the existing receipt without writes.
  PostgreSQL reports real transaction/advisory lock waits. Catalogue state is
  unchanged. This supplements the existing17 negative-state regressions; no
  production publisher/checkpoint logic changed during this review.
- Production READ ONLY confirms CURRENT273/fingerprint9ca37b4d, exact publisher,
  checkpoint and queue-request function bodies/owners/ACL, and zero active parent
  plans at the recorded times. Separate existing owner/validator profiles retain
  their role boundaries. No grants or credential changes were made. These dated
  observations must be refreshed immediately before an approved apply.
- The existing applicator rejected comments before BEGIN. Moving only the outer
  header fixes that wrapper contract; function definitions are unchanged. Both
  forward and rollback now pass its existing `unwrapTransaction` guard.
- Selected-migration/RPC tests116 PASS; the existing integration metadata
  assertion1 PASS; quick/full/Guardian/inventory PASS. Historical270-to273 receipts
  retain their sealed inventories instead of inheriting a later pending proposal.

Owner-approved execution must use the existing `apply-selected-migrations.js`:

1. Recheck main/reviewed tree, production metadata, active plans and selected SQL
   hashes. Stop on drift or conflicting in-flight work. Both rehearsal and apply
   execute production DDL and remain unauthorized until a separate owner decision.
2. Run its rollback-only rehearsal, then the exact one-migration apply. The packet
   records both commands and the required confirmation `58dd9c689f4794f2`.
3. Consume only this pending migration using the applicator's actual closeout
   receipt. Record CURRENT274/fingerprint
   `b027690324df686eed31ae0bd9805e146b0ad54213cb5890c320c7b9c554e6f6`
   only after matching live evidence; keep staging unchanged. Complete the standard
   repository metadata/test closeout and gates before the authorized runtime merge.
   SQL and repository bookkeeping must be coordinated: stale runtime migration
   bindings can otherwise stop retailer execution safely until the update arrives.
4. After separately approved merge/automatic shopping deployment, verify the new
   RPC and observe ordinary publication/worker cycles through existing artifacts
   and READ ONLY queue/receipt/event checks. Retain each retailer's existing
   capability limits, including10 Reps artifact-only publication. No manual job,
   source capture or new monitoring is included. Live repair is not claimed yet.

The rollback restores the preceding function definition, preserving decisions and
execution history. Any rollback must use the same guarded migration/ledger process
and matching repository state; do not delete applied ledger history or deploy an
old checkout with stale migration bindings. Schema2 requests fail before writes
against the preceding RPC. Do not use archived source evidence as fresh authority.

PR576, SEO20, Predators, Stage3OFF, the six Experiment01 URLs/cohort, existing
guides, identity, nutrition mappings, catalogue and price history remain protected.
IndexNow/Google submissions, infrastructure, credentials, Phase A and Phase B
remain outside this repair.
