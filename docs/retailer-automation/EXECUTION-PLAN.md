# Retailer Automation Consolidation Execution Plan

## 17 December 2026 Jon's and Whey Okay control recovery checkpoint

The permanent objective is unattended, guarded price, promotion, regular-price
reversal and stock refresh across the 14 eligible integrations, followed by a
separate 14-day production observation. Single-retailer onboarding is closed.
10 Reps remains externally blocked pending a working permanent feed.

- Jon's natural run [49835574483](https://github.com/SupplementScout/supplementscout/actions/runs/49835574483)
  committed the first of 11 batches. Offer 1459 changed from GBP 7.49 to
  GBP 4.99 with one matching history row. The other ten batches contain 457
  rows without approval or execution. The first child's price evidence set the
  database parent deadline to 15:55:28 UTC on 16 December. The next child sent
  the original 15:56:00 UTC deadline and was rejected before either expired.
- The expired plan `2e33e629-7759-42e1-87df-ac0107813b6e` remained the sole
  parent-plan conflict in Whey Okay natural run
  [50010453095](https://github.com/SupplementScout/supplementscout/actions/runs/50010453095).
  Whey Okay stopped at preflight. Its 589 manifest bindings passed read-only
  inspection. Production ledger 289 and the committed Jon's price were verified.
- The candidate seals Jon's parent registration at the shortest validity across
  its approved evidence. It also extends the existing protected close contract
  to an expired plan with a proven applied prefix and a wholly unapproved
  suffix. The SQL proposal is outside the selected migration inventory. The
  intended Jon's close preserves the committed batch and supersedes only its
  ten planned children and parent, with zero offer or history writes.
- Isolated PostgreSQL verified the approved-only RPC permissions, source
  lineage, rejection of a stale control fingerprint, a zero-catalogue-write
  close, exact replay with zero writes, and restoration of the prior function
  by rollback. The production readback found one consumed batch approval, one
  consumed row approval and one ready recovery manifest for the committed
  batch. Its current control fingerprint is
  `1d3bcb5f2e3f858d3f9dadac9a12f190e27614a159b3ae0ef183337f61d68521`.
  This readback records state and does not authorize the close.
  The earlier committed update is complete and must never be replayed.

The owner approved exact [PR #713](https://github.com/SupplementScout/supplementscout/pull/713)
HEAD `103786da495b065d315ac9beab4ad76b90383047`. The squash merge became
`ad0bbb4d1b7fdabd469ab51e3ff05b628173b4d1` at 21:22 UTC with the exact approved tree
`50d433efe12af5e8d8ba851ce8a194a889d88a6a`. Vercel Production is ready on this commit. Public home,
robots and sitemap responded with HTTP 200. The independent database
readback still reports ledger 289, zero entries for the suffix migration
and the predecessor close RPC source fingerprint. [Vercel Production](https://vercel.com/supplement-scout/supplementscout/ELJhcUEJDsaF472WJ6jy9YsM4iqP)
Main [Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/50160815322),
[Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/50160815517)
and [Baseline Validation](https://github.com/SupplementScout/supplementscout/actions/runs/50160815401)
passed.

The synchronized registration candidate moves only the qualified
forward SQL into the selected production inventory and retains the same
rollback bytes. Staging remains at 122 with its existing pending list.
The selector derives exactly one pending migration at production ledger 289
and the expected post-apply ledger 290 fingerprint
`c52b037e0d79938d4f2370223624ea2f36d3feb21f10bd1bc81f142818094eec`.
The production binding continues to reflect 289 until receipt-bound closeout.
The applicator confirmation for the selected bytes is `ca7a1ca41508c90b`.
This calculation has no approval or execution authority.

The owner separately approved registration [#714](https://github.com/SupplementScout/supplementscout/pull/714)
at exact HEAD `be04fd27f45dd09dcaad253ac1a21e9a75410458` and one rehearsal plus
one application of the registered SQL. Squash merge
`df3412846b90b6399b61134745361c01d557f201` matched the approved tree.
[Main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/50163471655),
[Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/50163471796),
[Baseline Validation](https://github.com/SupplementScout/supplementscout/actions/runs/50163471667)
and [Vercel Production](https://vercel.com/supplement-scout/supplementscout/9y26x7K15bk3kEikJYyjCsxLn3cb) passed.

Fresh preflight verified production identity, ledger 289, the exact close
function lineage and permissions, zero active executions and approvals, and
the one expired Jon's control tree. The existing capacity check passed at
107.96 IOPS, 3777652 bytes/second, zero
queued device operations, and 2.22% I/O wait.
The applicator's rollback-only rehearsal passed, SHA-256
`a0854ddf5aef7a25dee8eeee859f53aed501a797aef90a96dda669e6127cbd58`. Independent
readback confirmed ledger 289, the prior function and the unchanged plan.

The applicator then committed the exact migration once. Independent readback
confirmed ledger 290, one matching migration entry and the approved function
body with unchanged owner, permissions, search path and public wrapper.
The full offer and price-history row counts were unchanged at 6,010 and
84,120. The [closeout receipt](evidence/JONS-UNAPPROVED-SUFFIX-PRODUCTION-290-CLOSEOUT-2026-12-17.json)
has SHA-256 `4319746a69ee90b3ad515652d210d14b0dad96de922df01420b68fb3b3798c55`.
The repository closeout consumes that single pending registration.

The candidate's read-only recovery runner recognized the exact live
Jon's control state before the migration as `EXPIRED_PARTIAL_UNAPPROVED_SUFFIX`.
It sealed one applied child to preserve and ten unapproved children to close.
The local readback SHA-256 is
`695613fb55e6c57d026bf9710c10a39421b38f7d1de75e2c0361fb0f80c85d14`.
The independent migration postflight preserved this state fingerprint.
On ledger 290 the existing read-only runner sealed one applied child
and ten unapproved children with readback SHA-256
`f9f778969697f7f407b642c2105b75fac2e0da02e34000e826f06aaaf116de89`.
Next obtain exact approval for the repository closeout release. Renew
protected preflight on the reconciled ledger 290 and obtain separate owner
approval for closing the exact Jon's plan. Then observe natural Jon's and
Whey Okay executions.

### 17 December 2026 natural runs and commercial freshness

A bounded read-only snapshot at 21:09 UTC used the Watchdog's 24-hour public
commercial criteria for all 14 in-scope integrations. It found 2,496 fresh
and 2,287 expired candidates out of 4,783 (52.18%). Of the 2,287 expired,
865 are at 10 Reps, whose permanent feed remains externally blocked. The
other 13 profiles returned 2,496 fresh out of 3,918 (63.71%). All candidates
had known delivery and valid observation timestamps at this snapshot.

| Integration | Fresh | Expired |
| --- | ---: | ---: |
| GYM HIGH | 46 | 1 |
| Whey Okay | 0 | 658 |
| Discount Supplements | 88 | 46 |
| Dolphin Fitness | 1 | 2 |
| Simply Supplements | 105 | 3 |
| KIOR Health | 10 | 0 |
| Fit House | 153 | 15 |
| Jon's Supplements | 0 | 377 |
| 6 Pack Supplements | 268 | 123 |
| eBay UK | 225 | 91 |
| 10 Reps | 0 | 865 |
| Gladiator Nutrition | 324 | 29 |
| Holland & Barrett | 189 | 30 |
| PPLabs | 1087 | 47 |

- PPLabs completed a natural cycle with 1,259 fresh timestamps, 236 prices
  and corresponding history entries, and 80 held rows. Independent postflight
  verified A (647) at 15:59:23 UTC, before the first B batch at 16:01:02 UTC.
  B then verified 612 offers. Final readback, fresh-source idempotency
  and Review Queue reconciliation passed. [PPLabs natural run](https://github.com/SupplementScout/supplementscout/actions/runs/50093029389)
- 6 Pack completed 334 confirmations, independent postflight and zero-write
  idempotency. Review Queue refreshed 170 held rows. A read-only join found
  123 expired commercial candidates with all 123 in the held scope: 82
  identity conflicts, 40 rows held by the aggregate stock guard and one missing source
  variant. The full 43-row aggregate hold comprised 28 new OOS transitions,
  12 URL changes and three proposed price changes. The three price proposals
  concerned already unavailable variants in one product family and remained
  outside the independent in-stock price path. Preserve these safeguards.
  [6 Pack natural run](https://github.com/SupplementScout/supplementscout/actions/runs/50024589270)
- eBay refreshed 225 offers with two ordinary price changes and matching
  history. Its correlated evidence, production postflight and Review Queue
  reconciliation passed. [eBay natural run](https://github.com/SupplementScout/supplementscout/actions/runs/50046724326)
- Gladiator refreshed 574 offers with one price and two stock changes.
  H&B refreshed 189 offers with four price changes. Each lane passed
  independent postflight, fresh-source idempotency and Review Queue
  reconciliation. These runs prove the observed changes only. An exact
  seasonal promotion and return still need natural proof.
  [Gladiator and H&B natural runs](https://github.com/SupplementScout/supplementscout/actions/runs/50084065654)
- The natural Review Queue worker passed with zero eligible requests and
  zero database writes. Execution with an eligible approved request and
  resource sampling require separate natural evidence.
  [Review Queue worker](https://github.com/SupplementScout/supplementscout/actions/runs/50135781294)

The 14-day observation period remains pending the verified Jon's and Whey
Okay recovery, seasonal and stock gaps, and the required scheduling and
resource evidence. Completed onboarding stays closed.

## 16 December 2026 natural 6 Pack observation rollout checkpoint

[Natural run 49818753207](https://github.com/SupplementScout/supplementscout/actions/runs/49818753207)
was created at 14:22 UTC on `47c7c5a8120662075a03f7dec07152dd5f4b8937`.
The first attempt after ledger 289 passed preflight, apply, independent DB
postflight, fresh-source idempotency and Review Queue publication. It refreshed
334 of 504 approved offers and held 170. The independently captured after-state
matched every executed timestamp and the approved commercial fields. The
two withdrawn offers and their history stayed unchanged. The production
recorder created 248 daily observations and skipped 86 for incomplete exact
identity. Price, stock, shipping, URL, mapping and commercial history deltas
were zero. The idempotency dry-run recorded zero writes. Publication refreshed
170 existing cards with zero catalogue writes and zero expired requests.

Independent postflight SHA-256
`9821534ed4362dadd3b9478ffbbe60bd1966720fcbb214617d3b75c5a5386cb6`.
Hosted idempotency evidence SHA-256
`f30abf5a31f7d240f617852e0cff6a1dcb592fcd9dfcaecfa119912ff875f1a1`.
The sealed [Review Queue publication artifact](https://github.com/SupplementScout/supplementscout/actions/runs/49818753207/artifacts/17011754855)
contains receipt SHA-256
`603322206141127fd884a00d90b644a8b1998d8557de3105856853beb51e33e4`.

The 14:58 UTC read found 3,135 fresh and 1,643 expired commercial offers
across the 14 eligible integrations (65.61% raw freshness). 10 Reps accounts
for 865 expired offers. In 6 Pack, all 123 expired offers remained in review.
The retained preflight partition was 82 identity conflicts, one missing
variant and 40 aggregate stock holds. The aggregate group comprised 28
newly unavailable offers and 12 URL-only changes. The natural run qualified
the observation producer. Actual seasonal prices and stock changes require a
future qualifying source event. The latest natural queue fallback remains
verified with an empty approved queue. The next meaningful verification is
a fallback with approved work, natural H&B verification on #699 and a
natural Whey Okay run on #708. The 14-day observation entry criteria remain
open. Keep the completed Gladiator onboarding and the 10 Reps external block.

## 16 December 2026 Whey Okay natural observation and receipt reconciliation

[PR #708](https://github.com/SupplementScout/supplementscout/pull/708)
released the exact owner-approved HEAD
`90ede2050805c0a9d5517170632506c35c2504ab` as
`1fe65ec0fbf79494115ec9b9ebe9b83d1daa4eb1` with matching tree
`8a8f0b2db39f26692408c312da46f31e50a447f6`.
[Main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49822719503)
and [Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49822719517)
passed. [Vercel Production](https://vercel.com/supplement-scout/supplementscout/CgHj6j1x19dPsr8YWhYmz4uygjT7)
is READY. The public site, robots and sitemap returned HTTP 200. The 289
production ledger entries match the previous release, with zero pending.
`PPLABS_REFRESH_ENABLED=true` and Draft #615 were reconfirmed.

[Natural run 49808028529](https://github.com/SupplementScout/supplementscout/actions/runs/49808028529)
started the protected Whey Okay job at 13:29 UTC. All 12 guarded child batches
committed, and the parent reached `COMPLETED`. Independent readback against the
sealed 589-offer baseline verified exactly 575 freshness confirmations, 14
held offers, 341 proven daily observations and zero commercial price-history
rows. Prices, stock, shipping, URLs and mappings remained unchanged. The
independent receipt set SHA-256 is
`23b612c83b06ae8c3295bf0cd06f596c9df53c481322cc91d8c5c3524388e375`.
The independent postflight SHA-256 is
`fb7395370f502f930c7cf382291fed09f306b018e060ab86047aad78cf1736dd`.
The separate Review Queue publication refreshed 14 cards with zero catalogue
writes. The producer still has public use blocked.

The runner failed after execution because it compared the global raw history
row count against the plan's commercial history delta. The committed
transactions and scoped readback each proved zero commercial history rows.
The 341 daily observations are expected under ledger 288. The released fix uses
the same transaction-bound receipt validator and independent postflight as
the other guarded mixed refresh runners. Full price, stock, shipping and
identity checks still apply. Renew verification of the complete workflow and
hosted idempotency on the next natural run after release. Retain the completed
receipts without repeating any of the 575 writes. A qualifying seasonal price
transition remains to be verified separately.

The observation ledger accounted for all 575 committed rows. The current
catalogue readback attributes 163 skipped observations to missing size and
pack, one to missing size alone and 70 to a missing or invalid delivered
total. Those offers can retain verified freshness within the approved scope
while remaining ineligible for seasonal evidence under the existing guards.
The 183 expired Whey Okay offers partition into 170 outside the approved
writer and 13 with held rows. Of the 170, 169 lack exact native mapping IDs.
The sole match in the retained feed is the protected offer 73, excluded
from the automatic writer and producer by the existing contract. The 219
expired H&B offers partition into 30
held rows and 189 needing renewed native evidence (188 confirmations and one
ordinary price proposal in the previous preflight). No historic source or
approval authorises that change.

[Natural Fit House run 49811198089](https://github.com/SupplementScout/supplementscout/actions/runs/49811198089)
independently verified 262 freshness confirmations, 238 daily observations
and zero commercial history rows. Fresh-source idempotency and Review Queue
publication passed. Its retained independent postflight SHA-256 is
`3f4d8ebe578d63ce3b3870d9b10c4a5b735c989b0feed9c059912811d5a3a90c`.
The separate 10 Reps lane stopped at its source read. Its external feed block
remains in place.

The [GYM HIGH source monitor](https://github.com/SupplementScout/supplementscout/actions/runs/49824512827)
passed with review on released #708. It captured 26 product families and 70
source rows with zero production writes. The fresh-source idempotency step
of the separate commercial workflow still awaits a natural verification.

## 16 December 2026 single-retailer onboarding release and stabilisation checkpoint

[PR #707](https://github.com/SupplementScout/supplementscout/pull/707) released
owner-approved HEAD `a6b20224a9d8f738ff76eb1cb185f6b825195418` as main
`47c7c5a8120662075a03f7dec07152dd5f4b8937` with matching tree
`281e8a3ab669a1b6114f55a03bfcecc7c298079b`. [Main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49796900007)
and [Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49796899906)
passed. [Vercel Production](https://vercel.com/supplement-scout/supplementscout/A2Jf9n6ajtLLdqZuc1BqNkeidXxo)
is READY at that SHA. The public site, robots and sitemap returned HTTP 200.
The production migration inventory matches all 289 repository ledger entries,
with zero pending migrations and fingerprint
`b6fecd0cf9ceb435e85b28a92b830b947fdf9ebbf73637dc79fa8e36fef0e332`.
`PPLABS_REFRESH_ENABLED=true` and [Draft #615](https://github.com/SupplementScout/supplementscout/pull/615)
were confirmed.

The controlled single-retailer onboarding milestone is closed. The one-shot
Gladiator staging evidence remains preserved, and the shared Watchdog binding
guard and onboarding runbook are released. The existing scale ceiling stands.
Unattended rollout to 50–100 integrations requires separate evidence of
schedule delivery, shared writer queue drain, monitoring coverage and resource
headroom. The three new partners remain outside implementation.

The 12:33 UTC commercial readback found 3,135 fresh and 1,643 expired offers
across the 14 in-scope integrations. The 865 expired 10 Reps offers remain in
the raw denominator and externally blocked. The largest other expired counts
were H&B 219, Whey Okay 183, 6 Pack 123 and eBay 92. These counts include held
and out-of-scope offers and confer no execution authority.

1. Verify the first natural 6 Pack and Whey Okay producer cycles after the
   production closeouts at 289 and 288. Readback confirmed `approved-504` and
   `approved-589` enabled with `public_use=blocked`. The legacy 6 Pack
   producer remains disabled. Verify postflight, idempotency, approved scope
   and publication, then assess any genuinely qualifying seasonal event.
2. Verify the first H&B cycle on the released #699 timestamp fix. The H&B
   producer remains enabled for its 219 approved bindings with public use
   blocked. Keep returns to regular prices subject to exact durable evidence.
3. Track schedule creation separately from execution. The active 6 Pack,
   Whey Okay and shared H&B/PPLabs workflows had no new matching natural run
   at the checkpoint. The latest Worker schedule remains [49748644675](https://github.com/SupplementScout/supplementscout/actions/runs/49748644675)
   at 07:58 UTC. The latest natural Watchdog fallback passed with no eligible
   work. A natural fallback with an independently approved request still
   needs proof. The available logs place the GYM HIGH interruption during
   Store API page 1 for its fresh-source postcondition. The independent
   postflight had already passed. Existing source retries and the next natural
   capture remain the verification path.
4. Retain the external 10 Reps blocker. Continue source-specific stock and
   seasonal qualification only with admissible evidence and preserve the
   separate 14-day observation entry criteria.

## 16 December 2026 reusable retailer onboarding readiness

The protected Gladiator trial is closed. Preserve the original evidence in
the local `gladiator-staging-trial-706-20261216T115336658Z` evidence directory
and the receipt and readback hashes recorded below. The retained independent
production guard readback `production-after.json` has SHA-256
`4ddbcbeb00924b8a237bf4366d1cd12f9ab174a38596d28440d0e16b975189ee`.
The staging scope updated 12 timestamps once and recorded successful
postflight, isolation and idempotency. Its exact approval is consumed.

The existing Gladiator production profile (retailer 15) uses the shared
retailer refresh workflow, the mixed refresh executor and its bound Review
Queue publisher. The Gladiator lane in the
[natural run 49712657609](https://github.com/SupplementScout/supplementscout/actions/runs/49712657609)
passed apply, independent postflight, idempotency and publication. The
separate H&B lane failed. [Watchdog 49729936490](https://github.com/SupplementScout/supplementscout/actions/runs/49729936490)
correlated Gladiator with its scheduled evidence as `PASS_WITH_REVIEW`.
The unmodified artifact SHA-256 is
`1ef76c3c8b5170529be527d3fa8103d91892c0f1d401da33ca6e10d208229406`.
The same Watchdog recorded a platform schedule gap for the Review Queue
Worker. Its [natural fallback](https://github.com/SupplementScout/supplementscout/actions/runs/49730446374)
passed with zero writes and no approved request to process.

The [onboarding runbook](../retailer-onboarding-runbook.md#connect-the-retailer-to-shared-automation)
records the bindings from an approved source profile through the existing
schedule, refresh, publication and monitoring. Watchdog configuration now
rejects missing or duplicate job bindings and missing or overlapping artifact
prefixes in shared workflows. The regression checks validate the live YAML
bindings offline and an additional synthetic profile through the existing
activation gate, with both cross-retailer negatives and a successful
activation check. The change covers monitoring validation and has no schedule,
data target or write authority changes. The exact release is recorded above.

| Area | Verified evidence | Readiness |
| --- | --- | --- |
| Scoped refresh onboarding | One native Shopify staging trial with 12 accepted, 22 held and 12 deferred offers. The existing production Gladiator profile independently demonstrates shared execution and monitoring. | Reusable for one approved, qualified retailer on an existing adapter. Each future retailer still needs its own source and commercial qualification, exact approval and first natural verification. |
| Preview and control ledger at 50–100 profiles | Offline preview sealed 100 parent and 200 child plans. Isolated PostgreSQL completed the 50 and 100 scope milestones, with 9,400 qualified row references at 100. Cross-retailer scopes, out-of-order approvals and replays were rejected. | Qualified for the tested planning and control scope. Live adapter and commercial throughput remain unmeasured at this scale. |
| Read-only schedule observer at 50–100 profiles | The bounded Phase A fixture classified all 50 and all 100 jobs when sharing run metadata, using 10 and 11 requests respectively. With one dedicated workflow per profile, it classified 23 healthy and marked the remaining 27 and 77 `UNKNOWN` at the 71-request cap. Phase A has no active production schedule. | Measure the intended workflow layout, including different scheduled run times and incomplete histories, within the observer's existing limits before relying on full coverage. |
| Production delivery and shared writer capacity | The bounded sample recorded 12 and 9 created runs against 65 configured slots per day on 14 and 15 December. Created runs reached terminal states. Eighteen first-attempt writer runs reported 130.82 aggregate elapsed minutes, with a maximum of 27.87 minutes. | Hold unattended rollout to 50–100. A representative rollout needs evidence of schedule delivery, queue drain and resource headroom using the existing protections. |

The next permitted onboarding, after its own approval, should follow the
runbook and verify a natural execution. The Gladiator staging trial stays
closed, new partners stay outside this scope, and the wider autonomy goal
and its observation criteria remain in this plan.

## 16 December 2026 Gladiator protected staging onboarding trial verified

[PR #706](https://github.com/SupplementScout/supplementscout/pull/706)
released approved HEAD `fe02007d7047cfec531e3dd7bedd8460fa155d81` as
main `8d31db38e60dac079efaa2b532570498dd70d00e`, with identical tree
`da4ff633d64b9065981f254634ca7b73bfd1c5a1`.
[Main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49790048838)
passed, including Project Guardian and baseline validation.
[Vercel Production](https://vercel.com/supplement-scout/supplementscout/9r1WQts6jwW4WymANeAa6jtP3xvV)
was READY on main. The site, robots and sitemap returned HTTP 200.

The renewed read-only qualification matched the previously approved
`18c4ffc6ba0f68f30752614e581bed227d28f8ac257de5754918257e9b7de89e`
package, the same complete Shopify source and the 46 approved bindings
on staging ledger 122. The qualification SHA-256 is
`3b659448bb89dfc82100f59689f81c1743dafdd78e1fa13f4285dc837e9d36d3`.
Staging had no execution conflicts or I/O or lock waits before apply.

The protected attempt executed once. It changed exactly 12
`last_checked_at` values. The 22 held and 12 deferred offers stayed
unchanged. Independent postflight verified unchanged prices, stock,
shipping, totals, URLs, mappings, catalogue, price history, Review
Queue and other retailers' offers. Monitoring and the guarded receipt
confirmed parent `COMPLETED`, child `APPLIED`, run
`baf6f145-6a50-4855-9554-3a2a7b7ef0cd` `SUCCEEDED`, one consumed
batch approval, 12 created and consumed row approvals and recovery
manifest `a43180a3-9e56-4c96-bef6-be784fd966da`.
The apply receipt SHA-256 is
`e9d086d823e51fe539710486b78a85dc41569472d2bc11c61330f6339e497d2e`.
Independent postflight SHA-256 is
`2265bd1a1a0f1d596fdd8a8d6b51e4bb748672133cee7df335540ae4acf3a42f`.

Read-only idempotency validation confirmed the consumed approval, a
single persisted run, the executor replay guard, and zero commercial
changes on the same exact sample. Reusing the released authority on the
current state was blocked before registration by the state fingerprint.
Idempotency evidence SHA-256 is
`966ed5900d866331b50525193c3354c3eadd0aab09b878d66034a0c72f7ee8b7`.
Staging remains at ledger 122 with the same three pending migrations.
Production remains at ledger 289 with an empty pending list and an
unchanged executor. The Gladiator staging trial and its approval are
consumed. Any further onboarding execution requires its own authorized scope.

## 16 December 2026 staging ledger 122 closeout and Gladiator trial release gate

[PR #705](https://github.com/SupplementScout/supplementscout/pull/705)
released approved HEAD `a29ce678893b9ce45aaf850130d2af93afcc10e5` as main
`e517272e6609c8180699844dda93bcedd8890575`, with identical tree
`7eb45f3c2e1d7d079c5b96e0fbeb69d6bce10f0c`.
[Main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49785828050)
and [Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49785828115)
passed. [Vercel Production](https://vercel.com/supplement-scout/supplementscout/2fcyeuM9WrAdvHJGNSkNFdipiaqB)
is READY on that commit. Independent read-only verification confirmed staging
ledger 122 with the three previously deferred migrations pending, and
production ledger 289 with an empty pending list.

The owner approved one protected Gladiator timestamp-only staging trial on
ledger 122 for package SHA-256
`18c4ffc6ba0f68f30752614e581bed227d28f8ac257de5754918257e9b7de89e`. Fresh native source and read-only SQL
validation on released #705 matched the same 46 bindings, 12 confirmations,
22 holds and 12 deferrals, with zero business or control writes. Renewed
qualification SHA-256 is
`83680be9c5cabdc6b75bd4d771d825ff8d3718861441adafab5786fcd4f2959c`. The released exact authority still points
to ledger 121 and the existing guard rejects the migration binding drift
before plan registration. No trial apply was attempted.

[Draft PR #706](https://github.com/SupplementScout/supplementscout/pull/706)
binds the same approved staging trial to ledger 122 by changing only its
profile selector and adding the sealed authority artifact. Exact HEAD
`fe02007d7047cfec531e3dd7bedd8460fa155d81`, selector SHA-256
`d41929e5f4b370bbebdb8659c4888b536e96153c8d6e42cc87c28bfc032bdb62`. The 54 focused tests, local Quick
and Full, Project Guardian, [remote Full](https://github.com/SupplementScout/supplementscout/actions/runs/49786680671),
GitGuardian and Vercel Preview passed.

The owner subsequently approved exact release of #706. Its release and
the independently verified one-shot trial are recorded above. The earlier
rejected trial and the completed migration and control close remain terminal.

## 16 December 2026 Gladiator staging executor migration applied and verified

[PR #704](https://github.com/SupplementScout/supplementscout/pull/704)
released the exact owner-approved HEAD
`39f83509bfb7d30dabe63fee933e22e9ad8bdbdc` as main
`0a30b2081e9e020e944b61634f9bcb7a50e28511`, with identical tree
`0566e77f428b9d382b2a087d48e0cb7466f42a74`.
[Main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49781899916),
including Project Guardian, and
[Baseline Validation](https://github.com/SupplementScout/supplementscout/actions/runs/49781899969)
passed. [Vercel Production](https://vercel.com/supplement-scout/supplementscout/GN6YthgTVGaeKCbn3WpnjgrTs8VZ)
was READY on that commit, with HTTP 200 on the site, robots and sitemap.

The separate owner approval covered a single rollback-only rehearsal and
one application of the exact selected migration on staging project
`hxnrsyyqffztlvcrtgbf`. Independent readback after the rehearsal confirmed
the original function and ledger 121. The protected applicator then
committed one migration. Independent postflight confirmed the exact saved
SQL, ledger 122 at
`813b440539c519338ed0c390b71048b9dfe4dfda41632fa695cdb7ea71b55d67`
and the repaired function body
`c1502fc2b9ffbee02bc5d4ebe0cdcc27367eb2ed3023e79092240426a8b68e10`.
Function ownership, permissions, security-definer status and search path
were preserved. Catalogue counts and all 46 Gladiator offers matched their
baseline. Staging had zero blocking or I/O-waiting sessions and zero
conflicting execution controls before and after the operation.

The [applicator receipt](evidence/STAGING-EXECUTOR-122-CLOSEOUT-2026-12-16.json)
has SHA-256 `0a8cbf65db311b627433876936110d00f38dce2b869453df016e501ed9b88daf`.
Independent staging postflight SHA-256 is
`585fd468726dba5fad732f01266692cda2e7c86efb464b5f0d69c3a2cdf5078b`.
Production stayed at ledger 289 with zero pending migrations and an
unchanged executor body and ACL. Its independent postflight SHA-256 is
`6a1f5d29ae794820f003a92a656c896ff18cc2146e28749b44e98fc1e2b3a787`.

This receipt-bound repository change consumes the applied migration and
restores the same three pending staging Review Queue candidates with their
original checksums. Each requires its existing approval before application.
The next onboarding operation requires fresh source evidence, a newly sealed
scope on ledger 122 and a separate exact owner approval. The earlier
Gladiator attempt and its control close remain terminal.

## 16 December 2026 Gladiator staging executor repair ready for review

[Draft PR #704](https://github.com/SupplementScout/supplementscout/pull/704)
binds the staging-only repair at exact HEAD `39f83509bfb7d30dabe63fee933e22e9ad8bdbdc` on
`b23e9c612ffd3577916359f92794e6bade98a2cc`. The existing mixed executor
keeps its approval and replay logic and receives the staging request keys,
runtime guard and recovery table. The migration preserves function ownership,
permissions, security-definer status and search path.

The read-only selector returned one staging migration and zero production
migrations. Production stays at ledger 289, fingerprint
`b6fecd0cf9ceb435e85b28a92b830b947fdf9ebbf73637dc79fa8e36fef0e332`.
Staging preflight and the applicator's existing schema and permission checks
passed with zero writes. Only the three unrelated Review Queue candidates are
temporarily deferred. Restore their intact selection in the receipt-bound
staging closeout.

Staging project `hxnrsyyqffztlvcrtgbf` is at ledger 121, fingerprint
`9333b901bb0ad6799cef3b89bc17d49086738fc9181e6e6cd7cee0148788da6c`.
The expected ledger 122 fingerprint is
`813b440539c519338ed0c390b71048b9dfe4dfda41632fa695cdb7ea71b55d67`.
Migration `20261216103000_restore_staging_mixed_batch_executor_target.sql`
has forward SHA-256
`bffdcfc805a050ab54454d1ff712aecac67c8119573af956c9427cf70349b8f0`
and rollback SHA-256
`aa2380335846b5811c74ed4e1f5b0ad7c9fa2caa9a8560049f87c21215fc0e43`.
Applicator confirmation is `68d0966518532136`.

The 146 focused tests, local Quick and Full, Project Guardian,
[remote Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49777359436),
Baseline Validation, GitGuardian and Vercel Preview passed. The isolated
PostgreSQL result covers 26 mixed fixture rows, 12 ledger negative controls,
replay, recovery, rollback and rejection of the production target and a
queued Review Queue request. Test log SHA-256
`dd1bdf7dbac99e78939f505af64524e4c1bd6f7ceda1aa621b3af2cfa71fcf5c`.

The owner subsequently gave exact release and separate staging SQL approval.
The release, rehearsal, application and receipt are recorded above.

## 16 December 2026 Gladiator staging trial rejected and safely closed

[PR #703](https://github.com/SupplementScout/supplementscout/pull/703)
squash merged approved HEAD `c7f0f52626df5883d7881236d2da1f79d9711afa`
as main `b23e9c612ffd3577916359f92794e6bade98a2cc` at 09:59 UTC.
The released tree is identical. [Main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49769902251)
passed with Project Guardian and Baseline Validation. [Vercel Production](https://vercel.com/supplement-scout/supplementscout/Fugvczbh5mWsx4tRutU5V7a1Kz3i)
is READY on the exact main SHA.
Public health returned HTTP 200. Production ledger 289 has zero pending
migrations.

At 10:05 UTC the released selector passed an exact fresh staging dry-run
for the approved 12 timestamp confirmations, with all 46 bindings present,
22 holds and 12 deferrals. Independent staging baseline found no conflicts.
The single authorised attempt registered and approved a child, then the
executor rejected it with `RSBI_SOURCE_SCHEMA_MISMATCH`. The installed
staging dispatcher reaches the unreviewed implementation whose schema and
target guard are production-specific. The function body matches migration
`20261008200000`, which is present in the staging ledger. The executor
rejection diagnostic SHA-256 is
`ef983707c92285591e6735a048a520a7fe0e450c19c16293defd95fd1b0f23c2`.

The independent failure postflight compared all 46 offer rows and the
catalogue, mapping, price history, Review Queue and other-retailer
fingerprints. All were unchanged. There were zero applied runs, row
approvals and recovery receipts. The reconciliation evidence SHA-256 is
`0323defa9b96e6be7234322b78ecc2fc4e7d5fe5d4ce3578b11d608e083b6261`.
No apply retry followed. Successful-apply idempotency and live onboarding
verification remain open.

At 10:21 UTC the separately approved existing expiry RPC closed exact
parent `ea085a9d-3d40-44de-a953-dc99a177f40a` and its unconsumed
approval. It wrote three control records and zero business or history
rows. The receipt SHA-256 is
`a31093f6fe24131c4e8decbac0fdde498f7cbd1a30c0b773968eaddb2e6fb8e7`.
Independent monitoring confirmed both plan records `EXPIRED`, matching
audit events, zero live conflicts and unchanged business state. Independent
postflight SHA-256 is
`c99a5ca5c8132881ce54af43cac54c32a17f25044ce74b4dd0cebe80f7af00e0`.

The local staging-only proposal restores the staging request keys, runtime
guard and recovery table in the existing executor with exact function
lineage and unchanged grants. It retains the cached state reads and the
remaining business and replay checks. The forward and rollback hashes are
`43072f05511d864b6b3306740ffc9589de3e62eccbb9478d9d79eb5acf1374d5` and
`78a330de1888e262e5680712d3dcca02344155088541ff1d4e57ddd8af96aaed`. Isolated PostgreSQL
reproduced the rejection, then passed 26 mixed fixture rows, 12 ledger
negative controls, replay and recovery, production target rejection,
unchanged permissions and exact function rollback. Qualification SHA-256
is `71bc680f700d97404b3d88048bcedf509bef619bc72e9bc59b42ed6b4c030c8f`.
This prototype remains local diagnostic evidence. Draft PR #704 above
records the exact selected migration, rollback and approval boundary for the
staging repair.

## 16 December 2026 Gladiator staging trial approved and selector qualified

The owner approved one guarded staging trial on the original 12-offer
package SHA-256
`ccd40ab911617b6a03f1dde1ed9a58227f6a6dad5ea47bf01f58526ff7b2941d`.
A fresh complete native capture and SQL validation at 09:28 UTC matched
all 46 bindings, the identical 12-offer partition and the same
timestamp-only deltas. The 22 held and 12 deferred offers remain excluded.
Independent staging readback found ledger 121 and zero conflicting
parents, approved imports or Review Queue requests. The validator,
approver and executor credentials passed staging identity checks in
read-only transactions. Revalidation SHA-256 is
`171d5982b34db8fdf91e21fcaf338955a4357ed23a775d007ae26e7885750e21`.

[Draft PR #703](https://github.com/SupplementScout/supplementscout/pull/703)
binds the exact trial through the existing stage selector and authority
artifact. HEAD `c7f0f52626df5883d7881236d2da1f79d9711afa`, tree
`6215b2a104f74eced1fd559a4d5358ea696f2e71` and selector SHA-256
`abbf66b9f17e89b333ba32d89b5800869a30f5a41be1bbefa5f005648caf1476`
are recorded for separate exact release approval. The diff comprises the
staging profile and its scope file. Production ledger 289, SQL,
permissions and schedules are unchanged. Local Quick and Full, 64 focused
tests and Project Guardian passed. [Remote Full](https://github.com/SupplementScout/supplementscout/actions/runs/49764725660)
passed, including Project Guardian and Baseline Validation. GitGuardian
and Vercel Preview passed. The remote integration job skipped as configured.

Once the selector is released and verified, renew native evidence,
independent baseline, SQL validation and conflicts on the exact released
tree. Confirm that the owner-approved sample and effects still match
before one protected apply. Verify postflight, zero-write idempotency,
isolation and monitoring. At this checkpoint no staging apply has run.

## 16 December 2026 Gladiator staging approval package renewed

At 09:08 UTC the existing protected validator ran in a read-only
transaction on staging project `hxnrsyyqffztlvcrtgbf`, retailer 12 and
ledger 121. Complete native Shopify evidence matched all 46 approved
bindings. The SQL and exact-scope checks passed for 12 timestamp-only
confirmations. The trial excludes 22 held and 12 deferred offers.
Independent staging readback found 46 offers, 46 mappings and zero active
parents, approved imports or Review Queue executions. No writes occurred.

The exact proposal SHA-256 is
`ccd40ab911617b6a03f1dde1ed9a58227f6a6dad5ea47bf01f58526ff7b2941d`.
Independent staging readback SHA-256 is
`5713771bcd25092476de855b7bf34ee5f0fea958f8610c7af4bc154072e5a4bb`.
The sample is 2192, 2195, 2197, 2199, 2204, 2215, 2224, 2226, 2228, 2230,
2234 and 2237. It proposes twelve `last_checked_at` changes and zero
commercial, catalogue, mapping or price history changes. The SQL validation
is valid until 09:22:10 UTC. On approval, the exact selector goes through the
existing release review, then the guarded run renews source, state, conflict
and SQL checks before using the separately approved write scope. Any drift
in the sealed partition requires a new decision.

Close the trial with the execution receipt, independent postflight,
zero-write idempotency and proof of isolation for the full staging scope.
An independent 09:12 UTC staging snapshot matched all 46 pinned offers
and contained 46 price history entries and zero Review Queue entries.
The existing postflight verifier accepted a no-op comparison and
rejected five local negative controls covering freshness outside the sample,
price, stock, mapping and history. Baseline evidence SHA-256 is
`7f9f3611bd308af7029e6aeb111f4c3228ef54e169ecfceb271559516d6c7194`. Capture a new
baseline immediately before the separately approved write and compare it
with a fresh readback and the actual execution receipt.
Check scheduler delivery and Watchdog reporting separately. The existing
50- and 100-retailer rehearsals cover synthetic planning and control
isolation. Validate production delivery capacity against live scheduling
evidence.

The second full UTC-day comparison, for 15 December, found nine scheduled
runs created across the same 12 workflows against 65 configured slots.
One Review Queue Worker run was created against 48 configured slots.
All nine runs reached a terminal state. Their first non-skipped jobs
started two to six seconds after creation. Cron and timezone definitions
were unchanged. GitHub's creation count cannot identify which individual
slot a delayed run came from. The follow-up support evidence SHA-256 is
`904c065da1c10a826ad932da371ba70874ecf7f166acb153db36616bc5fa7d3e`.

## 16 December 2026 overnight release checkpoint

[PR #702](https://github.com/SupplementScout/supplementscout/pull/702)
released exact closeout HEAD `398d81dc4e8ee90ca96f257389966ec4ede6c29c` as
main `d1a43032c78bad7c2ea464d5247f66897f497ad4` at 08:35 UTC, with identical
tree `0c56ab2fc37859f7bce81b9db85bc04325310493`. Quick, Full, 110 focused
tests and the [PR Full gate](https://github.com/SupplementScout/supplementscout/actions/runs/49750835084)
passed. [Main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49754754660)
passed with Baseline Validation.
[Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49754754752)
passed. [Vercel Production](https://vercel.com/supplement-scout/supplementscout/6oqNtp9JRmwqBCmXWzPrZXDWNhxP)
is READY on the exact SHA. Site, robots and sitemap returned HTTP 200.
Protected readback is CURRENT at ledger 289 and zero pending migrations.
The released check made zero database writes. Release evidence SHA-256 is
`4ccd94e2df1591ab793e2031ca56217c70d349cc47e1299913e98eda70460410`.

By 08:36 UTC, 3,135 offers were commercially fresh and 1,643 expired
across 4,778 public candidates in 14 profiles (65.61%). Among the 3,323
public candidates in the latest exact scopes for 13 source-reachable
profiles, 3,134 were fresh (94.31%). All 189 expired in those scopes were
H&B preflight candidates. Of the 1,643 expired public candidates, 865
were externally blocked at 10 Reps, 211 were outside approved writers,
378 matched guard holds or review, and 189 awaited H&B apply. The latest
eBay queue execution added one fresh restock. Eight held PPLabs offers
crossed the 24-hour threshold as expected. Readback SHA-256 is
`c91ef5fdacb28f81e4a4439da80acbb186aa4a8b75a681b1f30df2542a9a5914`.

The 08:58 UTC cutoff read independently confirmed the same totals and
all 14 profile counts. The renewed GitHub read just after 09:00 UTC
still showed no H&B cycle after #699 and no Whey Okay or 6 Pack natural
run after their observation producers were enabled. The 07:58 UTC
queue worker remained the latest scheduled delivery. The
cutoff inventory and GitHub evidence SHA-256 is
`32ecc772734501aace7d7dfac9ac7868fbff6206b6a77c33ccba17968cf4e0c4`.

Keep the permanent objective of autonomous ordinary prices, seasonal
prices and stock plus reusable onboarding. The first H&B cycle on #699,
the first Whey Okay and 6 Pack cycles with their enabled producers,
an eligible automatic fallback request and natural delivery consistency
remain to be verified. A seasonal execution needs an exact, naturally
occurring qualifying event. Obtain fresh Gladiator staging proof and
the exact approval before proceeding with the one bounded staging write.
10 Reps remains externally blocked pending the permanent feed.
The 14-day observation stage has not begun. Preserve the PPLabs schedule,
PPLABS_REFRESH_ENABLED, the Draft #615 and the Predator's Gear exclusion.

## 16 December 2026 6 Pack selected migration applied at ledger 289

The owner approved package SHA-256
`d306d58dc4b19e58bc76c6b7d35ecaeb4828b0008d30a5705889d51bbc80530d`,
covering a single rollback-only rehearsal and a single application of
`20261214214000_enable_six_pack_scheduled_price_observations.sql`
on project `aftboxmrdgyhizicfsfu`, with confirmation `543c8ad31b77ed64`.

The exact main SHA, both SQL hashes, 504 approved bindings and both
withdrawals matched. GitHub had zero active runs and Supabase had zero
conflicting parents, review requests, approvals or I/O waiters. The automatic
physical capacity check passed with 5.39 IOPS, 56.77 kB/s throughput, zero
queued device operations and 43.7% available memory. Independent readback
after the successful rehearsal confirmed rollback to ledger 288 with the
same producer, bindings and permissions.

The protected applicator committed the migration once. Independent
postflight found one applied entry at ledger 289, fingerprint
`b6fecd0cf9ceb435e85b28a92b830b947fdf9ebbf73637dc79fa8e36fef0e332`,
with unchanged catalogue and price history counts, function bodies and
grants. The new producer enables scheduled observations for 504 approved
bindings with public use blocked. The legacy producer stays disabled.
Offers 1984 and 2396 remain outside the writer.

The exact [applicator receipt](evidence/SIX-PACK-OBSERVATIONS-PRODUCTION-289-CLOSEOUT-2026-12-16.json)
has SHA-256 `e9b0fb28801097904e839f30e29067f81650e27494fb68a650f51d42eef82ebb`.
Independent migration evidence SHA-256 is
`6e315dbdb845f77b0d4575f77d8fdf4a1f218089958f443c1bb28e4891a2b3cf`.
This repository closeout consumes the selected entry. Verify the next
natural 6 Pack cycle with the enabled producer and a qualifying seasonal
event separately. Never reapply the completed migration.

## 16 December 2026 Review Queue approved-request execution

A separate [07:15 UTC manual Worker run](https://github.com/SupplementScout/supplementscout/actions/runs/49742132620)
processed one previously approved eBay request for offer 2724. Independent
readback confirmed status EXECUTED, £34.99 to £32.99, a restock, one price
history record, one offer write, zero shipping, URL or mapping changes and
successful postflight and idempotency. Resource capacity passed at 6.81
IOPS, 421.20 kB/s and zero queued device operations. Independent evidence
SHA-256 is `5035427732be0adb49a66b7e3b8997cf77e1f1565790530d21b630ed9bff01af`.
This confirms the manual protected execution path. The next
[natural Worker schedule](https://github.com/SupplementScout/supplementscout/actions/runs/49748644675)
arrived at 07:58 UTC, 899 minutes after the preceding scheduled run. It
started immediately and passed with zero eligible requests, zero failures
and zero writes. The fallback with eligible work and consistent schedule
delivery remain pending.

## 16 December 2026 6 Pack observation selection released

[PR #701](https://github.com/SupplementScout/supplementscout/pull/701)
released exact HEAD `acf42cd62e7ae9fcd3615feb68a8d357c2bb45e1` as main
`b5ef38fada287fc9e8d0d8b048f8e0aa9135f5e3` with matching tree
`42c9e8aedabdcc947851bef10088e978b2a42dca`. The 110 focused tests, Quick,
Full and the existing isolated PostgreSQL evidence passed.
[PR Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49741039814),
[Main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49743201924),
[Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49743202028)
and [Baseline Validation](https://github.com/SupplementScout/supplementscout/actions/runs/49743202092)
passed. [Vercel Production](https://vercel.com/supplement-scout/supplementscout/7CxkT3WsStJuhmkotLdyVgUWysEq)
is READY on the exact SHA. The site, robots and sitemap returned HTTP 200.

Protected production readback returned CURRENT at ledger 288 with precisely
one pending selection,
`20261214214000_enable_six_pack_scheduled_price_observations.sql`. The selected
control preflight passed with zero blockers and zero writes. The exact owner
package SHA-256 is
`d306d58dc4b19e58bc76c6b7d35ecaeb4828b0008d30a5705889d51bbc80530d`.
It binds one rollback-only rehearsal and one application after successful
rehearsal to project `aftboxmrdgyhizicfsfu`, the reviewed SQL and rollback,
confirmation `543c8ad31b77ed64` and ledger 288 to 289. Renew lineage,
capacity and conflict checks before any authorised execution. At this
checkpoint the separate approval is pending and the producer is disabled.

The [07:26 UTC GYM HIGH source monitor](https://github.com/SupplementScout/supplementscout/actions/runs/49743819780)
passed with review. It read 26 parent products and 70 rows, of which one was
an approved existing mapping, four gift cards, 16 accessories for review and
49 supplements for review. Production writes were zero. Its
[evidence archive](https://github.com/SupplementScout/supplementscout/actions/runs/49743819780/artifacts/16973418405)
has SHA-256 `dfedfcced2c928d939eba1aceb250e4b5696b9b3e6de1b4627103ede6e74c511`.
Hosted refresh idempotency still requires the next natural refresh. The
source monitor exercises the separate read-only discovery scope.

## 16 December 2026 Whey Okay release verified and 6 Pack selection qualified

[PR #700](https://github.com/SupplementScout/supplementscout/pull/700)
released the exact receipt-bound closeout HEAD
`14a255e057f0e7ad6707687135fabe69ae2669ee` as main
`f9dbe51db859f0af3e82845ea96c23ff791c5271`, with identical tree
`767a7fe9c8e291d59dbeccf8cdacef4759dda9fc`.
[Main Full](https://github.com/SupplementScout/supplementscout/actions/runs/49739487321)
passed with Baseline Validation and
[Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49739487250)
passed. [Vercel Production](https://vercel.com/supplement-scout/supplementscout/2HKpSzimdDxUsfE99nGWiTUjSdvB)
is READY on the exact SHA. Site, robots and sitemap returned HTTP 200.
The protected verifier returned CURRENT at ledger 288 with zero pending
migrations, zero writes and fingerprint
`4a8a82a49c8f9bb08240803a3bf1556d420abb9ea32fba6ca4e25c81afcf2076`.
The migration is closed. Release evidence SHA-256 is
`9a8b4d7a49fe5aaccc56b37502f5dcc652a3280fe8f1bbb8d604152fc3a377e6`.

The existing 6 Pack candidate was previously validated against the
expected post-Whey recorder in isolated PostgreSQL, including guarded
rollback and six negative controls. The current production readback
matches both pinned function bodies and permissions, all 504 approved
bindings, the 506 physical offers and mappings, and the two withdrawals
1984 and 2396. The legacy producer remains disabled. No active parents,
review requests or approved atomic rows were present at qualification.
Production lineage and scope readback SHA-256 is
`7fe8b35fedfbf1a8bbe94e134c85dfcbe3daa854fe280df7410196144c739689`.

The selection binds only
`20261214214000_enable_six_pack_scheduled_price_observations.sql`,
forward SHA-256 `9be5e29aeecdb554e632509d6e320a753aca905dae6dc7cfbb99e77cd562bf04`,
rollback `7f788a28bc3297d4fbeaa9c20eb1ce5c624c7b6c3a7cb035c8ced646d8c761fb`
and applicator confirmation `543c8ad31b77ed64`. After a separately
authorised rehearsal and application, the projected ledger 289 fingerprint
is `b6fecd0cf9ceb435e85b28a92b830b947fdf9ebbf73637dc79fa8e36fef0e332`.
The code selection grants no catalogue changes. It preserves the existing
schedule, protected writer, source/identity and stock policies, and staging
ledger 121. Before attempting the selected migration require exact owner
authority, current resource and conflict checks, and the protected source
and lineage preflight. The 6 Pack producer stays disabled until then.

## 16 December 2026 Whey Okay selected migration applied at ledger 288

The owner replied `zgoda` to the exact Whey Okay package with SHA-256
`f2bf698467e1c7eb95060dc12c2a7eab105ad2656056c1d303f013628ac93d70`,
covering one rollback-only rehearsal and one application. This decision
covered only project `aftboxmrdgyhizicfsfu`, the selected file
`20261215021500_enable_whey_okay_seasonal_price_evidence.sql`, its sealed
forward and rollback, and applicator confirmation `b4955254460632b8`.

The refreshed protected preflight passed at ledger 287 with no active
catalogue plans, review requests or I/O waiters. The paired physical
capacity sample passed at 06:44 UTC with 16.73 IOPS, 916 kB/s, zero
queued device operations and 42.7% available memory. The protected
rehearsal rolled back. Independent readback confirmed the migration
was absent, the producer was still disabled and the five checked
function bodies and grants matched their pre-state.

The existing protected applicator committed the exact migration once.
Independent postflight found one ledger entry, the expected fingerprint
`4a8a82a49c8f9bb08240803a3bf1556d420abb9ea32fba6ca4e25c81afcf2076`,
and unchanged counts for products, variants, mappings, offers and price
history. It verified the expected new registrar and recorder function
bodies and the same five permission sets. Whey Okay's approved-589
producer is enabled for standard single purchases. Its public use is
blocked. PPLabs, H&B and Gladiator remain enabled with publication blocked.
The exact [applicator receipt](evidence/WHEY-OKAY-SEASONAL-PRICE-PRODUCTION-288-CLOSEOUT-2026-12-16.json)
has SHA-256 `1cad0326816b043c0fa09a0f683607730ba62d30fae397796942fa881ba65d99`.
The independent readback SHA-256 is
`3d9d042f3fecacc4e53e303bb8abf77eee7ceb90834db68efc1d7f0f01378b94`.

The receipt binds the production inventory to ledger 288 and removes
the consumed selection. After the closeout release, verify the live
repository/production match and the next natural Whey Okay execution.
A qualifying seasonal event remains pending. Keep 6 Pack outside the
selected inventory until that lifecycle is closed and the previously
isolated candidate matches the actual production recorder and grants.
Do not repeat the completed migration. The Gladiator staging proposal
remains unapproved for writes and its validation window has expired.

## 16 December 2026 renewed protected Whey Okay and staging packages

The exact Whey Okay migration registered by #698 remains pending at
production ledger 287. A fresh protected preflight on the released #699
tree returned CURRENT with no control blockers. Independent readback
matched all 589 approved production bindings and both 870-row physical
inventories, preserved the legacy offer 73 exclusion and verified all
five pinned function bodies and grants. The producer is still disabled.
There were zero active Whey parent approvals and zero active requests.
The existing paired Supabase probe passed at 06:09 UTC with 8.35 IOPS,
268 kB/s, zero queued device operations and 37.1% available memory.
Renew the protected checks before any write. The exact approval package
SHA-256 for one rollback-only rehearsal and one application is
`f2bf698467e1c7eb95060dc12c2a7eab105ad2656056c1d303f013628ac93d70`.
It retains project `aftboxmrdgyhizicfsfu`, transition 287 to 288, the
reviewed forward and rollback hashes, and confirmation `b4955254460632b8`.
No rehearsal or application has been performed.

At 06:07 UTC a fresh complete Gladiator native capture matched all 46
approved bindings in staging project `hxnrsyyqffztlvcrtgbf`, retailer 12
and ledger 121. The protected validator passed on the same 12 exact
timestamp-only offers, with 22 held and 12 deferred. Independent readback
found zero active parents, zero active children and 46 staging offers.
The probe recorded zero control or catalogue writes. The new proposal
SHA-256 is `d58b44047792d7cac9be6b9c7deb81c38c67292644424accec42c02a161fa59e`.
The exact offer scope is unchanged at SHA-256
`b7e06361e5cbe3d0fce3e44d76504ea56126e0ca4302ff43a1967c55fbf369d4`.
The read-only validation expires at 06:21:55 UTC. Gate both activation of
the exact staging selector and the single operation on the existing
owner-bound approvals. Renew native capture and SQL proof when expired.

## 16 December 2026 hosted Watchdog and natural Workflow Run fallback

[Natural Watchdog 49729936490](https://github.com/SupplementScout/supplementscout/actions/runs/49729936490)
was created at 05:52:06 UTC on released main
`4c70dc36623dc9c2d0585a1d4b953736c06a27d9`. Its job started eight
seconds after creation. The hosted commercial freshness result was
`COMPLETE` for all 14 scheduled profiles with no evidence gaps, unknown
delivery or unverified timestamps. At 05:53 UTC it found 3,142 fresh
and 1,635 expired candidates out of 4,777, with zero database writes.
The legacy unscheduled row remains outside this aggregate. Hosted
archive retrieval and the released aggregate have now been verified.

The monitor reported `REVIEW_QUEUE_WORKER_SCHEDULE_BROKEN` as expected
after 774 minutes without a scheduled Worker run. It completed and
published its artifact despite this alert. The existing `workflow_run`
[fallback 49730446374](https://github.com/SupplementScout/supplementscout/actions/runs/49730446374)
was created two seconds after Watchdog finished and its job started
four seconds later. The protected batch passed with zero processed
requests and zero writes. The decision audit reported 917 pending
decisions, 40 review-attention cases, zero active executions, zero system
failures and zero execution calls. Independent readback confirmed no
in-scope active, created or completed execution requests during fallback.
This verifies natural delivery of the fallback for an empty approved
queue. Ordinary Worker schedule delivery and capacity sampling during
eligible fallback work still need production evidence. No schedule,
permission, approval, or concurrency changes were made.
Exact readback SHA-256 is
`a5fb2d50f0050c30393378dea0005cb99cef6bc80b14ad40ea487ad7c7fe6493`.

## 16 December 2026 05:27 UTC commercial scope reconciliation

The 24-hour public count was 3,142 fresh and 1,635 expired of 4,777
across the 14 scheduled profiles (65.77%). H&B's 187 formerly fresh
offers crossed the threshold. All 219 H&B offers were expired at this
read. The exact 189 offers from the last read-only preflight await new
source confirmation on released #699. Thirty distinct current guard
holds have sealed Review Queue cards. The earlier source and approval
window cannot authorise a repeated operation.

Of the 1,635 expired public candidates, 865 are externally blocked at
10 Reps, 211 are outside approved writers and 370 are guard-held. The
remaining 189 are the H&B candidates awaiting a fresh natural execution.
All delivery prices and freshness timestamps were known. Zero cases were
unexplained. All expired candidates remain counted in the public measure.
The snapshot and exact scope evidence SHA-256 is
`50dfa3e484959b64df326953695591ff2fabf76fe313b167dbb7587c02ecadb7`.

At 05:50 UTC a separate read matched every offer ID in the latest
retained executable sets across the 13 source-reachable profiles.
Among the 3,323 currently public candidates in those sets, 3,134 were
fresh (94.31%). The 189 expired candidates matched all and only the H&B
preflight set that did not reach execution. This point-in-time scope
measure stays separate from the full public count and the 14-day
qualification. Any new execution still requires fresh evidence.
The independent scope result SHA-256 is
`0adcd6130355271e1d7057bd6e085ede30ed671043016e3869b66b0c5f304f82`.

## 16 December 2026 H&B source timestamp release

[PR #699](https://github.com/SupplementScout/supplementscout/pull/699)
released the exact candidate `d001e1b83200744d656981c80b72d09d7e7c5f45`
under the overnight code delegation. The standard squash updated main
to `4c70dc36623dc9c2d0585a1d4b953736c06a27d9` with the reviewed tree
`0dd0d957842737e0a1d9d6b87e0121ec0aa285af`. Only the Partnerize reader
and its existing test changed. The reader uses the shared timestamp
normaliser while the SQL validator preserves exact source matching.
The release preserves two-capture confirmation, approval expiry,
catalogue and identity rules, and `PUBLICATION_BLOCKED`.

The trailing-zero regression failed on the old reader and passed on the
exact candidate. All 46 focused tests and Quick passed. Full evaluated
4,849 tests, with 4,846 passed, three configured skips and zero failures.
Five isolated PostgreSQL cases passed, with the two restricted historical
replays skipped. Original local evidence hashes were restored and
verified after the isolated gates. [PR Full](https://github.com/SupplementScout/supplementscout/actions/runs/49715893360),
GitGuardian and Vercel Preview passed. [Main Full](https://github.com/SupplementScout/supplementscout/actions/runs/49719781904)
passed with embedded Guardian and Baseline Validation. The standalone
path-filtered checks and remote integration were not triggered by this
code-only diff. [Vercel Production](https://vercel.com/supplement-scout/supplementscout/5Ex3n13Ddy7CsiBU276FHX9qThuP)
is READY on the released SHA. Home, robots and sitemap returned HTTP 200.
The previous production deployment was verified READY before merge.

The protected production readback still reports ledger 287 and fingerprint
`708dfd6939dcdd4ad262c00cd979f32c122458500cf53657dc4455bda395f477`.
Only the selected Whey Okay migration is pending. The readback made zero
writes. PPLABS_REFRESH_ENABLED is `true` and #615 remains Draft. The
H&B catalogue has not been replayed. Verify the next natural H&B apply,
independent postflight and zero-write idempotency on the released code.
Release evidence SHA-256 is
`a7a3d0315145a177db5136ff17d04fe64a7f8e1d1e0ebc5fb26ef5219331bdd6`.

## 16 December 2026 PPLabs first natural production cycle after producer activation

[Scheduled run 49717253847](https://github.com/SupplementScout/supplementscout/actions/runs/49717253847)
was created at 04:19:11 UTC. Its job started four seconds later on the
released `703b038970d90ae7f15c4450c42fe743f6c58768`. The complete native
GBP source returned 1,081 products and 2,660 variants on five pages. The
same independently matched capture and source fingerprint bound both
segments. Preflight passed with zero writes. The protected executor
confirmed 1,287 of 1,339 approved bindings and held 52, including 30
missing variants and 22 aggregate stock cases.
The proportional calibration scored 1,309 mapped variants. With 1,123
previously available, 22 new unavailable and four restocks, the net change
was 18. The gross threshold of 12 and the product-family concentration
checks kept the newly unavailable rows in review.

Segment A's 655 confirmations passed independent database postflight
at 04:30:53 UTC. Segment B's parent registered at 04:32:28 UTC and
confirmed 632 offers. Recomputing B's baseline hash from the independently
read A snapshot reproduced the sealed B baseline, and the two executable
scopes are disjoint. Production readback matched all 66 consumed,
first-attempt child receipts and all 1,287 source timestamps. PPLabs
changed three verified ordinary prices and returned four offers to stock.
Delivery, URLs and mappings stayed fixed. The observation producer recorded
1,278 proven daily observations and three proven delivered-price changes,
all carrying `PUBLICATION_BLOCKED`. Zero writes occurred during the
fresh-source idempotency check. All six manifest exclusions remained
untouched in the 1,345-offer production inventory.

One sealed Review Queue publication made 69 operations, including 28
creates, 24 refreshes, 15 supersedes and two source resolutions. It made
zero catalogue writes. At 04:43 UTC production showed 1,108 fresh and
23 expired PPLabs commercial candidates out of 1,131. The preceding
read had 1,102 fresh and 25 expired of 1,127. Across all 14 profiles,
there were 3,329 fresh and 1,448 expired of 4,777 (69.69%). The natural
execution passed. Timely twice-daily schedule delivery and an eligible
seasonal event still require evidence. Independent run, handoff, queue
and production evidence SHA-256 is
`b7ac4300c367028a1ff6acd81971ae76239246883735ff5193bbe7d897995ed2`.

## 16 December 2026 Gladiator and H&B natural production execution

[Scheduled run 49712657609](https://github.com/SupplementScout/supplementscout/actions/runs/49712657609)
was created at 03:45 UTC on `703b038970d90ae7f15c4450c42fe743f6c58768`.
Gladiator started within five seconds. Its first natural observation run
after ledger 287 passed guarded apply, independent database postflight and
fresh-source zero-write idempotency. Independent readback matched 577
timestamps and all 29 consumed, first-attempt receipts. There were 567
proven daily observations bearing `PUBLICATION_BLOCKED`, zero price or
stock changes and zero commercial price-history changes. Formulation
holds 4111 and 4217 kept their previous values and timestamps. Review
Queue refreshed 26 cards in one sealed publication, with zero catalogue
writes. The 24 new unavailable variants were also price changes. A
read-only comparison with the existing proportional assessment kept
them in review on gross, total and four concentrated-family checks.
The same comparison kept 15 Discount Supplements stock changes in
review on gross and three concentrated-family checks. Both unchanged
controls passed. No guard or runtime setting was changed.

H&B initially qualified 189 rows (188 timestamp confirmations and a
GBP 19.99 to GBP 18.74 price change on offer 4608). The two mapped source
fingerprints matched. The apply validator failed before any offer or
control write with `RSBI_SOURCE_HASH_MISMATCH`, on the exact one-offer
price batch. The native Partnerize capture string ended in `.930Z`.
The existing atomic plan builder canonicalises the same instant to
`.93Z`, whereas the immutable batch keeps the reader string. The SQL
validator correctly requires both source bindings to agree. Production
readback found zero H&B parent plans, zero new timestamps and unchanged
GBP 19.99 on 4608. A separate successful H&B queue publication performed
34 operations, including 30 current holds, and zero catalogue writes.
Prepare the reader timestamp correction using the shared normaliser.
The next natural execution must verify H&B apply and idempotency.
Readback and proportional comparison SHA-256 is
`f4d964fb051efbe1a222356bb2b7b6b1a85592ba99fc093c5872a971237a4d4e`.

## 16 December 2026 registered producers and independent price evidence

A read-only production check across the 14 profiles found six enabled
identity-proven observation producers. GYM HIGH, Fit House and Jon's
have `eligible-after-separate-approval` public-use settings. PPLabs,
Gladiator and H&B have `blocked` public-use settings. Whey Okay, Simply
Supplements, 6 Pack and eBay have inactive entries. Discount Supplements,
Dolphin, KIOR and 10 Reps have no registered producer. This does not affect
the existing ordinary-price paths or their legacy price-history behavior.

Since the Gladiator migration readback at 18:16 UTC, the existing
price history contains 727 proven daily observations for these profiles:
49 GYM HIGH, 238 Fit House and 440 Jon's. Fourteen other Jon's
observations are quarantined: 11 identity-series resets and three returns
from out of stock. These rows cannot serve as verified regular-price
evidence. No newly proven delivered-price change was recorded in this
identity-proven window. eBay's separately verified ordinary price change
still has its existing price-history row. The first PPLabs and Gladiator
producer runs are still due. No permissions or publication settings were
changed. The read-only evidence SHA-256 is
`0f32c9ddde5514d39ae8bcb0706d48a0fbe06036b78938b1f9420ec723375361`.

## 16 December 2026 KIOR natural execution

[Scheduled run 49707115551](https://github.com/SupplementScout/supplementscout/actions/runs/49707115551)
was created at 03:06:06 UTC on `703b038970d90ae7f15c4450c42fe743f6c58768`.
The job started four seconds after creation. It confirmed all 11 exact
offers. Independent database postflight and fresh-source idempotency
passed. Separate production readback verified all 11 timestamps and
the first-attempt receipt with a consumed approval. Ten public offers
remained in stock and fresh. The eleventh was already unavailable.
There were no review rows, commercial changes or history writes.
Artifact `16957389386` and the independent readback are bound by
SHA-256 `caa8180a01a0213a0a1dde684791d72847b522aec1d06079ddf4d2d0a37659f9`.
The existing missing pack and size evidence still blocks seasonal capture.

## 16 December 2026 Discount Supplements natural commercial verification

[Scheduled run 49703524685](https://github.com/SupplementScout/supplementscout/actions/runs/49703524685)
was created at 02:40 UTC on `703b038970d90ae7f15c4450c42fe743f6c58768`.
It confirmed 91 timestamps out of 109 approved bindings and kept 15
newly unavailable offers and three identity conflicts in review. The
independent database postflight, fresh-source zero-write idempotency
and automatic Review Queue publication passed. A separate production
readback matched all 91 source timestamps, the completed parent, five
first-attempt receipts and five consumed approvals. The single sealed
publication refreshed 18 cards and made zero catalogue writes. The
refresh changed neither price, stock, delivery, URLs, mappings nor
price history. The 81 fresh and 53 expired public candidates were the
same as in the previous snapshot.

At 02:47 UTC the independent 14-profile snapshot counted 3,323 fresh
and 1,450 expired public candidates out of 4,773 (69.62%). Its largest
remaining cohorts were 10 Reps (865), Whey Okay (183), 6 Pack (123) and
eBay (92). This is the raw 24-hour public count. The paired execution
and commercial snapshot SHA-256 is
`ba1dfc839522bcd5e92d719031fd743cec46f2bb9e90f1272142e1618d173eab`.
Hosted independent postflight SHA-256 is
`16dc3ada95857adb600446d3d726b86a0ff525f00df06c99028c669989aed466`.

At 02:52 UTC all 1,450 expired candidates matched current evidence.
10 Reps accounted for 865, the latest sealed publications held 373,
and 211 fell outside the exact released manifests. The remaining eBay
offer 2695 failed `CANONICAL_GTIN_INVALID` and `GTIN_MISMATCH` on the
current source. The publisher retained historic review 619, whose
approved evidence expired and has zero execution requests. That approval
grants no current write authority. Zero cases were unexplained and zero
expired offers qualified for immediate writes in this snapshot. The raw
freshness measure includes every held and externally blocked offer.
Read-only scope reconciliation SHA-256 is
`f84661a2791027d3b030062655c7e1224bb5ba8bd2103c50fc71f23709f034d4`.

## 16 December 2026 Discount Supplements source qualification

The bounded native quote check at 02:01 UTC matched offers 774, 775 and
776 in the complete Shopify catalogue and confirmed GBP in the native
currency endpoint. The exact Ajax product response returned HTTP 429
with Retry-After 60, so the probe stopped before admitting any quote.
Evidence SHA-256 is
`d3afd0f98221362fdfea3e6740f6bf06086544cf74782598f4cde2f5fa046d16`.

The [scheduled read-only Stage 1](https://github.com/SupplementScout/supplementscout/actions/runs/49701524935)
later processed 344 parents and 1,002 source variants on the released
main. It reported 82 unchanged and 27 importer-safe rows with zero
database writes. The retained catalogue still showed GBP 18.99 and
compare-at GBP 34.99 for the three exact approved variants. The
comparison did not supply native quote continuity or durable verified
regular prices. The separate seasonal producer proposal remains inactive.
The scheduled evidence artifact `16955124531` is hashed
`6c77412f121e05e7ce6ef5cdbd88ef49005b327a591d66344862ee509afc4023`.

## 16 December 2026 eBay natural commercial verification

[Scheduled run 49693508680](https://github.com/SupplementScout/supplementscout/actions/runs/49693508680)
was created at 01:31 UTC on `703b038970d90ae7f15c4450c42fe743f6c58768`.
The natural apply, independent database postflight, fresh-source
idempotency, same-run evidence seal and Review Queue publication passed.
Independent production readback verified 223 consumed approvals for
223 distinct offers, all 223 timestamps and the existing exact price
change on offer 2735 from GBP 41.80 to GBP 41.81. Delivery stayed at
zero. The price change recorded one history row. Stock, URLs and
mappings had zero changes. Fresh-source idempotency proposed zero
executable commercial changes and kept the same exact partition.

The 99 source-classified review rows include 28 source HTTP 404
responses, 67 identity holds, three policy holds and one commercial
hold. The protected queue publication made 167 operations and zero
catalogue writes. Independent readback confirmed one seal, 223 fresh
and 92 expired public candidates out of 315, up from zero fresh at
01:30 UTC. The seasonal observation producer remains disabled and this
run did not execute a stock change.

The released #693 projector verified the exact eight availability-only
cases from the prior backtest. The native source reported home delivery
out of stock on all eight. Published cards for offers 2620, 2628, 2630,
2639, 2675, 2690, 2727 and 4731 are `POLICY_REVIEW` and `MANUAL_REVIEW`.
Independent production readback found all eight pending with zero
execution requests. Their catalogue availability and timestamps were
unchanged. The exact readback SHA-256 is
`7da0d682f82b214e4fb7c3a4beebb8bcdac8efd2c81c3c4148481e1aff7cbb84`.
Refresh artifact `16953105805` is hashed
`e80c3282857d20a3b8d1749664767dfe1a43a4d40b2a42ebdc5653f5bf832fdb`.
Queue artifact `16951873518` is hashed
`29fcc44faff753a6f4dfc0ea0c4cb96b64603a5fb0ef1964f60451922d0b695d`.

## 16 December 2026 01:30 UTC commercial snapshot

The [natural Dolphin Fitness run](https://github.com/SupplementScout/supplementscout/actions/runs/49692467436)
confirmed one approved timestamp and passed independent database
postflight and zero-write idempotency. Independent production readback
matched the first-attempt receipt, consumed approval and native
source timestamp. The two legacy expired offers remained outside the
single approved writer scope. The refresh artifact `16951456337`
is hashed `c230beec7e20350bd8cd5c9870df211b398deb6a227447b37843231e21f436cd`.

The independent read at 01:30 UTC counted 3,100 fresh and 1,673 expired
among 4,773 public candidates across the 14 scheduled retailer
profiles (64.95%). All candidates had known delivery and timestamps.
The largest expired cohorts were 10 Reps (865), eBay (315), Whey Okay
(183) and 6 Pack (123). The latest eBay and PPLabs scheduled
verification on the released code is still pending at this checkpoint.
Snapshot SHA-256 is
`40118583f2d9f90600e493d77ab68e43603abb67afc75d18807dd2f044291d47`.

## 16 December 2026 Jon's natural stock recovery

The [scheduled run 49686651977](https://github.com/SupplementScout/supplementscout/actions/runs/49686651977)
was created at 00:47 UTC on `703b038970d90ae7f15c4450c42fe743f6c58768`.
Apply, independent database postflight, fresh-source idempotency and
Review Queue publication passed. The protected execution confirmed 457
of 506 eligible mappings and held 49. Independent production readback
matched all 457 source timestamps, 10 first-attempt receipts and 10
consumed approvals. Offers 1117, 1149 and 1178 returned to stock. There
were 454 daily observations and zero changes to prices, delivery, URLs,
mappings or commercial price history. The cycle had no seasonal event.

One sealed Review Queue publication refreshed 43 cards, created six
and resolved four from source evidence. It made zero catalogue writes.
The 00:57 UTC commercial read verified 347 fresh and 30 expired of 377
public candidates, including the three newly available offers. The 00:20
UTC snapshot had zero fresh of the previous 374 candidates.
Refresh artifact `16948722571` is hashed
`28936b4b5759fa50588bb3f0cb6d3840e5482f848566737775be83bf3e47e68c`.
Queue artifact `16949825159` is hashed
`9b79724d482493e94d56da3176d0f29f8ae9e4818f54ab3ef1653c49b48ad16a`.

Simply Supplements [run 49688868521](https://github.com/SupplementScout/supplementscout/actions/runs/49688868521)
was created at 01:01 UTC and passed apply, independent postflight,
fresh-source idempotency and publication on the same released main.
Production confirmed 114 exact timestamps, six first-attempt receipts,
and six consumed approvals. Six held offers stayed in Review Queue.
The sealed publication refreshed six cards with zero catalogue writes.
The 01:09 UTC read showed 105 fresh and three expired commercial
candidates, compared with zero and 108 at 00:20 UTC. The execution made
zero price, stock, shipping, URL, mapping or price-history changes.

## 16 December 2026 GYM HIGH production reconciliation

The [scheduled source monitor](https://github.com/SupplementScout/supplementscout/actions/runs/49677018326)
read 26 parents and 70 exact source rows with zero writes. It found 37
regular-price quotes and four discounts. All four discounts were on
parent 3449, outside the approved 66-offer scope and without production
bindings. The one approved identity exception remained in review.
The source scope evidence SHA-256 is
`14b42d08cae8e9e7ae23dcbdf51d383d8283a3abc6fa6715f48724aa5ad009e5`.

The [natural commercial run](https://github.com/SupplementScout/supplementscout/actions/runs/49681744315)
was created at 00:16 UTC on `703b038970d90ae7f15c4450c42fe743f6c58768`.
Independent production readback matched 65 consumed approvals and source
timestamps. The database postflight passed for all 65 confirmed offers,
with 49 daily observations and zero price, stock, shipping, URL, mapping
or commercial history changes. The single review card refreshed with zero
catalogue writes and one sealed production publication. The independent
public read found 46 fresh and one expired candidate at 00:23 UTC.

The workflow remains failed at fresh-source idempotency because the
first Store API page returned `SOURCE_HTTP_ERROR`. A separate fresh
read-only source capture at 00:22 UTC matched the existing reviewed
identity fingerprint and all price, stock, canonical URL and variant
fields for the same 65 offers. The one identity hold stayed in review.
Independent reconciliation SHA-256 is
`824912df78f86289ca2e176c13163436f3da8448e8a99abe1d99b37d00b55866`.
No historical operation was replayed. A positive result in the hosted
postcondition still needs a naturally delivered execution with a healthy
source. The retained evidence does not identify the provider HTTP status
or establish a code defect.

The 00:20 UTC 14-profile commercial capture recorded 2,644 fresh and
2,126 expired out of 4,770 while GYM HIGH was completing execution.
It captured 43 current GYM HIGH offers at that time. The later independent
read above verified the final 46. Since the 22:17 snapshot, 223 eBay,
105 Simply Supplements and one Dolphin offer passed the freshness limit.
The 10 Reps feed still accounts for 865 expired candidates. The snapshot
SHA-256 is `b83e0c588dfe9a3b0e32e89a451011bfd21b0ff6df02aeb3beb7a3cbee6e4b77`.

## 15 December 2026 6 Pack natural execution

[Scheduled run 49669963485](https://github.com/SupplementScout/supplementscout/actions/runs/49669963485)
was created at 23:04 UTC on released main
`703b038970d90ae7f15c4450c42fe743f6c58768`. It passed on attempt 1
with 334 timestamp-only confirmations and 170 held of 504 approved
offers. Independent production readback matched all 334 new consumed
receipts and their source timestamps. The receipt IDs are distinct from
the earlier manual run. Postflight reported zero price, stock, shipping,
URL, mapping and history changes. Fresh-source idempotency made zero
writes. Review Queue refreshed 170 cards with one sealed publication and
zero catalogue writes. Both owner withdrawals stayed out of scope.
The 23:19 UTC independent read showed 268 fresh and 123 expired public
commercial candidates. The natural run extended the same timestamps
as the manual run. All 123 expired available candidates remain reviewed.

The 170 holds remain 114 identity cases, 13 missing variants and 43
aggregate stock cases. A bounded separate WooCommerce Store API read
matched the exact IDs, permalinks and GBP prices for five of the retained
unavailable variants in two concentrated product families. It made zero
writes. Evidence SHA-256 is
`3dbdc63749bab8750d0b45a7c0d31e5fed8e080d8cc54ebb416748d1402c0b29`.
The dated natural refresh artifact `16940164243` is hashed
`8915e1e527a5aa42c363c7babe02aec8fc858b7fe9fcc60145f266d38f0646c6`.
The queue artifact `16942556486` is hashed
`b747502420dc99eb07bce95ba1b611bd949919e27ab0725cda40a69ac4fdcb85`.

The natural 6 Pack execution and publisher are verified on the released
code. An on-time delivery series and a qualifying seasonal event remain
pending. The 6 Pack producer is still disabled. Finish the pending Whey
Okay receipt before selecting a 6 Pack migration against the shared
recorder.

The existing 6 Pack forward and rollback were exercised in isolated
PostgreSQL against a fixture using the expected post-Whey recorder and
producer. The proposal preserves the committed Gladiator and PPLabs
producer settings and the expected Whey producer. It requires a future
production receipt at 288, exact preflight and the separate protected
migration approval before selection. The conditional 288 to 289 package
SHA-256 is `65600f7d20adf2bb170ad63f495754827be7a3caa1717ef8df019daf26b7f045`.
It binds `20261214214000_enable_six_pack_scheduled_price_observations.sql`
to forward `9be5e29aeecdb554e632509d6e320a753aca905dae6dc7cfbb99e77cd562bf04`,
rollback `7f788a28bc3297d4fbeaa9c20eb1ce5c624c7b6c3a7cb035c8ced646d8c761fb`
and applicator confirmation `543c8ad31b77ed64`. The projected ledger
fingerprint is `b6fecd0cf9ceb435e85b28a92b830b947fdf9ebbf73637dc79fa8e36fef0e332`.
The isolated log SHA-256 is
`0eaaa408310f3756f818eecd7a9029dfaf35d9f13a6b18d76f750e3779b1a382`.
The proposal is outside production inventory.

## 15 December 2026 Whey Okay seasonal registration release

The overnight code delegation covered the exact reviewed release of
[PR #698](https://github.com/SupplementScout/supplementscout/pull/698).
HEAD `32608fe4f7559c8fd228582b1bb1cceb80e62773` was squash merged as
`703b038970d90ae7f15c4450c42fe743f6c58768` with matching tree
`d8ca143bb921045cccef529d7c40312e033403f4`. The parent was the verified
Watchdog release. The 141 focused tests, Quick and Full (4,849 tests)
passed. The isolated PostgreSQL forward and rollback suite preserved
the prior producers and both Gladiator formulation holds. Project
Guardian, both remote Baseline checks, PR Full, GitGuardian and Vercel
Preview passed. The remote integration job was skipped as configured.
[Main Full](https://github.com/SupplementScout/supplementscout/actions/runs/49659857011),
[Main Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49659856995)
and [Main Baseline](https://github.com/SupplementScout/supplementscout/actions/runs/49659856909)
passed. [Vercel Production](https://vercel.com/supplement-scout/supplementscout/12DmDMpgbZGYR1qDvgmiFigemYka)
is READY on both public aliases. The site, robots and sitemap returned
HTTP 200.

The protected production readback returned CURRENT at ledger 287, with
the previous fingerprint and zero writes. It selected only
`20261215021500_enable_whey_okay_seasonal_price_evidence.sql`, with zero
control blockers. The producer remains disabled. Registration is a
code release. The protected rehearsal and application retain their
separate exact authority and must renew resource and conflict evidence.
No production rehearsal or application took place.

Production project `aftboxmrdgyhizicfsfu` and transition 287 to 288 are
bound to forward SHA-256
`110c5f6b7173ce0c8eed52eaebc081ae3534b8d9af541459a9dce8ea8ca490aa`,
rollback SHA-256
`f2dbfbfe6c868205999f0c5782a45bf306a19875bf5b9f233d2f5696ee397f8d`
and applicator confirmation `b4955254460632b8`. The current ledger
fingerprint is
`708dfd6939dcdd4ad262c00cd979f32c122458500cf53657dc4455bda395f477`.
The expected fingerprint is
`4a8a82a49c8f9bb08240803a3bf1556d420abb9ea32fba6ca4e25c81afcf2076`.
The exact read-only package digest is
`17027ae36c79bef66399e22a7c74ae0f80af4bec082b2529bd3a219ec53ec6af`.
The released protected preflight digest is
`2ad72a8128ab80fd8a85d2d8b0148850b38fecd10bc30a4ea20f9d3b8fed5648`.
The next migration action requires the exact protected rehearsal and
application authority. Verify the resulting receipt and independently
read back ledger 288 before the repository closeout. Keep the 6 Pack
proposal outside the selected inventory during this sequence.

The natural [shared run 49660171715](https://github.com/SupplementScout/supplementscout/actions/runs/49660171715)
was created at 22:11 UTC on the released main. The overall workflow
reported failure because 10 Reps returned HTTP 403 before any write.
Fit House apply, independent postflight and zero-write idempotency all
passed. Independent production readback matched 262 timestamps, 14
first-attempt receipts and all 14 consumed approvals. The run recorded
238 daily observations with zero price, stock, shipping, URL or mapping
changes. The separate queue job refreshed 22 cards with zero catalogue
writes, and independent readback confirmed a single publication seal.
The completed control-only recovery remained closed.

The 22:17 UTC commercial snapshot counted 2,930 fresh and 1,840 expired
out of 4,770 (61.43%). Delivery and timestamps were verified throughout.
Compared with 21:21 UTC, Fit House regained 153 public candidates and
346 Jon's candidates crossed the 24-hour freshness limit with no newer
verification. Fit House now has 153 fresh and 15 expired. Jon's now has
zero fresh and 374 expired. The 21:21 UTC table below still supplies
the other twelve retailer counts. Evidence SHA-256 is
`30fed9a50dfb05b00a747a46ef341fb8cd8a83f859dd7762546ecf46419233d1`.
No new PPLabs execution was present in this shared run.

## 15 December 2026 overnight production checkpoint

The active Goal is autonomous commercial refresh for all 14 eligible
integrations and reusable onboarding through the existing protected
contracts. The 14-day production observation follows implementation and
production qualification.

[PR #697](https://github.com/SupplementScout/supplementscout/pull/697)
released HEAD `4ac92a6483358196f1bcc40d7905b3641b7f1147` on main
`710f1edbce3017724c31c16093ee7215b82d32b2` with matching tree
`482e670b9a67cbcb0242d837b2acd0781fb6b2a8`. Local Quick, 108 focused
tests and Full with 4,845 tests passed. PR and main Full, Baseline
Validation and Project Guardian passed, along with PR GitGuardian and
Vercel Preview. The isolated integration job was skipped as configured
for the code-only change. [Main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49649028169)
and [Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49649028088)
passed on the released SHA. Vercel Production deployment
`dpl_AhCVt1joZcdZDKU4RmyV4y2R8qAH` is READY. Home, robots and sitemap
returned HTTP 200. Production ledger 287 matches the repository at
`708dfd6939dcdd4ad262c00cd979f32c122458500cf53657dc4455bda395f477`
with zero pending migrations. Draft #615 and the enabled PPLabs flag
were confirmed on GitHub.

The released Watchdog returned a complete live snapshot at 21:21 UTC
with zero writes. The 14 scheduled profiles had 3,123 fresh and 1,647
expired commercial candidates out of 4,770 (65.47%). Of the fresh
offers, 1,278 were within the configured nine-hour expiry warning.
Delivery and timestamps were verified for every candidate in this
snapshot. The raw counts include external and guard-held cases. The
unscheduled historical profile was excluded from the aggregate.
The local Windows invocation lacked its expected `unzip` command on
PATH, so it did not independently establish hosted artifact correlation.
The read-only freshness evidence SHA-256 is
`7f2a90e8183d1acc9ace17bf03fd82524cea0a8068cf3f77ade507c7c248c687`.
A targeted rerun with the installed archive utility verified the
released reader on the 504-row 6 Pack and 1,339-row PPLabs GitHub
artifacts. This verified archive binding without executing either import.
Evidence SHA-256 is
`35e7680b837ddde4ea1dd5ccb27425fc492d09ee8eb99df3f4cd4075b576bcdd`.
The same database snapshot reconciled all 1,647 expired candidates
against the latest verified exact execution and review scopes. The
external 10 Reps feed accounted for 865. Of the remainder, 199 offers
had passed their freshness limit since verification (153 Fit House and
46 GYM HIGH), 372 matched an exact review scope and 211 were outside
the current approved writer scopes (170 Whey Okay, 35 Discount
Supplements, two Dolphin and four PPLabs). The review total includes
123 from the manual 6 Pack run and 13 from the manual Whey Okay run.
All these offers remain visible in the raw commercial count.
Reconciliation SHA-256 is
`5821cdad71145108f17704cfcb42d57d506f91c504e8fb051212708ead7c4735`.

| Retailer | Fresh | Expired | Latest verified checkpoint or next production evidence |
| --- | ---: | ---: | --- |
| GYM HIGH | 0 | 47 | Ordinary refresh and producer retained. Await the next scheduled commercial run and a qualifying seasonal event. |
| Whey Okay | 475 | 183 | Natural execution on the released price reader passed later at 21:49 UTC. The requalified seasonal producer remains inactive. |
| Discount Supplements | 81 | 53 | Natural refresh retained. All 109 approved bindings matched a bounded native capture. Seasonal qualification still requires independent exact quotes and durable regular-price evidence. |
| Dolphin Fitness | 1 | 2 | Retained natural refresh. Seasonal producer and exact regular-price evidence are pending. |
| Simply Supplements | 105 | 3 | Natural refresh and one restock verified. Held price cases still need exact regular-price and delivery evidence. |
| KIOR Health | 10 | 0 | Retained natural refresh. Native quotes lack exact package-count evidence for seasonal observations. |
| Fit House | 0 | 168 | Guarded seasonal policy and history producer active. Control-only recovery already completed. Await the next natural refresh and a qualifying seasonal case. |
| Jon's Supplements | 346 | 28 | Guarded seasonal policy and history producer active. Await a qualifying natural seasonal case. |
| 6 Pack Supplements | 268 | 123 | Controlled manual result verified below. Await the natural 03:17 UTC schedule. Seasonal producer remains inactive. |
| eBay UK | 223 | 92 | Earlier natural apply, postflight, idempotency and publication verified. Review and stock improvements await the next natural run. No exact qualifying eBay seasonal quote and durable price pair are available. |
| 10 Reps | 0 | 865 | External permanent feed blocked. Preserve the existing adapter and safeguards until the retailer restores it. |
| Precision Performance Labs | 1,102 | 25 | Confirmed price and stock protections active. Earlier natural refresh and publication passed. Verify new observations and publication on a natural run after ledger 286. |
| Gladiator Nutrition | 325 | 26 | Ledger 287 seasonal producer active with publication blocked and formulation holds intact. Await a natural run using the producer. |
| Holland & Barrett | 187 | 32 | Natural execution and blocked-publication history verified. Exact seasonal evidence and approval expiry still gate seasonal execution. |

The bounded production history read found 95 proven H&B observations
in 48 hours, including 26 delivered-price changes. The retained
[H&B natural run](https://github.com/SupplementScout/supplementscout/actions/runs/49469238641)
recorded 187 freshness updates and 35 ordinary price changes. Postflight,
zero-write idempotency and Review Queue publication passed. The same run
found native GBP 10 to GBP 20 return witnesses for offers 4502 and 4512.
The existing history qualification admitted neither, and independent
production readback found no proven history for either exact offer.
Keep the regular-price proof requirement and publication restriction.
GYM HIGH, Fit House and Jon's retained 49, 237 and 445 daily confirmations
respectively. PPLabs and Gladiator have enabled producers and no proven
rows in that 48-hour read. Their next delivered scheduled executions
are separate verification points.

**6 Pack controlled manual execution.** The owner approved one
ordinary `apply` on `45c97eb147f352d7077aca89277a8fcc4fc1247e`.
[Run 49645397577](https://github.com/SupplementScout/supplementscout/actions/runs/49645397577)
used attempt 1 with no competing execution and passed the source,
registration, execution, independent postflight and fresh-source
idempotency checks. The pre-dispatch resource guard passed at 2.14 IOPS,
32.3 kB/s and zero queued device operations. There were 334 exact consumed
receipts and 334 freshness changes among 504 approved bindings. The exact scope had
268 available and 66 already unavailable offers. Price, stock, URLs,
shipping, mappings and all three history deltas were zero. Idempotency
made zero writes. The 506 physical rows and both withdrawals stayed
intact. Public commercial counts stayed at 268 fresh and 123 expired.
The 334 writes extended verified timestamps on offers that were
already fresh or unavailable. All 123 expired available offers were
held for review.

The 170 total holds were 114 identity cases, 13 missing source bindings
and 43 aggregate stock cases. The 43 comprised 28 newly unavailable
variants, 12 URL-only proposals and three price-only changes on already
unavailable variants. A second native capture independently agreed on
all 28 exact stock transitions. The gross guard held the wave and the
independent price exception required available stock. Review Queue
published 114 new, 56 refreshed and 114 superseded cards in one sealed
publication, with zero catalogue writes. Independent readback verified
the publication at 21:16 UTC. Refresh artifact `16930332907` is hashed
`ce01fa86faf023d250998f3fa14454cfad13fbaee8256efbd683a9847ce754d0`.
Publication artifact `16931404126` is hashed
`caa78e8a7eca7d3498a82dc7d5c6f78422cf538840cd50e5a95c345dd3f3e117`.
The natural schedule and in-scope commercial exceptions remain open.

An offline comparison through the existing proportional classifier
also held the 28 transitions on the 377 independently scored rows.
308 were previously available, the gross threshold was four and
four families lost at least half of their available variants. The
full scope failed completeness at 377 of 504 against the 90% floor.
The unchanged 334-row control passed. Evidence SHA-256
`2876cfda823b78fe5625d2cdceed068e9ca1f3977f135af3d2b92a49b942c7e7`.

**Whey Okay natural execution.**
[Run 49654845883](https://github.com/SupplementScout/supplementscout/actions/runs/49654845883)
was created at 21:43 UTC on the released main and finished successfully.
The native EKM source had 526 products and 1,712 rows. All 12 batches of
the 589 approved bindings passed. Independent production readback found
a completed parent, 12 consumed approvals, 12 successful first-attempt
receipts and 575 exact freshness timestamp confirmations. There were
zero commercial, URL, mapping or history changes. Fresh source
idempotency covered the same 575 offers and made zero writes.
Ten missing variants and four aggregate stock holds stayed out of the
execution. A single production publication seal confirmed 14 refreshed
Review Queue cards and zero catalogue writes. At 21:50 UTC there were
475 fresh and 183 expired commercial candidates. The latter still
include 13 held offers and 170 outside the approved writer scope.
Refresh artifact `16934766785` is hashed
`0d19ecfb3db174dd2cf3433664ac6541b9b86dbd5d37c92cc29dc7ef13e53718`.
Queue artifact `16934777011` is hashed
`1015904235d0154b4d358f96e7e8e94dbd920039cb58ed265351e7ef3ed33f67`.
The natural reader gate is met. The run contained no qualifying
seasonal price change and the observation producer was still disabled.

**Gladiator staging and shared operations.** A fresh native capture at
21:02 UTC reached the existing validator and passed for 12 exact
timestamp confirmations out of 46 staging bindings. The other 34
offers remain outside the trial and independent readback found zero
active plans or approvals. The read-only package SHA-256 is
`51fac1292586f474501068576dc9e12dd72fa02612779374440b36888518099c`.
Its validation expired at 21:16 UTC. The write contract requires an
exact staging authority artifact and fresh capture. No staging write
was attempted. Shared scheduling, monitoring and isolation still need
the real staging closeout. The 50- and 100-retailer tests are retained.

The latest Worker schedule exposed by GitHub at 21:24 UTC was created
at 16:59 UTC. The existing fallback previously ran with an empty queue,
the capacity guard deferred another run, and the latest eBay request
expired for source drift with zero catalogue writes. No approved request
was active at 21:05 UTC. GitHub had yet to show the 21:17 PPLabs run.
The first jobs of the six inspected natural runs started three to five
seconds after GitHub created their workflow runs. There was no queued
matching run to diagnose as a concurrency delay. Observe subsequent
natural deliveries and keep the existing schedules.

The next executable work is preparing the qualified Whey Okay
registration and checking natural PPLabs, 6 Pack, eBay and Worker runs.
Extend existing seasonal or stock policy only for exact source evidence
that passes current controls. The dormant
6 Pack and Whey Okay producer proposals were requalified against ledger
287 and remain outside production inventory. The protected rehearsal
and any application still require exact authority. Requalify the shared
recorder lineage for the second proposal after the first receipt.

| Inactive producer proposal | Qualified forward SHA-256 | Qualified rollback SHA-256 | Isolated proof SHA-256 |
| --- | --- | --- | --- |
| Whey Okay | `110c5f6b7173ce0c8eed52eaebc081ae3534b8d9af541459a9dce8ea8ca490aa` | `f2dbfbfe6c868205999f0c5782a45bf306a19875bf5b9f233d2f5696ee397f8d` | `d7c65c4c251555248f67f5e40d25ad40b732e8933b83e4120a3acfcc9c6103e9b` |
| 6 Pack | `e26cee6d75d188b0c3d1003df3dfab6c427ba746fb2e362261f02ed02b4f503a` | `7f788a28bc3297d4fbeaa9c20eb1ce5c624c7b6c3a7cb035c8ced646d8c761fb` | `24eb22d3659bdffcf84926bd0126157f315fb9a8bd2a7f313617bffcefb95262` |

The 14-day observation has not started.

## 15 December 2026 scheduled commercial freshness checkpoint

The production verifier reports ledger 287 and zero pending migrations
at main `45c97eb147f352d7077aca89277a8fcc4fc1247e`. At 18:52 UTC,
the existing public-offer query counted 3,169 fresh and 1,601 expired
among 4,770 commercial candidates across the 14 scheduled profiles.
All had known delivery and a verified timestamp. Fit House's 153
previously fresh candidates passed the 24-hour limit by this read.
Ten Reps accounted for 865 expired candidates and is waiting for the
permanent feed.

The Watchdog observation now includes an aggregate for profiles with
an active workflow configured. Historical unscheduled profiles keep
their detailed records. Pending, expired and unknown commercial
evidence remains visible for all scheduled profiles. An incomplete or
mixed-time snapshot withholds aggregate counts and the fresh ratio.
The ratio measures public commercial candidates, including outstanding
exceptions. Exact eligibility and the 14-day observation entry still
require their independent evidence. No scheduling or execution
authority changes in this update.

Gladiator staging had all 46 bindings and no active parent or approval
at 18:49 UTC. The native Shopify endpoint returned HTTP 429 with
Retry-After 60. Another attempt after that interval received 429 again.
A fresh successful capture is required before seeking authority for the
12-offer staging trial.

Three bounded eBay Browse searches matched two exact approved variant IDs
and additional approved listing parents. None returned a usable native
promotion for the matched candidates. Discovery evidence SHA-256
`cb50865bada5863bf9dc30e88b2944ebbb6bb9404cf5f1c1a08ac2538c9cf581`.
Keep the seasonal producer inactive pending an exact verified quote and
durable regular-price evidence.

## 15 December 2026 Gladiator seasonal production closeout

The owner approved [PR #695](https://github.com/SupplementScout/supplementscout/pull/695)
at HEAD `44c780195a5a8faa64f1d3aa785b335257cd74bb` and separately
approved one rollback-only rehearsal and one application of the exact
Gladiator seasonal migration. The registration was squash merged as
`831f27380d8e06acd97c77bfe09f11f370d2f523` with matching tree
`4324adcf4284c0474d51b14098330f414d775101`.
[Main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49611481015),
[Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49611481197)
and [Baseline Validation](https://github.com/SupplementScout/supplementscout/actions/runs/49611480886)
passed. [Vercel Production](https://vercel.com/supplement-scout/supplementscout/A4AA2TJT59qDzKwNSBmMxpef1Q9r)
is READY on the public aliases. Home, robots and sitemap returned HTTP 200.

The fresh protected preflight verified production ledger 286 and zero
conflicting controls. The paired Supabase measurement passed at 5.19 IOPS,
336 kB/s and zero queued device operations. The protected rehearsal
rolled back successfully. Independent readback verified ledger 286 and
unchanged catalogue and producer data before the single application.
The independent postflight at 18:16 UTC confirmed ledger 287 and the
same 603 offer and mapping rows, including formulation holds 4111 and
4217. The new producer permits exact Gladiator evidence with publication
blocked. Other producers, the shared validator, approver, executor and
all five checked function ACLs matched the approved states. Catalogue
and price-history counts matched the preflight.

The [protected applicator receipt](evidence/GLADIATOR-SEASONAL-PRICE-PRODUCTION-287-CLOSEOUT-2026-12-15.json)
has SHA-256 `ed06146de6bb4515cdefeb7693e91822d19d03b50c70477d060d53130e632c84`
and closes the repository inventory at 287 with an empty pending list.
The production ledger fingerprint is
`708dfd6939dcdd4ad262c00cd979f32c122458500cf53657dc4455bda395f477`.
This ledger closeout is a code-only release. Keep the applied migration
out of any future application package.

The next natural Gladiator refresh and its qualifying seasonal price
cycle remain to be observed. The inactive Whey Okay proposal requires
renewed forward and rollback lineage against the Gladiator recorder
receipt. Its first natural execution on the released reader is still
pending. The staging onboarding trial retains its separate approval.

## 15 December 2026 verified Whey Okay ordinary recovery

GitHub still shows the 14 December natural Whey Okay run as its latest
scheduled execution. At 17:38 UTC the released planner captured a healthy
EKM feed with 526 products and 1,712 rows. The protected PostgreSQL
validator passed all 12 batches for the production manifest of 589 offers.
Exactly 575 qualified for timestamp confirmations. Ten missing variants
and four aggregate stock cases stayed held. The validation ran in
read-only transactions and saved zero database writes.

The independent public commercial read counted 475 expired candidates
in the qualified set, 13 in the held set and 170 outside the approved
manifest. All 658 were expired. The paired capacity sample passed at
1.88 IOPS with zero queued device operations. The shared production
workflow inventory was clear at the readiness check.

Readiness evidence SHA-256
`2ccd9f2a1ba818d0e34076282b58048252944db787b308dbf8dcf85bf58c2e5d`
binds main `1c2f90c97d4c3c8ed8d27bf618662e1c67813e27` and manifest
`0b98d44e0c1811ed753202366f49b769f057cf31dd772e95fcf8695a41f293ea`.
The owner approved one ordinary `workflow_dispatch` apply. The exact
main, current production controls and workflow inventory were confirmed
again before [run 49605988650](https://github.com/SupplementScout/supplementscout/actions/runs/49605988650).
Its fresh preflight, apply, postflight, idempotency and publication passed
on attempt 1. Independent production readback matched 575 timestamp-only
confirmations and a completed parent with 12 applied children, 12
consumed approvals and 12 successful first-attempt receipts. The 14 held
rows remained outside execution. The publisher refreshed 14 Review Queue
cards with 29 control writes and zero catalogue writes.
[Refresh evidence](https://github.com/SupplementScout/supplementscout/actions/runs/49605988650/artifacts/16912730588).
[Queue evidence](https://github.com/SupplementScout/supplementscout/actions/runs/49605988650/artifacts/16912840657).
Closeout SHA-256
`c4d597e56e4dc242e1ee42c32a8a5b222a5126146b0b7c3154191ae139428320`.

At 17:48 UTC Whey Okay had 475 fresh and 183 expired commercial candidates.
The expired group consists of 170 offers outside the approved manifest
and 13 public candidates held by the current safeguards. Six Pack
remained at 268 fresh and 123 expired. Platform freshness was 3,322 of
4,770 candidates across the 14 in-scope integrations. Verify Whey Okay's
next natural run separately from this completed manual recovery.

## 15 December 2026 Six Pack review evidence and scheduled queue verification

The retained [Six Pack publication](https://github.com/SupplementScout/supplementscout/actions/runs/49590594270/artifacts/16906403361)
superseded 117 pending cards. Independent readback found 114 identity holds
with unchanged facts, prices, availability, URLs and review reasons. Their
WooCommerce HTML digest changed, with a byte-count change also present in 61
cases. Three replacements reflected changed policy-review terms.

The profile's card projection now leaves the two volatile HTML fields in
the sealed and validated source report. Pending identity cards still carry
their source links, technical status and identity facts. The existing
pending-evidence refresh handles a later capture of the same problem. A
genuinely changed identity fact still replaces its pending card. Existing
cards containing the old fields can be superseded once during the transition.
The focused regression reproduced the unnecessary replacement and now
passes alongside the publisher and RPC suites. Qualification SHA-256
`7cdcf6fa79016eeb96dbcc20de432cdb6b2a1bc4f40438be90e7453f16d42f57`.

[PR #694](https://github.com/SupplementScout/supplementscout/pull/694)
released HEAD `8bb08135e40ae2a9437ae8b71c3e68da8223686a` as main
`1c2f90c97d4c3c8ed8d27bf618662e1c67813e27`, with matching tree
`2fb7a7369223283ea15a5011c804e36a86d66cc9`. The 178 focused tests,
1,680 Quick tests, 4,843 Full tests and isolated production build passed.
[Main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49602783059)
and [Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49602783036)
passed. [Vercel Production](https://vercel.com/supplement-scout/supplementscout/8vWA6FBFXNV7psvKRCwqmTbS8s1k)
is READY and the public home page, robots and sitemap returned HTTP 200.
The repository and production match at all 286 ledger entries, with zero
pending migrations. Verify the new card behavior on the next natural
publication and observe stable pending evidence on a subsequent capture.

The earlier Six Pack aggregate hold comprises 28 newly unavailable offers,
12 URL-only changes and three price-only changes on unavailable offers.
The existing reviewed batch rejects URL changes. Preserve the current
aggregate threshold, identity holds and separate natural-run requirement.

[Scheduled Queue worker run 49596408545](https://github.com/SupplementScout/supplementscout/actions/runs/49596408545)
passed the existing paired resource check at 3.41 IOPS and zero queued
device operations. It reevaluated one eBay request, detected
`SOURCE_FINGERPRINT_DRIFT`, and made zero catalogue writes. Independent
production readback verified `EXPIRED / FAILED_REVALIDATION`.
The scheduled run verifies capacity and safe rejection of changed source
evidence. A successful autonomous apply on still-valid approved evidence
remains a separate observation.

The 17:30 UTC public commercial read recorded 2,847 fresh and 1,923
expired candidates. Six Pack retained 268 fresh and 123 expired offers.
Whey Okay's 475 previously fresh offers crossed the 24-hour boundary.
Its latest natural run was still the 14 December 17:28 UTC success.
All 658 current public candidates for Whey Okay were expired. Track the
next natural delivery and its released source, postflight and queue
contracts separately from the 6 Pack manual recovery. Evidence SHA-256
`7eb6deea422a817b6723eecf05b0b9ba97fc99079637c2d0c8ac241f804c667c`.

## 15 December 2026 controlled 6 Pack recovery and Gladiator seasonal release

The existing Goal remains active. The objective is autonomous commercial
refresh and reusable onboarding. The separate 14-day production observation
follows implementation and qualification.

The owner approved exactly one ordinary `workflow_dispatch` apply for
6 Pack on main `310e87eb524df4896774db4942e28ba6ae971a89`.
[Run 49590594270](https://github.com/SupplementScout/supplementscout/actions/runs/49590594270)
completed on attempt 1. The final pre-dispatch read found no active or
pending 6 Pack operation, atomic approval or Review Queue execution.
The existing paired capacity sample passed at 2.79 IOPS and 31.45 KB/s,
with zero queued device operations.

WooCommerce attempted 277 product pages, parsed 272 and isolated five.
The current 504-binding manifest and exact Review Queue source binding
passed. The executor consumed 334 distinct receipts for 329 unchanged
confirmations and five restocks. The two historical withdrawals stayed
outside the operation. Independent postflight verified zero price,
shipping, URL, mapping and price-history changes. Fresh-source
idempotency found zero repeat commercial actions and zero writes.
The publisher applied 352 Review Queue operations with 705 control
writes and zero catalogue writes.
[Refresh evidence](https://github.com/SupplementScout/supplementscout/actions/runs/49590594270/artifacts/16906802603).
[Queue evidence](https://github.com/SupplementScout/supplementscout/actions/runs/49590594270/artifacts/16906403361).
Closeout evidence SHA-256
`adc23509d388f170372a3f7781d45a188e1ab0b271a8b280d8b026f604b9cc5b`.

The independent public commercial count rose from 0 fresh and 386 expired
to 268 fresh and 123 expired, with 391 current candidates. The 170 total
holds split into 114 identity conflicts, 43 aggregate stock holds and 13
missing variants. Of the 123 expired public candidates, 82 are held for
identity, 40 for aggregate stock and one for a missing variant.
The next natural 6 Pack run on the existing 03:17 UTC schedule remains
pending. Keep its verification separate from this completed manual run.

[PR #686](https://github.com/SupplementScout/supplementscout/pull/686)
released exact HEAD `19c3041391bf49b24e9715de7542cbcb61f92a5a` as
`a83bc1817bc65003dde36958aa167cac3e04108a`. The released tree matches
`a567e2172657e9404bf48f67884c6a7738cc03be`. The 138 focused tests,
Quick, all 4,843 local Full test cases, isolated PostgreSQL and required
remote PR checks passed. The local PowerShell log wrapper stopped on a
Next.js warning. The same isolated production build completed when run
as its own step. The retained recovery artifact kept its original SHA.
[Main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49598080167),
[Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49598080538)
and [Baseline Validation](https://github.com/SupplementScout/supplementscout/actions/runs/49598080288)
passed. [Vercel Production](https://vercel.com/supplement-scout/supplementscout/3uctXZFCXUKFn3BgQH6u9GxTpGYR)
is READY on the public aliases. Home, robots and sitemap returned HTTP 200.
Production and the repository agree on all 286 ledger entries with zero
pending. Gladiator seasonal activation remains gated by its unregistered
migration and the separate approval procedure.

At 16:56 UTC the public commercial read counted 3,322 fresh and 1,448
expired candidates across the 14 in-scope profiles. It includes 865
expired candidates for externally blocked 10 Reps. Keep the PPLabs
schedule, enabled flag and Draft #615. The next protected onboarding
action is a freshly qualified Gladiator staging sample after its separate
exact approval. The earlier staging validation window has ended.

## 15 December 2026 verified production and staging checkpoint at 16:21 UTC

The existing Goal remains active. The objective is autonomous commercial
refresh across the eligible integrations and reusable retailer onboarding
through the existing safeguards. Start the separate 14-day production
observation after implementation and qualification.

[PR #693](https://github.com/SupplementScout/supplementscout/pull/693) was
released under the owner's standing approval for in-scope code after all
required checks passed for HEAD `0f6b35a539352b0794a61a6f1c1c59b79efaafba`.
The squash commit `310e87eb524df4896774db4942e28ba6ae971a89` matches the
reviewed tree `b927773c812e0e44c51d1d19571fd7ea82e39171`.
[Main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49584087977)
and [Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49584087768)
passed. Full included Baseline Migration Validation.
[Vercel Production](https://vercel.com/supplement-scout/supplementscout/AsNRnds5zwhWnTXgW4mZqenFX1vX)
is READY on the public aliases. Home, robots and sitemap each returned
HTTP 200. All 286 production migration version and name pairs match the
repository with zero pending. PPLabs refresh remains enabled and PR #615
is still open as Draft.

The release supports an exact Gladiator staging subset, routes verified
eBay availability mismatches to non-executable policy review, and adds
the dormant 6 Pack seasonal planner and executor. No staging subset is
activated. The 6 Pack observation producer and the seasonal execution
gate await the separately approved migration and natural verification.

The released runner independently qualified the same Gladiator staging
sample again at 16:08 UTC. Staging retailer 12 matched 46 frozen bindings.
The same 12 confirmations passed the shared exact-scope check and the
read-only SQL validator. Four were already unavailable. The proposed
delta is 12 freshness timestamps and zero commercial or catalogue
changes. The other 12 unchanged offers and the 22 commercial holds
remain outside the trial. At 16:07 UTC the staging conflict count was
zero. Renew that check before writing. The sample ID SHA-256 remains
`b7e06361e5cbe3d0fce3e44d76504ea56126e0ca4302ff43a1967c55fbf369d4`.
The read-only proposal SHA-256 is
`368846d795d22177dce8d82e8c4730a6cbda87d7c887aa0986f2d210ea8eef9c`.
Its SQL validation expires at 16:22 UTC. The existing exact staging
operation approval and fresh preflight are required before activation
and execution. The proof records zero business and control writes.

The Whey Okay seasonal migration registration candidate remains local at
`0ad9cf58ab63339ff4c04b922f5c15aa01ae657c`. Its focused checks, Quick,
Full and isolated PostgreSQL forward and rollback tests passed against
the current PPLabs producer fixture. The isolated log SHA-256 is
`415326f9764225e530b2b9cb183cfb0e7f12c0a8eeae6e6c82111f100920a054`.
The first natural Whey Okay execution on the released reader remains
pending. Keep SQL registration and application gated.

[Draft PR #686](https://github.com/SupplementScout/supplementscout/pull/686)
prepares the existing Gladiator seasonal path. The 16:17 UTC readback
confirmed 603 approved offers and mappings, the exact production binding
digest, no Gladiator producer and no active parent, Review Queue execution
or atomic approval in scope. The registrar, recorder, shared validator,
approver and executor matched the proposal's protected body and permission
seals. The SQL remains in proposals. It would move ledger 286 to 287
at fingerprint
`708dfd6939dcdd4ad262c00cd979f32c122458500cf53657dc4455bda395f477`
if selected from this unchanged production baseline. The runtime keeps
seasonal execution disabled until that migration appears in the production
ledger. Its scope still excludes the two formulation holds and preserves
blocked publication. The Whey Okay and Gladiator proposals share the
recorder. Requalify the second proposal's forward and rollback lineage
against the first actual receipt before registration.
An isolated PostgreSQL rehearsal with the current PPLabs producer fixture
passed the unchanged forward and rollback, exact 50% discount and 100%
return registration, expiry, missing history, active controls, ACLs,
replay, receipt continuity and both formulation exclusions. It preserved
the other producers and historical observations. Log SHA-256
`8d7bdebe5e9fdc6874b2c329e2bf60486e65a77a4e5c4b4ecca1e483fce1d290`.

The registration candidate selects only the unchanged Gladiator proposal
for production and excludes it from staging. The protected read-only
preflight at 17:59 UTC returned ledger 286, fingerprint
`ca92a7dd084888a3432967af7bff424be51e966b77a7b8a65366d1e42b76bcc4`,
zero conflicting controls and zero writes. Evidence SHA-256
`9ea3374fc967237639264b0a594a98df710fbe7fa7f576a23e93d6c3738c4501`.
Independent production readback matched the 603 bindings, both held
offer IDs, the recorder and registrar lineage, and the current validator,
approver and executor permissions. The Gladiator producer remained absent
and the blocked-publication PPLabs producer stayed enabled.

The applicator confirmation is `f9fb437312d3d096`. The projected ledger
transition is 286 to 287, at fingerprint
`708dfd6939dcdd4ad262c00cd979f32c122458500cf53657dc4455bda395f477`.
Verify the reviewed registration release and rerun the protected preflight, capacity sample
and workflow-conflict checks before any protected rehearsal. Applying
the SQL and closing out its receipt require the existing separate checks
and authorisation. Keep Whey Okay and 6 Pack proposals outside the
pending inventory. When a recorder migration commits, requalify the
other recorder proposal against its actual receipt.

GitHub shows the latest natural PPLabs run
[`49480779876`](https://github.com/SupplementScout/supplementscout/actions/runs/49480779876)
passed apply, independent postflight, fresh-source idempotency and Review
Queue publication on the earlier commit. Preserve its retained evidence.
The latest 6 Pack, Whey Okay and eBay scheduled runs still predate the
corresponding reader or classification changes under qualification.
[Watchdog run 49513437655](https://github.com/SupplementScout/supplementscout/actions/runs/49513437655)
recorded a 641-minute gap since the last scheduled Review Queue Worker.
GitHub created the existing fallback at 10:02 UTC. Its approved queue was
empty. The separate 13:41 UTC worker reached the automatic capacity guard
and deferred without writes. Preserve the distinction between scheduler
delivery, an empty fallback and a resource deferral.

At 16:21 UTC the existing watchdog commercial calculation found 3,054
fresh and 1,711 expired candidates across the 14 in-scope integrations.
Delivery-unknown and unverified counts were both zero. The expired counts
include 865 for externally blocked 10 Reps, 386 for 6 Pack and 183 for
Whey Okay. These totals use the public candidate definition. They do not
establish verified executability of every expired offer. Evidence SHA-256
`d2b8709347026ec6d1411222992cdd88149b26713600c4d767b9bb5c3985a57c`.

Next verify the separately authorised staging trial through independent
postflight, idempotency and monitoring. Verify the first available
natural 6 Pack, Whey Okay and eBay executions on the released code.
Keep 10 Reps externally blocked until the permanent feed is supplied.

## 15 December 2026 protected Gladiator onboarding checkpoint

The existing Goal is active. The objective remains autonomous commercial
refresh for the 14 eligible integrations and reusable onboarding through the
same catalogue, scheduling, monitoring and approval contracts. The
14-day production observation follows implementation and qualification.

[PR #688](https://github.com/SupplementScout/supplementscout/pull/688) was
approved at exact HEAD `5b1ae613cd2ec4218b8cb2dd16ab7e571629bb69`
and squash merged as `f38099d22c8ef2c73d59576deab32a2fbf455525`.
The approved and released trees match
`70ca8d21daf4c7135fbe54bc3b238836df044b33`.
[Main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49553161236),
[Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49553161001)
and [Baseline Validation](https://github.com/SupplementScout/supplementscout/actions/runs/49553161055)
passed. [Vercel Production](https://vercel.com/supplement-scout/supplementscout/EYHmo6ap5s9CeLRaddQbyXgCTr12)
is READY on the public aliases. Home, robots and sitemap returned HTTP 200.
The read-only Supabase comparison matched every version and name.
Production has 286 entries and zero pending migrations. Staging has 121
entries and the same three existing pending migrations.

The released runner's protected Gladiator staging dry run at 13:44 UTC
matched all 46 frozen bindings for staging retailer 12. The Shopify source
returned a complete GBP capture of 169 products and 895 variants with
semantic SHA-256
`57844d17d5d3674d2dfb86a441e7c502d65aaf6ca6f9bec42147760f5c329819`.
The aggregate guards isolated 22 changed rows. Of those, 19 were held for
price and three for availability. The remaining 24 were timestamp-only
confirmation candidates. The read-only SQL validator rejected the first
12-row batch at the 35% total unavailable limit because five rows were
already unavailable. No row became unavailable in that batch. No batch was
validated and the run attempted zero control or catalogue writes.
Diagnostic SHA-256
`9b2998a0c61f586434b72fcec58b4a70b6654354d5d47762576c2cebf484de55`.

At 14:04 UTC the released read-only runner obtained a new complete capture
with the same source digest and matched all 46 frozen bindings. The
existing validator evaluated each original batch independently. The first
again failed at 5 of 12 already unavailable. The second passed at 4 of 12
and contains only timestamp confirmations. The initially executable
population contains 9 already unavailable offers out of 24. Since 37.5%
exceeds the 35% ceiling, repartitioning cannot make all 24 qualify.
Nineteen price changes and three newly unavailable rows remain held.
The second batch is a candidate for an exact staging sample of 12 with
34 offers outside the operation. Its sorted offer IDs hash to
`b7e06361e5cbe3d0fce3e44d76504ea56126e0ca4302ff43a1967c55fbf369d4`.
Read-only evidence SHA-256
`fa87327c8528f0aa0fd3947852d73ee33eac2df19219d7df7ca0837ff49e8812`.
Both validator calls completed with zero writes. This diagnosis is
insufficient for write authority. The current profile has no approved
stage sample segment. The existing exact-confirmation controller is
production-only. The registrar supports a child subset inside the full
46-binding manifest and still requires that manifest's original SHA. An
exact staging sample must use an approved selector through the shared
runner, with fresh source and SQL validation for the same scope. Do not
alter the pinned manifest or run a standalone registration or executor.

The staging approval routing correction remains independently reviewable.
The current runner calls a production-only parent approval RPC after
registration. The existing staging batch approver already approves the
same parent and exact child in a single transaction. The correction uses
that available staging transaction, with the production sequence unchanged.
The 129 focused tests, local Quick and Full, and isolated PostgreSQL staging
approval, execution, replay and recovery passed for the code. The Full
run passed 4,837 tests. The isolated PostgreSQL log SHA-256 is
`6866669ea64ee2223f027caab009b5581364ce5f038235559b855b38a3ee0d97`.
The earlier readback of all 46 bindings, 36 available and zero active
parents is preserved at evidence SHA-256
`0c66f08c07a8f3357f373793c8335b87ad272c58ad0b181ff470f05d5231c9e3`.
The correction leaves the live stock result unresolved. The registrar pins
the exact 46-row staging manifest SHA. Require a fresh successful preflight
on the released runner and a separate exact staging write approval before
creating a plan. Keep the complete manifest and guards. The protected
staging write, independent readback, idempotency and monitor evidence
remain pending.

[PR #692](https://github.com/SupplementScout/supplementscout/pull/692) was
approved at `931edd256fafcd8c65a86093db4a7ff41d08d40a` and released as
`c0278fd89325199892ab1c76d257cba6aa62a06a`. The released tree matches
`496d5c94c9bdb89a2b58a47aafad44448e2bc8c7`.
[Main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49579922407)
and [Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49579922533)
passed. [Vercel Production](https://vercel.com/supplement-scout/supplementscout/DPxBWDtzgRrsw2KpYeKjD12DDUTF)
is READY and the public home, robots and sitemap returned HTTP 200.
Production matches ledger 286 with zero pending migrations. The owner
authorised subsequent in-scope code releases through the established
gates. SQL activation and staging writes retain their exact approvals.

The local follow-on extends the existing exact confirmation scope to accept
an explicitly bound staging sample. It accounts for three disjoint groups
within the full approved manifest: selected timestamp confirmations,
other unchanged confirmations left outside the sample, and rows held for
review. The shared runner requires the exact staging selector before
reading state for apply. It then checks current source and state, the
approved row partition, commercial invariants and unexpired SQL validation
before registration. The full staging manifest, native source reader, SQL
guards and registrar remain the authorities. The existing stage approver
and executor perform any separately authorised write. The follow-on has
no active profile selection, SQL, migration or workflow change.

Local qualification passed 120 focused tests, Quick with 1,679 passing
tests, Full with 4,838 passing tests, and both isolated PostgreSQL tests.
The three archive-dependent 10 Reps tests skipped by their existing
conditions. Full included baseline validation and the production build.
The original recovery evidence retained its SHA-256. Full log SHA-256
`9b6509274a66317dd93247fb4ea0e626fb23f5b9bb4f919df986562ff9124762`.
Isolated PostgreSQL log SHA-256
`39c8bd3145f7994480d6b0c801a3260924d01ceeec29dbc06ede246df68f2ebd`.
After the shared scope follow-on is released, prepare the fresh sealed
sample and record its exact activation and operation approvals before
any staging write.

At 14:43 UTC the local follow-on
`b863d8a2f2cedc50ab87455e037d25d28cc041ae` passed the shared exact-scope
check against fresh Shopify evidence and the existing staging SQL validator.
The 46 approved bindings split into 12 selected timestamp confirmations,
12 unchanged offers outside the sample and 22 commercial holds. Four
of the selected offers were already unavailable. The proposed effects
were 12 freshness timestamps and zero price, stock, shipping, URL,
mapping, catalogue or price-history changes. Staging ledger 121 matched,
the registered conflict query found zero blockers and the read-only
validator reported zero control and catalogue writes.

The review proposal SHA-256 is
`53bb0f84acbade4019203b7fe6de156fe8f44c7bd36e9b29078f7c32a13215e6`.
It records the exact row IDs, state and mapped-source fingerprints,
role, validation and permitted deltas. The proposal has no owner authority
and cannot be loaded as an approved execution package. Its original SQL
validation window ends at 14:57 UTC on 15 December. Renew validation and the
conflict check against the released follow-on code and verify sample
membership before seeking exact staging operation approval.

At the 12:55 UTC production readback for 6 Pack, 504 offers had approved
active identities, 386 were in stock and zero were fresh. The 506 physical
rows included the same two historical withdrawals. The approved identity
footprint was `f5fa3477901de32f3255e64a16d773ca276c7d992f6ce0a6d98adaa219e72b5b`.
No natural run has arrived on the released #684 snapshot reader.
Check the existing 03:17 UTC schedule before classifying this gap as a code
failure. The prior run and the inactive 6 Pack price-observation proposal
remain available as evidence. The latter stays outside the migration ledger
pending natural verification and separate approval. The stock backtest
retains 127 source or identity unknowns.

The existing 6 Pack seasonal candidate was synchronised on released
`f38099d22c8ef2c73d59576deab32a2fbf455525` as local commit
`b4a665f5e5001f532a3f78c2ae07cd404d998741`. It carries only the four
seasonal planner, executor and test files from
`a5cbc2cd6c9539382228848f05b53a2aef60f5ec`. The WooCommerce native terms
reader was already identical on main. The candidate contains no migration,
workflow or policy configuration changes. Six focused checks on the
synchronised candidate passed, including the half-price discount and
doubling back to the same durable regular price, exact native evidence,
read-only validation before approval, and the first-attempt schedule and
applied-migration gates. Test log SHA-256
`9d78d38a4fba6f3489ec9d2a00be540266cc24a520ba4338422688ccfd74bcef`.
The interrupted broader test run was preserved separately. Its original
output directory was restored and the retained recovery evidence hash
matched. Prior broad and isolated PostgreSQL results for the identical
feature files remain available.

The production readback still found 0 fresh offers among 386 in-stock
eligible offers, 506 physical rows and 504 active bindings. The latest
confirmation is 13 December at 17:42:54 UTC. The production observation
producer remains disabled and publication-blocked. Ledger 286 has no
pending migrations and leaves seasonal execution inactive. The existing
forward proposal SHA-256 is
`a637c21ebbebc027c01c155f456b0b3a56d9ef4fbea46649399cd2827e917334`.
The rollback SHA-256 is
`7f788a28bc3297d4fbeaa9c20eb1ce5c624c7b6c3a7cb035c8ced646d8c761fb`.
GitHub lists no natural 6 Pack execution after #684. Verify the next
scheduled run's source, independent postflight, idempotency and Review
Queue evidence before qualifying the inactive proposal for registration.

[Worker fallback run 49514114053](https://github.com/SupplementScout/supplementscout/actions/runs/49514114053)
passed with an empty approved queue. The separately triggered existing
[Worker run 49553725179](https://github.com/SupplementScout/supplementscout/actions/runs/49553725179)
on the released SHA deferred its one request at the automatic resource
check and made zero writes. It measured 169.3 IOPS and 6.64 MB/s against
the existing 5.5 MB/s throughput ceiling. This verifies safe deferral.
Natural fallback execution with an eligible request remains to be verified.

The next steps are exact review of the staging routing correction,
qualification of the approved Gladiator scope through the released
validator and read-only verification of the next 6 Pack schedule, Review
Queue and capacity evidence. Keep 10 Reps externally blocked pending the
working permanent feed. Retain the existing PPLabs schedules, enabled flag,
Draft #615, all catalogue exclusions and the scope exclusion for Predator's
Gear. Leave all three prospective partners outside this iteration.
The owner's 24-hour checkpoint is due 16 December at approximately 12:43
Europe/London.

### 15 December 2026 eBay availability review correction

At 15:07 UTC the eight previously isolated eBay offers returned HTTP 200
and explicit `OUT_OF_STOCK` for home delivery. The exact listing IDs and
GTINs matched. Their payable prices and delivery terms agreed with the
current production rows. Production still marked all eight in stock, and
their eight pending Review Queue cards showed `IDENTITY_CONFLICT` instead
of the verified availability hold. The existing worker rejects these at
source continuity before generating a catalogue plan. There were no
eligible freshness confirmations or stock updates in this read-only check.
Source evidence SHA-256
`13fe5d1020d0668c75713497fb36880d8c8c4b3ca9935ffbf28b8d6d0add54ae`.

The local candidate `5fef6e171eaa9073fd199359ea4465dda0b840a0` maps
availability-only evidence to the existing non-executable policy review.
The projector requires explicit home-delivery status, an exact approved
listing and GTIN, a business seller, unchanged commercial terms and a
current in-stock production row. Missing, ambiguous, mixed or
identity-conflicted observations retain their current protections.
Offline comparison against 99 retained cards changed only the eight
verified availability holds and created zero execution bindings.
Replay SHA-256
`e7b82ff643db6b41ff0fd8214356dac19232e317db2ce6dd969df19269fbb653`.
Focused publisher and reconciliation tests passed 161 cases. Quick and
Full passed with zero failures. Three archive-dependent tests skipped
under their existing conditions. Full log SHA-256
`0ed7413f582068bc1c254d0114cb568a05790a1a4de1214d78c4b9b0151b6ca2`.
The candidate has no SQL or workflow changes. Existing aggregate and
per-offer OOS protection still governs Catalogue writes. Verify the
corrected publication from a natural run after the guarded code release.
Retain all currently pending decisions.

### 15 December 2026 Whey Okay selected migration preparation

The local registration candidate `0ad9cf58ab63339ff4c04b922f5c15aa01ae657c`
preserves the original forward and rollback bytes. The production
readback matched all 589 approved bindings, including the exclusion
of offer 73, five function bodies and their role grants. The sealed
predicate returned zero conflicting operations. Of 488 available offers
in the approved scope, 475 were fresh at 15:29 UTC. The Whey Okay
recorder remains disabled and the existing PPLabs recorder remains enabled.

The projected transition from ledger 286 to 287 has fingerprint
`387928176c27634ea19b8877e3f41304c0300f765fcf01380ad3dbb8b2786f0f`
and applicator confirmation `22aa8ce19c9d4b76`. The read-only package
has SHA-256 `ee0663589918e2173b6303c0384e87f0918d103aa870f580d8cafef23c81dbb3`.
The registration candidate passed 140 focused tests, Quick and Full.
The isolated PostgreSQL test passed with the active PPLabs producer present,
preserving its state through forward and rollback. Isolated test log
SHA-256 `415326f9764225e530b2b9cb183cfb0e7f12c0a8eeae6e6c82111f100920a054`.
Keep this registration outside the code-only release until the natural
Whey Okay execution on the released reader is verified. Repeat the
protected resource and conflict preflight and obtain the separate exact
SQL authorisation before rehearsal or application.

## 14 December 2026 autonomous retailer stabilisation checkpoint

The permanent objective is reliable autonomous refresh of all 14 eligible
integrations and repeatable onboarding through the shared catalogue contracts.
It includes commercial prices, promotions and reversals, stock, publication,
resource checks and recovery. Preserve the current schedule, catalogue policy,
owner approval boundaries and the existing exclusions. PR #615 stays Draft.
The overnight package is closed. The owner resumed the existing Goal under
the protected release and execution procedures. Release and migration
approvals remain separate.

### Verified production and next action

The owner renewed exact release approval for final PR #665 HEAD
`bf0a6075c47598cc56f6db1e1d3024376ffaf580` after the live HEAD was verified.
PR #665 was squash merged at `f277923f245294fe23cad6dcd1474fb1c072cf6b`.
The released tree `d05cdbcf152633758da8d413d840dcc7aea1da7a` equals reviewed
HEAD `bf0a6075c47598cc56f6db1e1d3024376ffaf580`. The automatic
[Vercel Production deployment](https://vercel.com/supplement-scout/supplementscout/9zNErmxpW7S85emp8b7KwuUfm5rm)
is READY. The [main Guardian check](https://github.com/SupplementScout/supplementscout/actions/runs/49246902888)
and [main Quality Gate](https://github.com/SupplementScout/supplementscout/actions/runs/49246903135)
passed at the exact released commit.

The owner approved PR #661 at exact GitHub HEAD
`8705d98b17e53f69f9239c0ac5fbffbd6e95f3a2`. It squash merged at
`531d658b0d1257f06e3eb0ff224274b7b8638557` with the identical reviewed tree
`4f8af558b63db28cf41ef215b3cfacc41d003c1d`. The automatic
[Vercel Production deployment](https://vercel.com/supplement-scout/supplementscout/FnedtMmFFtfgVsPt5qWvxyJUvRDG)
is READY. [Main Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49254191420)
and [main Full](https://github.com/SupplementScout/supplementscout/actions/runs/49254191693)
passed at the released commit. A natural run is required to verify the new
PPLabs Review Queue artifact binding.

The owner separately approved only the reader code in PR #666 at exact HEAD
`dbe8ccc4a1709ed8afd055ce608d668ee6fd9e30`. It squash merged at
`670d50b4fb57c02f80e713abfff0aa7b7c14528b` with the identical tree
`1d732507d825fd1adadf48d1c2c512121a19cc24`. The automatic
[Vercel Production deployment](https://vercel.com/supplement-scout/supplementscout/5Ei8ofJXxHcwLDQ2S2WgchM4K7Ds)
is READY. [Main Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49256924190)
passed. [Main Full](https://github.com/SupplementScout/supplementscout/actions/runs/49256923970)
passed at that exact released commit. The pending SQL retains its separate
owner approval boundary.

The owner approved PR #660 at exact HEAD `d53c47256dd65b77bd0e78d17eec95715dd0b31d`.
It squash merged at `7bced7322c5f2e37df714eef79dbe992cc44a9a9` with reviewed tree
`e0b4f410d8632772a01002bdc9988e2f18abcc86`. The automatic
[Vercel Production deployment](https://vercel.com/supplement-scout/supplementscout/9iEeiqzuaCXZepim4LQQxaCrPMuM)
is READY. [Main Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49260118800)
and [main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49260118734)
passed at the exact released commit.

The owner approved [PR #667](https://github.com/SupplementScout/supplementscout/pull/667)
at exact HEAD `47562ee0d625c7be328098e7dd43079a2a225911`.
It squash merged at `b0cf8855c6544e9673c1055013eec18134fb2e1f` with the exact
reviewed tree `c4f5960004769f7c677069a40d07771616bfac6f`.
The automatic [Vercel Production deployment](https://vercel.com/supplement-scout/supplementscout/8PXDBiWSoC7o22gAyuEXyKakNcUu)
is READY. [Main Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49265390351)
and [main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49265390247)
passed at that exact released commit. The public site returned HTTP 200.
The released selector agrees with production at 280 entries and zero
pending migrations. The first natural PPLabs run on the closeout release is
the next production check for confirmed prices and Review Queue publication.
On the last [natural run](https://github.com/SupplementScout/supplementscout/actions/runs/49188002494),
refresh succeeded and publication failed at source artifact binding. That run
predates the released correction.

The owner approved [PR #655](https://github.com/SupplementScout/supplementscout/pull/655)
at exact HEAD `971b9cb9fe6a278a0fc3941346faa72f11c67340`. It squash merged at
`83a93177767d8f3361f47712641fa8ac317e20e7` with the identical reviewed tree
`a1863e7bcea8dbfdbbc2ab60797bdddf08b32330`. The automatic
[Vercel Production deployment](https://vercel.com/supplement-scout/supplementscout/CfpfNU81GcFZdXG4wDMeHoyJqAwy)
is READY. [Main Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49270556047)
and [main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49270556006)
passed at the exact released commit.

The owner approved [PR #659](https://github.com/SupplementScout/supplementscout/pull/659)
at exact HEAD `f27a1323ee7129e8d963e37f7bf75adb86c51c26`. It squash merged at
`8fda0f5298e0d6492a37794f88ddd9884146a005` with the identical reviewed tree
`dfacc3cd0699ad645e0fec04adfd34a4a28bc20f`. The automatic
[Vercel Production deployment](https://vercel.com/supplement-scout/supplementscout/8q7VMXqr6mrzj4udKXNX5tYmLKQT)
is READY. [Main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49275715717),
[Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49275715876)
and [Baseline Validation](https://github.com/SupplementScout/supplementscout/actions/runs/49275715644)
passed at the exact released commit. The public site returned HTTP 200.
The publisher migration remains outside the production selection.

The owner approved [PR #656](https://github.com/SupplementScout/supplementscout/pull/656)
at exact HEAD `a1d3287644c1c9c5540ca9866b12e75c2198c160`. It squash merged at
`8cf5905623f433f07f019f3d7d659c342ecd4e2c` with reviewed tree
`8a14b7bf79d234ece23d3fca646f3e0d85720c0c`. The automatic
[Vercel Production deployment](https://vercel.com/supplement-scout/supplementscout/AEjyFqnZSgYj8puuDHQaPecXL2ax)
is READY. [Main Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49279675744)
and [main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49279675827)
passed at the exact release. The public site returned HTTP 200.

The owner approved [PR #664](https://github.com/SupplementScout/supplementscout/pull/664)
at exact HEAD `9f942b871290cb51ad7e3878cd88804f10a6c486`. It squash merged at
`917bf4c62f1bcc2d7e0f7c529d252a471a43d0b6` with reviewed tree
`1e0d55ec4605a0a653ef9c9a9cdc53a93fccf8a5`. The automatic
[Vercel Production deployment](https://vercel.com/supplement-scout/supplementscout/3SdajxFKRf2onk9Re5iAWfPjqoN6)
is READY. [Main Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49283860922)
and [main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49283861170)
passed at the exact release. The public site returned HTTP 200. The next natural eBay restock requires independent
readback on the released code.

The owner approved [PR #658](https://github.com/SupplementScout/supplementscout/pull/658)
at exact HEAD `c5c401bc241b019b4e45b5caf50055f66eff6be9`. It squash merged at
`6211a037a4f7db6029ee92a2bc90b52cf34d8199` with the identical reviewed tree
`33fb407e740b694b7ee981ffeaa79adedd52e642`. The automatic
[Vercel Production deployment](https://vercel.com/supplement-scout/supplementscout/GESi1pDToraTgb5ZCgiFKpfDtgTh)
is READY. [Main Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49288284240)
and [main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49288284079)
passed at the exact release, and the public site returned HTTP 200.

The 11:01 UTC production read used the watchdog's 24-hour commercial
eligibility predicate for the 14 in-scope retailer IDs. It counted 4,011
fresh and 751 expired offers among 4,762 candidates, with zero unknown
delivery costs and zero unverified timestamps. PPLabs had 1,108 fresh
and 17 expired. These are point-in-time catalogue counts.

The 11:50 UTC production read confirmed that Fit House request
`a73dbf51-85c7-483a-b707-86a0ba40c3cb` and its review were still FAILED.
The initial approval named a different SHA. The owner subsequently approved
exactly one control-only recovery at released SHA
`8cf5905623f433f07f019f3d7d659c342ecd4e2c` using evidence
`949d43f71b107cb75a59768b0cf1befae6963ade03982fe38830b14da4ed75bd`.
The 11:59 UTC native capture completed with 231 products and returned
`VERIFY_NO_CHANGE` for offer 1889. The independent postflight passed.

[Protected run 49281197015](https://github.com/SupplementScout/supplementscout/actions/runs/49281197015)
repeated both checks and moved the request and review to EXECUTED at
12:01:18 UTC. The independent 12:02 UTC production read found exactly one
`VERIFIED_POSTFLIGHT_RECOVERY` event and identical states for all 20
previously committed offers. The receipt in
[artifact 16748970790](https://github.com/SupplementScout/supplementscout/actions/runs/49281197015/artifacts/16748970790)
has SHA-256 `1df77b2fd72cd1149c20d7ccdc8b87f69d12d4766bb0d557f9168c6b16414b87`.
It records postflight `048a53c3720d385313a651b0d042cdafe92341b23e0b93d402b02b1949aa06b5`,
idempotency PASS and zero catalogue writes. The request's count of 20
writes belongs to the original execution `49220528624`. Fit House recovery
is complete and the original updates must never be replayed.
A later production read on the #658 release reconfirmed EXECUTED,
idempotency PASS and exactly one control recovery receipt.

The retained [Watchdog run](https://github.com/SupplementScout/supplementscout/actions/runs/49237659170)
measured 410.9 minutes since GitHub created the last PPLabs run at 00:53:35
UTC. Its 720-minute liveness threshold measures creation gaps, so it does
not verify individual 09:17 and 21:17 UTC occurrences. GitHub had no
corresponding new queued, running or completed run after the 09:17 slot at
the 11:31 UTC check. The last-run check at 12:02 UTC was unchanged. The earlier
run reached independent postflight and idempotency, then failed Review Queue publication on the earlier artifact
binding. Verify publication on the next natural PPLabs run.
The latest available eBay schedule `49158955376` passed apply, postflight
and idempotency. Its Review Queue job failed. The 6 Pack schedule `49142014134` passed dry-run and apply, then failed
the reporting postflight on earlier code. The completed offer writes were
reconciled under #653. The later `49370033084` stopped before apply, as
recorded below.

**14 December 2026 WooCommerce simple-product availability.** Two bounded
read-only 6 Pack captures at 18:00 UTC matched all seven exact IDs and GBP
prices across the storefront and Store API. Five variant stock states agreed.
Simple products 4621 and 6391 returned `LimitedAvailability` in storefront
JSON-LD and `is_in_stock: true` from the Store API. The common page reader
treated that storefront status as out of stock. The earlier run reported
both corresponding offers (2084 and 2331) as stock and URL changes under
`MASS_OOS`. Released #677 recognizes the exact Schema.org status while
preserving existing identity, URL, shipping and stock guard checks. The
detected URL changes still need their normal qualification.

The Store API reported a £14.99 regular price and £12.99 selling price for
4621. The seven-ID sample had no durable seasonal proof. The 6 Pack
observation producer is disabled, and the existing seasonal SQL validator
is for mixed-batch registration. The next 6 Pack step is to qualify the
exact native evidence and observation producer for the existing atomic path.
The released availability correction awaits a natural run and independent
readback.

The next [natural Fit House and 10 Reps run](https://github.com/SupplementScout/supplementscout/actions/runs/49354699442)
was created at 18:00 UTC. Fit House confirmed 262 of 284 offers and held
22. Independent production readback matched all 262 confirmations, with
zero price or stock changes and 218 daily observations. Idempotency made
zero writes. Review Queue refreshed 22 existing items with zero catalogue
writes. The 10 Reps job reported HTTP 403 after three attempts, before any
database write. The permanent endpoint still requires retailer recovery.

At 19:09–19:11 UTC, the 6 Pack Store API and two independent product
page reads agreed that exact variant 28831 (offer 2174) was purchasable at
£37.99 with £4.99 delivery. Four variants of the same parent (2765) were
unavailable. A bounded production read found 2174 still out of stock and
all four siblings still listed in stock. Keep the sibling losses in the
existing stock review. Released #677 requires the existing independent restock
path to match the exact variant's Store API stock, purchasability and GBP
price. It reuses the parent request for simple products and can read one
bounded batch of candidate variations per selected parent. The current
price path remains available when exact availability is missing. Verify
the release on a natural run and reconcile fresh source, application and
postflight through the existing contracts. [WooCommerce Store Products API](https://developer.woocommerce.com/docs/apis/store-api/resources-endpoints/products/)

The 18:13 UTC Watchdog read counted 3036 fresh and 1726 expired commercial
offers across the 14 eligible integrations. The next natural PPLabs run
still needs independent postflight and Review Queue verification. Watchdog
and worker runs are separate from GitHub schedule delivery. Whey Okay's
late run was created at 17:28 UTC for its 02:17 slot and entered the
runner immediately. Schedule delivery and the postflight fix therefore
have separate production outcomes. [GitHub schedule delivery](https://docs.github.com/en/actions/how-tos/troubleshoot-workflows#scheduled-workflows-running-at-unexpected-times)

The existing Supabase capacity check passed during the natural 6 Pack
source preflight at 19:17–19:18 UTC. It measured 4.83 IOPS, 296 kB/s,
zero queued disk operations, 0.077% CPU I/O wait and 51.9% available memory.
This is project-wide headroom. The approved execution queue was empty at
the bounded read, so the released worker still needs a natural invocation
with eligible work to verify processing and capacity reuse together.

The [19:14 UTC natural 6 Pack run](https://github.com/SupplementScout/supplementscout/actions/runs/49370033084)
completed source capture with 504 approved bindings, 291 freshness
confirmations, one confirmed restock (offer 2174) and 212 held rows. Queue
source binding rejected the restock's `.16Z` plan timestamp against the
report's `.160Z`. The apply, postflight and idempotency jobs were skipped.
Independent production readback found zero offer writes since run creation.
Released #677 compares the capture instants with the existing exact timestamp
normalizer and still checks the source fingerprint. The retained files pass
the source validator in read-only mode with the same 292/212 partition.
The regression rejects one-nanosecond drift and a changed fingerprint.
A fresh natural run with independent readback is required after release.

**14 December 2026 #677 code-only production release.** The owner approved
Draft HEAD `eec8f97cd0bc695077f862076d8de85edcec4b8c`. The standard squash
merged at `0462dc68f926e67a646f1457490fb6b112f11d2d` with the exact
reviewed tree `5003c16fddf446d92be896c041701ab708a10a9e`. Main
[Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49382074310)
and [Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49382074206)
passed. [Vercel Production](https://vercel.com/supplement-scout/supplementscout/Ft7QQaHPfCEsyaxqoEYoSvreT9ya)
was READY at 2026-12-14T20:13:45.967Z with its production domains assigned. The
public home page, robots.txt and sitemap.xml returned HTTP 200. The read-only
migration verifier returned CURRENT, ledger 284, an empty pending list, and
fingerprint `27c8481dd5d196508928cd8aa4376ea0ad367035460f2d30d9a1272a62595287`.
The prior [READY build](https://vercel.com/supplement-scout/supplementscout/2DeAw4Chih1mtoY4z4j4SeS9TRW9)
was confirmed eligible for rollback. The next natural 6 Pack run must pass
binding, apply, independent postflight and idempotency. The earlier dry-run
evidence does not provide authority for a replay.

**14 December 2026 #676 code-only production release.** The exact approved
H&B change `74a3172e0e9b6b602acb3dce916b795dca6c96b6` squash merged as
`58528e7cadfc8884f7bb4f0ebda88a1eb35a04b5` with identical tree
`940442c5cf68cdc83525829dfc30e715dc0c3422`. [Main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49384918270)
and [Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49384918150)
passed. [Vercel Production](https://vercel.com/supplement-scout/supplementscout/212WyuM5nGCBsouGeQty8EsrKKFH)
was READY and the public home page returned HTTP 200. The read-only verifier
confirmed 284 migration entries and an empty pending list. A qualifying
natural H&B seasonal execution still requires exact native price evidence
and a durable history anchor.

**14 December 2026 #678 release and receipt-backed seasonal migration.**
The qualified HEAD `a03eb218dc80ac28a51372f29a0a2b83b01f213d` was squash merged at
`f1e3309f533146d276d0b62738d4b7f84f6a5da5` with identical tree
`3af6436bf7e2ce7e54a5961bda54264d0e368e67`.
[Full](https://github.com/SupplementScout/supplementscout/actions/runs/49388975701),
[Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49388975470)
and [Baseline Validation](https://github.com/SupplementScout/supplementscout/actions/runs/49388975477)
passed. [Vercel Production](https://vercel.com/supplement-scout/supplementscout/4DSdVMjxTBK7cqAf92k3ASuJQn28)
was READY and the public site returned HTTP 200.
The exact production selection was `20261214190000_enable_receipt_backed_seasonal_anchors.sql`.
The forward SQL hash is
`a141d8947fca14ee4c8731a47a2f4ad2b893f1fad7f90d326df1cace42a7b992` and the
rollback hash is
`55d19b32911849fb9f1fcc98bc33c689951b064db2e36cb441cb45c5566b26ab`.
Production advanced from ledger 284 to 285, from
`27c8481dd5d196508928cd8aa4376ea0ad367035460f2d30d9a1272a62595287` to
`9103ad40a9ca0a1d1b045f66fcecb2744054144e3dea28f9e5e809c5a897b44e`.
The selected applicator confirmation is `a48c51d766391d8a` and staging excludes
this production-only SQL. The protected preflight found no active control
conflicts and capacity was 4.00 IOPS with zero queued device operations.
One rollback-only rehearsal passed before one committed application at 20:53 UTC.
The [applicator receipt](evidence/SEASONAL-RECEIPT-CONTINUITY-PRODUCTION-285-CLOSEOUT-2026-12-14.json) has SHA-256
`38d190a3c288d2980414b1a7f4df2089c346c432dbd57449562279002294536a`.
Independent readback confirmed the exact ledger, unchanged catalogue row counts
and preserved validator permissions. The new SQL helper is owner-only.
The production validator confirmed 19 of 19 Fit House receipt links in a
read-only transaction. Natural seasonal apply and independent offer postflight
for an actual qualifying discount or price reversal remain pending.

**14 December 2026 natural GYM HIGH readback.**
[Run 49388319367](https://github.com/SupplementScout/supplementscout/actions/runs/49388319367)
confirmed freshness for 65 of 66 offers with one hold and no price or stock
changes. Independent postflight passed and recorded 49 daily confirmations.
The read-only idempotency run found 65 unchanged offers and zero writes.
Review Queue refreshed one entry with zero catalogue writes. Two retained
source captures agreed on 41 native price quotes. Four promotions were outside
the approved catalogue. In the 36 exact approved in-stock matches, 23 had an
exact current proven anchor. No natural seasonal price write occurred.

**14 December 2026 receipt-bound repository closeout.**
[PR #680](https://github.com/SupplementScout/supplementscout/pull/680)
released exact HEAD `4294fd62ca0a18aad16be5faea367ba9f6a69c06` at
`54cdef093c2720ac7fd1c8f251bf02a6a81b6c0c` with identical tree
`756d15f99a20ad3f5880bc9626f1d460465b2570`.
[Main Full](https://github.com/SupplementScout/supplementscout/actions/runs/49393144581)
and [Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49393144747)
passed. [Vercel Production](https://vercel.com/supplement-scout/supplementscout/AzWALteAMtuVBPomEFFDwSxbin1m)
was READY and public HTTPS returned 200. Production and repository agree at
ledger 285 with an empty pending list. The closeout regression verifies that
H&B holds an earlier observation without a matching receipt, and binds an
exact receipt only alongside matching fresh captures.

**14 December 2026 21:06 UTC commercial freshness.** The existing 24-hour
Watchdog predicate found 2,354 fresh and 2,408 expired across 4,762 offers of
the 14 eligible integrations. Delivery was known and timestamps were valid
throughout this measured scope. The largest expired counts were 10 Reps
(865), 6 Pack (386), Jon's (374) and eBay (315). PPLabs had 1,108 fresh and
17 expired. 10 Reps remains blocked by the permanent feed's HTTP 403.
Jon's latest delivered scheduled success and eBay's latest delivered
scheduled failure were both on 13 December. The 6 Pack run with the
timestamp-binding failure predates #677.

**Shared Shopify availability.** A negative control on released main showed
that a textual `false` could become a restock and an absent `available`
field could become a stock loss. The existing Shopify reader now preserves
unknown availability, and the shared classifier excludes those rows from
execution. The publisher keeps the exact mapping and before-state in a
non-executable source-failure card. The regression verifies that unaffected
offers remain eligible and that a real restock in the same catalogue can
still qualify. The existing proportional stock policy remains opt-in.
The existing shared-runner checks seal the three changed source files.
The executor and SQL validator seals are unchanged. Natural postflight remains required for an actual affected offer.

**14 December 2026 explicit Shopify availability release.**
[PR #679](https://github.com/SupplementScout/supplementscout/pull/679)
released head `29fa95043aee4bbe4ad1912b7a4c59c236422eaf` at
`4bb26cd4c63f5900c261d896652eddfb3895e929` with matching tree
`4b6b9fdf30823623ab49b6024af387c41a658089`.
322 focused tests and the isolated PostgreSQL suite passed, including 36
negative publication cases and rollback.
[Main Full](https://github.com/SupplementScout/supplementscout/actions/runs/49396408714)
and [Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49396408869)
passed. [Vercel Production](https://vercel.com/supplement-scout/supplementscout/3r2nXF64JL6P8WbbAd99FYJUvGfB)
was READY and the public site returned 200. The production verifier reported
ledger 285 and no pending production migrations.


**14 December 2026 natural Jon's after #679.**
[Run 49399997398](https://github.com/SupplementScout/supplementscout/actions/runs/49399997398)
was created at 21:42 UTC for the 04:47 UTC schedule. Its job started four
seconds after creation. Preflight, 459 freshness confirmations, independent
postflight and zero-write idempotency passed. There were 456 daily
observations, zero price or stock changes, and 47 held offers.
Review Queue created four entries and refreshed 43 with no catalogue writes.
Twenty variants were absent. Two complete matching captures reported 27
new unavailable variants and no restocks, with no concentrated family.
The existing proportional backtest still held the wave on its gross
threshold of four. The separate native product check met HTTP 429 with
Retry-After 60, so stock corroboration stopped without another product read.
The 21:49 UTC commercial snapshot reported 2,700 fresh and 2,062 expired
of 4,762 offers, including 346 fresh and 28 expired for Jon's.

**Shopify Ajax seasonal source.** The routine Jon's cart endpoint returned
strict JSON with GBP and the text/javascript content type. The existing
reader discarded it before reaching variant checks. The scoped correction
accepts that media type on the native Ajax routes and still parses strict
JSON. The optional capture stops on HTTP 429 and discards its incomplete
quotes. JSONP, GBP mismatches, wrong variant or SKU, delivery changes and
nonstandard terms remain ineligible. This change needs a natural seasonal
price case after release. [Shopify Ajax reference](https://shopify.dev/docs/api/ajax/reference/product)

**14 December 2026 Shopify Ajax production release.**
[PR #681](https://github.com/SupplementScout/supplementscout/pull/681)
released head `91837470823c2292e4bae4118ee9af4392208cae` at
`cb33e4dfebe36e5e6554c75f2a1e8b3e46c` with matching tree
`5d23f3a6b04c72eb81fb156bbf458c8f6c446987`.
209 focused tests, isolated seasonal PostgreSQL, local Quick and Full,
[main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49404597920)
and [main Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49404597991)
passed. [Vercel Production](https://vercel.com/supplement-scout/supplementscout/BZMpDt4YjNEvhR6S3eyZ88QWcdRL)
is READY and public HTTPS returned 200. The released verifier agrees with
production at ledger 285 and zero pending migrations.

**Next operational checks.** The first fresh natural PPLabs run on the
released contracts must prove both the offer postflight and Review Queue
publication. The nominal 21:17 UTC event remained undelivered on the 22:11
UTC check. Keep the 09:17 and 21:17 schedule and
`PPLABS_REFRESH_ENABLED=true`. Use the next natural triggers only
for the pending 6 Pack, eBay, Fit House and qualifying seasonal cases.
The prior Fit House request remains `EXECUTED`. The eligible
profiles had zero queued, dispatched or executing Review Queue requests
on the readback.

The inactive 6 Pack proposal is retained in local commit
`e9cd7030b65f92974d3925aa1f4e883dbdc8e6e6`. Its forward and rollback
bytes match the isolated rehearsal. Its version follows ledger 285.
Registration and a separate exact migration approval follow only when the
released #677 path passes a fresh natural postflight.

The documented onboarding rehearsal passed all 47 offline tests on the
verified #681 base. The synthetic 96-record input sealed two batches of 50
and 46, with 26 existing matches and 70 new candidates. Read-only and
exact staging-target protections passed.

The existing preview planner and validators were also exercised at 22:43 UTC
with 100 synthetic retailer scopes sharing the same external record IDs.
They sealed 100 distinct parents and 200 child plans, with 9,400 qualified
preview rows and 200 holds. All 100 attempts to attach a different retailer's
children failed validation. The negative control with missing identity
evidence held all 9,600 rows and produced zero executable children. The
rehearsal used prequalified synthetic inputs, staging preview scope and no
network or database connection. It establishes planner isolation at that
scale. Production scheduling, resource capacity and adapter qualification
remain open. Retained result
`onboarding-100-scoped-offline-previews-2026-12-14T224315333Z.json` has SHA-256
`7bc495bba2fe3e4b9fcdb9974b38023c2cb1ffcb7f527b90e349b746cf50961c`.

**15 December 2026 isolated PostgreSQL onboarding rehearsal.** At released
main `3145e4b6f69ea5a8681c8391245cff9d1bd90006`, the existing control ledger
completed 50 and then 100 synthetic retailer plans. The final readback found
100 distinct retailer scopes, 200 completed child runs, 9,400 child record
references and zero cross-retailer children. The same source IDs were reused
across all retailers. The ledger rejected 100 approvals from another parent,
100 out-of-order approvals and 200 replays. It returned a no-op for 100
duplicate registrations. The database contained no business tables and was
isolated from the network. Evidence SHA-256
`37674fa5b457ebe8a9dcb8e3d6dd2a7ade4cbfc54b8b4cde269f6a0b1c1c0764`.
The existing isolated staging executor test independently passed, including
19 guard checks, four committed recovery cases and exact target protection.
Test log SHA-256
`1bf5d49928aa8a3505f613dd9eaa56634767e33c62c16011ddab308e80ec446d`.
Live adapter shadow parity, the protected staging apply for an eligible
onboarding candidate and production scheduling capacity remain to be verified.

**15 December 2026 recorded 10 Reps classifier comparison.** The retained
13 December export matched authenticated source SHA-256
`7d1836c6df078059d7761ddfffc14a92e4bec5d452c5c8bd599b22d48cc046d4`
and the sealed pre-apply baseline matched all 950 approved binding IDs.
The test-only canonical connector originally rejected the explicit UTC
offset on all 2,057 source rows. After accepting that spelling, it rejected
235 single-row products with no variant ID, variant label or flavour.
Sixty-seven correspond to existing approved parent-as-variant identities.
The local test connector now accepts explicit UTC and uses the product ID
only for an unambiguous single-row product. It rejects non-UTC input and
ambiguous missing variants.

On the same retained bytes, the two classifiers agreed on the shared row
fields for all 950 approved bindings. The outcomes were 791 unchanged,
102 stock changes, 15 price changes, four mixed changes and 38 missing
variants. The experiment has no native-field goldens beyond the existing
synthetic fixture. Run-level parity remains open. The existing classifier
returns `MASS_OOS` with 97 newly unavailable and a net increase of 88.
The test-only canonical harness reports `PASS_WITH_REVIEW` without the
equivalent aggregate decision. The existing proportional comparison also
held the wave on its gross threshold of nine and concentration in seven
product families. Preserve the production guards. The
separately sealed historical production plan isolated 97 stock cases,
38 missing variants and two identity holds. It qualified 813 offers under
the established guarded path. This replay establishes parser and row
classification parity for recorded data with one source read and no
network or write attempts. RA-004 remains blocked for live staging or
cutover, and the external permanent-feed HTTP 403 remains unresolved.
Replay evidence SHA-256
`fd8a3f03e1182a72b920171c2797b43d53ef4e3596805c476c42f53a8f31673f`.
The 15 focused tests, isolated Quick and isolated Full passed. Full
used verified copies of four required test fixtures in its own output
directory. The original retained qualification and baseline hashes
matched after the gates.

**15 December 2026 shared aggregate comparison.** Running the existing
aggregate guard on the canonical observations independently reproduced
the legacy guard evidence for the same 912 present approved offers. The
38 missing bindings stayed in review and 1,145 source variants were
outside the manifest. Both inputs returned `MASS_OOS` on 97 newly
unavailable variants and a net increase of 88. `MASS_CHANGE` and
`MASS_PRICE` passed. Both inputs also returned the same proportional
decision on gross availability loss and seven concentrated families.
Duplicate rows and incomplete scope were rejected. The confirmation-only
control passed both checks. Evidence SHA-256
`77cb0d1c1634ab49560a92a2c872b54e96cbea307f6e31b2219f465e7b1314d8`.
This comparison exercised the shared policy on both inputs offline.
The canonical replay still reports its native run outcome independently.
An eligible staging candidate must bind the shared guard and its exact
scope to that outcome before requesting live shadow approval.

**14 December 2026 natural Simply Supplements.**
[Run 49407149359](https://github.com/SupplementScout/supplementscout/actions/runs/49407149359)
delivered the 05:07 UTC schedule at 22:18 UTC. The job started four seconds
after event creation on the verified #681 production commit. It confirmed
114 of 120 approved offers, with one exact restock, zero price changes and
zero price-history changes. Independent postflight and zero-write idempotency
passed. Review Queue refreshed six entries with zero catalogue writes. Three
missing variants and three held prices stayed outside execution. Two price
increases had unchanged stock and delivery and need native regular-price
proof. The third changed delivery. The follow-up Ajax cart read confirmed
GBP JSON labelled text/javascript. The product read returned 429 with
Retry-After 60 and ended the probe.

The 22:25 UTC commercial predicate found 2,723 fresh and 2,040 expired
from 4,763 candidates. Simply restored 105 commercial offers while 82 prior
Discount Supplements confirmations crossed the freshness limit. The matrix
records the known retailer job result for shared workflows. PPLabs' last apply
passed and its Review Queue publication failed. New commercial policies
still require a qualifying case and independent postflight.

**14 December 2026 exact 6 Pack identity qualification.** The retained 19:14
preflight partitioned all 504 approved offers into 292 executable and 212
held. It reported 114 identity holds across 64 product families, 13 missing
source variants and 85 MASS_OOS holds. The 114 include four invalid approved
GTINs. Keep the other identity cases distinct from missing source and stock.

On the released code at 22:38 UTC, the existing WooCommerce page and Store
API readers corroborated the exact IDs, selected flavours, GBP price and
stock for 24 held variants in families 3582 (13), 2767 (9) and 30999 (2).
All nine bounded requests returned HTTP 200. The titles preserve the same
amounts and words with different kg/g notation and word order. The existing
identity guard held all 24. Only one approved row has a SKU and none has
an approved GTIN. The strings and source reads establish a candidate scope
for identity review under the existing owner process. They do not authorize
changing how ordered titles are compared. Fifteen of those rows were in
stock in both the retained baseline and the new capture. Four changed from
in stock to unavailable and one moved the other way in the source comparison.
No write, replay, approval or catalogue decision was made. Retained evidence
`six-pack-exact-unit-and-name-order-2026-12-14T223805560Z.json` has SHA-256
`8e80672a653762830bafb18c5734da14176f487d01f774acdc57cea210f48d7a`.
Keep this source qualification separate from #677's first natural execution
and from the inactive observation producer. Reuse the existing selected-scope
review only when current package identity and the owner decision are available.
Manufacturer pages corroborate the named sizes at family level. They provide
no barcode binding to the exact 6 Pack offers.
[7Nutrition Whey Protein 80](https://7-nutrition.com/pl/products/-7nutrition-whey-protein-80-2000g-513.html),
[7Nutrition Whey Isolate 90](https://7nutrition.eu/en/products/7nutrition-whey-isolate-90-2000-g-615.html)
and [BioTechUSA Peanut Butter](https://shop.biotechusa.com/products/peanut-butter-1000-g).

**14 December 2026 Simply and Whey Okay observation eligibility.**
The bounded 22:46–22:47 UTC production read verified the existing recorder,
approved executor and seasonal validator lineage. Simply's producer is disabled.
All 120 offers have exact approved mappings, positive prices and known
delivery, and zero are structurally recordable. All 120 lack both canonical
size and canonical pack count. The released 22:18 run therefore confirms
ordinary freshness and stock with zero durable daily observations. The
source and identity evidence must support approved canonical packaging before
producer activation would help.

A complete public Simply snapshot at 22:50 UTC matched 117 of 120 exact
parent/variant IDs, including 115 exact option tuples and 104 exact SKUs.
The retained approved tuples all designate the existing `[Multibuy 1]`
option and have valid stored GTINs. The public snapshot supplied no native
barcodes. Keep the mapping and canonical packaging authority unchanged.
Use current variant-bound packaging evidence through the existing review
process. The read-only evidence digest is
`7aa2420e407e33405c28db445144792d7312052c2cf3cf0d8e713837e5e37523`.

For Whey Okay, all 589 manifest bindings matched the live catalogue and
355 meet the existing recorder's structural requirements. That includes
341 with freshness from the latest natural run and 304 that are in stock
and fresh from that run. The dormant producer still names the older 586
scope. The separate 281 legacy rows include one structurally recordable
row, so any future enablement must prove exact manifest isolation. The
22:48 read of the same EKM feed edition used by the natural execution found
1,712 rows with 579 approved source matches and no populated sale price or
sale date fields. This capture provides no independently corroborated
regular-price and discount pair. The existing recorder can accumulate
daily observations before a promotion, subject to proving exact scope
isolation and separately approving the producer activation. Seasonal
execution also needs the exact native quote, the existing history witness
and a runner that binds both captures. Released Whey Okay code preserves
the EKM window and seals the ordinary two-capture proof. The shared
seasonal witness is still unwired in its dedicated runner. The production
read has SHA-256 `f2bd075bb8206ff9b10ef0dff7db0267536b3ff42c48ca2cdc8e25ec63e6e564`.
The feed evidence has SHA-256
`be6bc03fa6714be141232952ded7cc42a99063eecc934ed51fed945375ff3641`.

**14 December 2026 natural Dolphin Fitness.**
[Run 49414912146](https://github.com/SupplementScout/supplementscout/actions/runs/49414912146)
arrived at 23:01:16 UTC for the 05:27 schedule and started four seconds
later on the #681 release. It confirmed the only approved offer, 2490.
Independent postflight matched a single freshness change and zero changes
to price, stock, shipping, URLs, mappings or history. The fresh-source
idempotency step recorded zero writes and no review was required. The two
legacy offers are still outside the approved writer scope.

The 23:04 UTC production predicate reported 2,714 fresh and 2,049 expired
out of 4,763 commercial candidates, including one fresh and two expired
for Dolphin. Ten earlier KIOR confirmations expired by that read. The
protected run artifact `16820615311` has SHA-256
`4f521ccc75af43d71a8dbab372d22b5e3ccdf1ccb2ca7e9b115e6d4442706207`.

**14 December 2026 released Whey Okay sale price windows.**
[PR #682](https://github.com/SupplementScout/supplementscout/pull/682)
squash merged head `4fe7d0057a4f989c8183254a0e5d9cd5f06fc436` as
`93a9187767f87f757409e9725fbb108ee2760b12` with identical tree
`e6d3e09f3797935bcd27471eb205bbd0eae9281c`. The existing EKM reader
observes the declared sale window and uses the regular price outside it.
The guarded runner seals the next transition in source confirmation and
limits validation and parent approval to its executable source scope.
The current 1,712-row feed, which has no populated sale fields, matched
the retained natural run exactly in both values and semantic fingerprint.
Fifty-five focused tests, the isolated PostgreSQL confirmed-price
validator, local Quick and Full, PR CI, GitGuardian and Vercel Preview passed.
[Main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49417334337)
passed including Project Guardian and baseline validation. The standalone
Guardian workflow is path-filtered for this code-only release.
[Vercel Production](https://vercel.com/supplement-scout/supplementscout/GvaskALcSiQksZTd5rnHYW3BENNP)
was READY for the exact main commit, and the canonical home page, robots.txt
and sitemap.xml returned HTTP 200. The read-only verifier found ledger 285
with no pending production migrations and fingerprint
`9103ad40a9ca0a1d1b045f66fcecb2744054144e3dea28f9e5e809c5a897b44e`.
The first natural Whey Okay run on this release is due. A dated discount
and subsequent price reversal still need native production evidence.
[Google Merchant sale window specification](https://support.google.com/merchants/answer/6324460)

**15 December 2026 Whey Okay promotion terms candidate.** An active sale
could keep the same selling price and expiry while the retailer changed
the regular price or the start of the sale. The previous two-capture
comparison accepted that drift. The candidate retains the native regular
and sale prices and normalized date boundaries in the existing EKM
fingerprints. The existing expiry and delivery calculations still use
the charged price and next transition. An undated sale retains both
prices. Rows with no declared sale use the previous fingerprint fields.

At 02:04 UTC, a read of the 02:01 UTC native feed returned HTTP 200.
Both versions produced the same source fingerprint, charged prices and
delivery for all 1,712 rows in 526 products. The feed advertised no
promotion. It contained 579 of 589 approved bindings, including 104
unavailable source rows. The first request failed before an HTTP
response. A retry with verified system trust succeeded. Evidence
SHA-256 `f19b911a2344eabb7e7f17daed5c9f0a4051230d3491280424570b595a167b79`.

Forty focused tests and isolated Quick and Full passed. The existing
production registration contract accepts ordinary confirmed prices.
Seasonal execution depends on the protected extension below.

**15 December 2026 Whey Okay seasonal execution code release.**
[PR #685](https://github.com/SupplementScout/supplementscout/pull/685)
was owner-approved at exact head `800e95b891df2a9bd0fc8a5b5579975bb6bb7ed6`
and squash merged as `3bfa0080ee094a84d664a2dd20ece1ba70a10fdb`
with identical tree `f0cd7477fc710a469f37cb827ae0f2f4cad10e9f`.
Seventy-seven focused tests passed. PR Full, Project Guardian,
Baseline Validation, GitGuardian and Vercel Preview passed.
[Main Full](https://github.com/SupplementScout/supplementscout/actions/runs/49460798152),
[Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49460798172)
and [Baseline Validation](https://github.com/SupplementScout/supplementscout/actions/runs/49460798166)
passed. [Vercel Production](https://vercel.com/supplement-scout/supplementscout/An5ivNAKHQtNXyrAqsVSyxvcyQx9)
was READY at the exact main SHA. The public home page, robots.txt and
sitemap.xml returned HTTP 200. The repository and production agree at
ledger 285, fingerprint
`9103ad40a9ca0a1d1b045f66fcecb2744054144e3dea28f9e5e809c5a897b44e`,
with zero pending migrations. The Whey producer remains disabled.

The existing runner uses two exact native EKM quotes and the shared receipt-backed
validator to qualify discounts and returns to a verified regular price.
Only qualified price-only rows enter the guarded child registration.
The witness binds identity, GBP delivery, date window and the existing
approval expiry. A failed seasonal qualification holds that row. The
test suite verifies a 50% discount and the resulting 100% return to
regular price, and rejects missing anchors and drift in delivery,
identity, window or quote terms.

The proposed observation scope contains 589 approved bindings, SHA-256
`c80785656512740a1307a283f3923809f7f223f1468a454d845fc4950b2fd737`.
The 281 excluded rows include offer 73, which has native IDs but is outside
the approved manifest. The proposed recorder keeps those rows ineligible,
preserves `PUBLICATION_BLOCKED` and retains the existing deduplication,
permissions and history. Isolated PostgreSQL verified the forward and
rollback against the production function lineage and rejected replay,
active controls, scope drift and ACL drift. Evidence SHA-256
`30c38fb947c41c1cf25777cc3e003da00829e2a9b81b2232786f055c47a0dbf8`.
The shared PostgreSQL validator passed four tests with two protected H&B
replays skipped as configured. Quick and Full passed with historic
artefacts restored.

SQL proposal `20261215021500_enable_whey_okay_seasonal_price_evidence.sql`
SHA-256 `0afd5e4cd9ab42b20aa36a067ab8dcb0a18e6185fa1f68cd06cf82d903db4c6c`.
Rollback SHA-256
`6878b5889c4c0470951e73ee243fdeb428f996f4770e91cdea214a24e84a282`.
The proposal is unregistered and its runtime policy stays off. If
selected directly from ledger 285, the proposed transition is 285 to 286
with fingerprint
`4ec0d6c077b972c7cc045b64d034fe9d9426d8c1fc3c3f180bb3f5225b61dc9f`.
Selection requires renewed preflight and the existing separate exact
SQL approval. The first natural run on the released EKM reader and a
real seasonal observation cycle remain pending.

**15 December 2026 natural Discount Supplements source dry-run.**
[Run 49443170426](https://github.com/SupplementScout/supplementscout/actions/runs/49443170426)
started at 02:01 UTC and completed at 02:04:42 UTC. The native dry-run
reported 344 products and 1,001 variants with zero invalid or duplicate
rows and zero catalogue writes. Report SHA-256
`fcbad280617279a75553e61de4cb8f9a9a8e584c4bb6077b2d24357d057b04ba`.

**15 December 2026 natural Discount Supplements and KIOR executions.**
[Discount Supplements run 49449888670](https://github.com/SupplementScout/supplementscout/actions/runs/49449888670)
refreshed 91 of 109 approved rows by timestamp. Fifteen source-reported
new OOS rows and three canonical identity conflicts remained held.
Independent postflight and zero-write idempotency passed, with no price,
stock, shipping, URL or history changes. Review Queue publication applied
19 operations (2 created, 16 refreshed and 1 superseded) with zero
catalogue writes. The publication receipt SHA-256 is
`03ea637c069389051e532de262868ce8509242b5eb23adae09e1b35e175a3c88`.
The retained-stock replay is incomplete for the full 109-row profile
because the three conflicts lack valid identity. The 106-row matched
slice still triggers the existing gross and product-family guards.
Fifteen of 96 previously available variants across nine families went
out of stock, with zero restocks and three concentrated families.
Evidence SHA-256 is
`c5b69fe64d9c2e2ccfc2121ca4fcf61551e9b3e6b9f204bd183b5636abc76774`.

[KIOR run 49459364338](https://github.com/SupplementScout/supplementscout/actions/runs/49459364338)
confirmed all 11 approved rows with timestamp updates, including one
unavailable offer. Independent postflight and zero-write idempotency
passed with zero commercial or history changes. Postflight SHA-256 is
`5d90ed15dad880510d87bf2f0e98f15c24450e9ce284b3355073cb2d4a756ac7`.

**15 December 2026 04:10 UTC commercial eligibility read.**
The 14 in-scope integrations had 1,440 fresh and 3,323 expired commercial
candidates, with zero unknown delivery costs and zero unverified timestamps.
PPLabs, 10 Reps, 6 Pack, Gladiator and H&B had zero fresh offers and
2,946 expired offers combined. At 04:15:50 UTC the existing
CSV reader confirmed HTTP 403 on the configured permanent 10 Reps endpoint.
That read performed no import. Evidence SHA-256 is
`3132bf59407710946a855a0c1ea6ab4212c7952103243e4831a47c56e6bea90d`.
The latest scheduled deliveries for the shared retailer, 6 Pack and Whey
workflows still predate this main. Verify their next natural run before
counting any further freshness, publication or seasonal proof.

**14 December 2026 natural Review Queue Worker after Fit House recovery.**
[Run 49417992396](https://github.com/SupplementScout/supplementscout/actions/runs/49417992396)
arrived at 23:18 UTC on #682. The previous scheduled worker was created at
05:35 UTC. The owner-decision audit found 963 pending decisions, 40 review
attention cases and zero system failures or active execution requests.
The scheduled batch passed with zero processed requests and zero writes.
The worker's empty-queue path is verified. A natural run with eligible work
still needs to prove execution and physical-capacity sampling. The existing
watchdog fallback remains a separate verification requirement.

Three legacy rows still marked approved have zero execution requests and
expired evidence. The bounded production check confirmed eBay 619
(identity, expiry 6 October), Whey Okay 637 (stock, expiry 11 September)
and eBay 1632 (price, expiry 16 October). An older approval for 619 also
has evidence drift. These historical decisions grant no current execution
authority. Keep them visible and await fresh evidence through the existing
review procedure. Protected artifact `16821297620` has SHA-256
`246eb951ca58e5e120bd2ddfa34ff545bcfdbac67dc1905d5508ee80cf072026`.

**14 December 2026 Discount Supplements and KIOR seasonal qualification.**
All 109 Discount approved bindings matched production. The existing recorder
could structurally accept 105, including 96 available offers. Forty-five
additional legacy rows are structurally recordable and remain outside the
approved writer. Discount and KIOR have no registered producer or proven
price identity series. KIOR's 11 offers lack canonical size and pack count.

The complete Discount Shopify source matched all 109 variants and reported
82 in-stock compare-at discounts. Production already showed 81 of those
selling prices. For 27 of those offers the quoted return would reach or
exceed the ordinary relative limit while staying below the absolute cap.
The independent native three-variant sample met HTTP 429 after proving
GBP at the cart endpoint. The probe stopped at Retry-After 60 with no
qualified native quote. The source compare-at price remains distinct from
a proven prior charged regular price. Retained evidence hashes are
`42c63a3f5535c332715fff6724877ae111874104dd6f4114ae3a9f581d35c5d2`
and `03840e7e7a0e0dc8821cc69f346cb39dc66e19cd58035a8444bbc17b0c93dfc5`.
The 15 December 00:12 UTC recheck matched the three exact production
bindings. The complete GBP catalogue again had 344 products and 1,001
variants with the same semantic fingerprint. The exact Ajax product
endpoint returned HTTP 429 with Retry-After 60. The probe stopped with
zero qualified quotes. Evidence SHA-256 is
`5bb2cb7cb748e34b4b2f5061e5aae392112b676925b3b38a14f554684cf2d508`.

**14 December 2026 natural eBay apply and publication.**
[Run 49418794453](https://github.com/SupplementScout/supplementscout/actions/runs/49418794453)
was created at 23:23:18 UTC for the 05:43 schedule and entered the runner
four seconds later on released main `93a9187767f87f757409e9725fbb108ee2760b12`.
It applied 223 of 322 approved bindings, including 221 unchanged offers
and two independently confirmed price changes. Read-only postflight found
223 freshness confirmations, two price-history rows and no stock, shipping,
URL or mapping changes. The independent no-op capture agreed with the
original semantic source and changed no executable or review membership.

Ninety-nine remained in review, comprising 67 identity conflicts, 28
source failures with HTTP 404, three shipping-policy holds and one
commercial change. The two matching native captures covered 14 HTTP 200
listings with only the out-of-stock blocker. Ten had no additional
identity warnings and nine of those were in stock in the baseline.
The exact stock qualifications and applicable aggregate holds are recorded
below.

Review Queue publication passed at 23:40 UTC with 16 cards created, 82
refreshed, eight superseded and ten resolved by source. It made 233
tracked queue and event writes and zero catalogue writes. No operation
targeted protected review 619. The exact refresh and publication artifacts
are `16822358388` and `16824666860`, with SHA-256 digests
`abb115daa731700c6ceaa548e77f1d587c52e87fc5431f2e21f1e678fb4b6f5d` and
`0d38af493e3c17030bb81d9da29a4e11d3d9e503347ea52f1268996dae5c2e14`.
The independent 23:36 UTC commercial read found 223 fresh and 92 expired
for eBay, compared with zero and 315 at 23:04 UTC. Across the 14 eligible
integrations, 2,937 were fresh and 1,826 expired out of 4,763 candidates.
It found no unknown delivery costs or unverified timestamps.

**15 December 2026 eBay availability evidence.** Both retained captures
contained 294 HTTP 200 exact listings with an explicit home-delivery status
and 28 HTTP 404 responses. Both showed 33 newly unavailable listings.
Twenty-four had additional identity concerns. Of the other nine, eight
showed only a stock transition with matching identity, price and delivery,
and one also changed price. The existing proportional policy, applied as a
comparison, held the aggregate on gross, net and product-family limits.
Existing eBay stock restrictions and HTTP 404 isolation continue to apply.
Evidence SHA-256 is
`e19f40627fc7915d8f8eafcfdb8a0dbd172c958c370d0128531187563eee0337`.
A bounded Browse bulk request returned HTTP 403. The exact one-item reads
continue to work under the existing access and request limits.
The 00:03 UTC read of the two executed price changes and the held mixed
change returned the exact three GBP items without `marketingPrice`.
A durable regular-price reference is still missing. Evidence SHA-256 is
`6c65c54dd48ff1bda86159cd0a46286d56ec42d755ede04bacf62a27c1fbd70c`.
[eBay Browse API](https://developer.ebay.com/api-docs/buy/api-browse.html)

[PR #683](https://github.com/SupplementScout/supplementscout/pull/683)
released exact head `598599fe1238a0aa02994ebd5b638c9324315d7a` at
`3145e4b6f69ea5a8681c8391245cff9d1bd90006`, with matching tree
`bd91c5a7a6c516a2ad09518374b7024dc8562669`. Its sole runtime change binds the
existing native home-delivery availability to the source fingerprint.
The retained two-capture check matched both new fingerprints across the
approved scope, and the executable and review isolation checks passed.
Evidence SHA-256 is
`9a64853ac2cd042283d0aae5d9b082d772d23063145607a954e91b36e3c995c3`.
All 272 focused tests and local Quick, Full and Guardian passed.
[PR Full](https://github.com/SupplementScout/supplementscout/actions/runs/49424776734)
and [main Full](https://github.com/SupplementScout/supplementscout/actions/runs/49425493586)
passed including Guardian and baseline. GitGuardian and Vercel Preview
passed. The independent integration job was skipped as configured for
the code-only diff. [Vercel Production](https://vercel.com/supplement-scout/supplementscout/GwccdBAJLmzGjQWDJ4kG9itS9yrT)
was READY and public HTTPS returned 200 for the site, robots and sitemap.
Production ledger 285, fingerprint
`9103ad40a9ca0a1d1b045f66fcecb2744054144e3dea28f9e5e809c5a897b44e`,
agrees with the repository and has no pending migration. The next natural
eBay run must verify the updated binding, independent postflight,
idempotency and Review Queue publication.

**KIOR source qualification.** The bounded 23:53 UTC catalogue capture
matched all 11 approved variants and found explicit availability on all 11
and six compare-at quotes. It found no explicit current package-count
evidence and approved canonical size and pack fields remain missing.
None of the 11 variants qualifies for durable observation recording.
Evidence SHA-256 is
`71bd5e31d8f928ff8c75fcd6798032e11bcdfefdbaff630354c4b8d77afb32c4`.

**15 December 2026 00:09 UTC commercial readback.** The released
Watchdog predicate counted 2,457 fresh and 2,306 expired offers among
4,763 commercial candidates. It found zero delivery-unknown or
unverified offers. The 480 expiries since 23:36 UTC were 325 Gladiator
and 155 H&B offers with no later natural refresh. Evidence SHA-256 is
`f35f45b4e8224fc1b323f47ab99ab0f1c4e0ffb664dddbcbca85b4ed43157312`.

**15 December 2026 00:57 UTC commercial expiry.** The protected read
found 1,349 fresh and 3,414 expired offers among 4,763 commercial
candidates in the 14 eligible integrations. It found zero unverified
offers and zero unknown delivery costs. PPLabs went from 1,108 fresh and
17 expired to zero fresh and 1,125 expired when the 24-hour threshold
elapsed. No later natural PPLabs run was present in Actions after
expiry. `PPLABS_REFRESH_ENABLED` remains true and #615 remains Draft.
The source and scheduled execution should be reconciled on the next
natural run. The read was zero-write. Evidence SHA-256 is
`e2bebe6d7c992bda096da72b967eeb78dc0401583ae6d0b781b6daf79d853cbf`.

The separate schedule observer still reports `live:false` in Vercel.
Its newest Production attempt `dpl_91YWnicEBinN8pWT4aZLRWh2iXtU`
remains ERROR. Its release and activation retain their existing separate
operational approval process. GitHub lists no public Actions incident
on 14 December. The repository's run creation evidence remains the
basis for the observed delivery shortfall.
[GitHub Status](https://www.githubstatus.com/)

**Next production evidence.** On 14 December GitHub created the eBay,
6 Pack and Whey Okay runs 1,060, 957 and 912 minutes after their configured
same-day UTC slots, respectively. eBay's runner started four seconds after
creation. The last confirmed PPLabs and 6 Pack evidence predates the
relevant fixes. Observe both next natural runs and the next
Watchdog-triggered queue fallback. The 23:18 UTC scheduled Worker proved
the empty approved-queue case. Capacity reuse still requires a natural,
eligible nonempty approved queue. These checks are separate from the
14-day production observation period.

**15 December 2026 01:01 UTC PPLabs read-only qualification.** The
released classifier used two complete native captures and the scoped
production validator read. It matched the current source fingerprint
from 00:18 UTC and partitioned all 1,339 approved bindings into 1,296
timestamp confirmations, two restock candidates and 41 holds. The
confirmations include 1,100 currently available offers. Segment A
qualified 663 timestamp confirmations and held eight offers.
Segment B qualified 633 timestamp confirmations and two restocks
and held 33 offers. The 41 holds consist of 24 missing variants and
17 affected by the stock aggregate guard. This is local classification
evidence. It ran zero execution-validator batches and created zero
registrations, approvals or offer writes. The next natural run
remains the authority for apply and Review Queue verification.
Evidence SHA-256 is
`7bf896e94cd08d3b589dc1840a34f6742df3a0ce5381d9c19db529f27b0223d8`.

**15 December 2026 01:03 UTC seasonal history coverage.** Among 4,763
commercial offers, 569 have a proven, in-stock GBP observation within
90 days and 538 have one that matches the current price, shipping, total
and confirmation timestamp. Coverage is confined to GYM HIGH
(31 of 47, with 31 matching), Fit House (168 of 168, with 148 matching)
and Jon's (370 of 374, with 359 matching). The remaining 11
integrations have zero eligible history in this screen, including all
219 H&B offers. H&B's installed producer still needs a natural run
to establish history. Reversal authority requires the existing
same-identity regular-price proof and a qualifying native event.
Evidence SHA-256 is
`1d68df5015d2020ca2196c418085edec740ec6a89f8f4781a9093e6eb6bae5aa`.

**15 December 2026 PPLabs seasonal qualification.** The complete 00:18 UTC
Shopify capture counted 1,085 products and 2,669 variants, with 1,315 of
1,339 approved bindings present as exact source pairs. The existing
missing-source and stock review controls remain the authority for the
next natural run. Among the matched in-stock variants, 45 had positive
compare-at examples and all 45 selling prices matched production. Seven
possible returns from ?39.99 to ?49.99 would exceed the 25% relative
limit while preserving delivery and the absolute cap. The validator
found zero matching proven regular-price anchors, including the
receipt-backed path. No seasonal execution qualifies from this sample.
Source and database evidence SHA-256 digests are
`8927be55c3fbc00ef13eba21edfee4109bf6c5909cd70150041d1bc02d1b7e40` and
`bf93aef9a483e0124af3e166df26f54f48746a10334443d8fab454141cd97e79`.

The 00:22 UTC production footprint matched all 1,339 approved bindings
among 1,345 physical offers and mappings. Six excluded offers stayed
outside scope. The existing recorder's structural rules could accept
1,333 approved rows; the recorder deduplicates daily confirmations per
identity and UTC date. The proposal reuses the mixed executor and
requires the same exact manifest, function fingerprints, approval locks
and producer publication restriction. Its isolated test verified
registration and deactivation while preserving offer, mapping and
history state. Wrong target, active controls, scope drift, permission
drift and replay failed closed. The existing H&B producer was preserved.
Footprint and isolated-test evidence SHA-256 are
`fedabb92c31d3589feb97f042d4a5c2ca48da292eecc29c32378c0d46c58194c` and
`9cd507d222042a3028d40a3e06d647557dc373f8ee71687c49ba343b358769d1`.

The local inactive proposal `20261215002400_enable_pplabs_scheduled_price_observations.sql` is
saved at `b3e06667f2661a3b0d02547ea226fe40db1e5128`. Its forward and rollback SHA-256 digests
are `ff3da99effe07d51e64deb7c5936e01729d0a254b2b208cc52a0e7506dc274bf`
and `af55c907b70506509bc78ba6a2c4c0b5d827b32454bf168364c6fb486afd9420`.
All 106 focused tests, Quick, Full and Project Guardian passed.
The natural PPLabs mixed path and Review Queue publication passed in
[run 49480779876](https://github.com/SupplementScout/supplementscout/actions/runs/49480779876).

**15 December 2026 PPLabs observation registration and application.**
The owner approved the code at `e5a80d5ee22c829bcea033d6334da425bff6c48e`.
PR #690 squash merged to `a14ee1b55d6af0b98a2c9fc8d788eff9a203f0ad`
with the reviewed tree `efcda27d4c5d5440fcd10ff3795114a3202bb9b7`.
Main Full, Project Guardian and Baseline Validation passed. Vercel
Production was READY at the released commit.
[PR #690](https://github.com/SupplementScout/supplementscout/pull/690),
[main Full and Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49501274086),
and [Vercel Production](https://vercel.com/supplement-scout/supplementscout/4DKVfs5vhGHi1ZvykGh1NMWiZFYR).

The owner separately approved the exact migration and one rollback-only
rehearsal. The protected preflight matched the 285-entry ledger, the one
selected SQL file, all 1,339 source bindings and all six exclusions.
Function lineage and grants matched and there were zero sealed control
blockers. The existing capacity check measured 123.71 IOPS, 4.58 MB/s,
2.66% I/O wait and zero queued device operations. The rehearsal passed
and independent readback confirmed ledger 285, no producer and no
advisory lock holder.

The protected applicator committed the single selected migration at
09:38 UTC using confirmation `7cfaeeb6a2b8ccfb`. Independent
postflight verified ledger 286 at
`ca92a7dd084888a3432967af7bff424be51e966b77a7b8a65366d1e42b76bcc4`,
the same catalogue counts, exact function hashes and grants, the same
1,339 bindings and six exclusions, and one enabled producer using
`standard-single-purchase-only` with `PUBLICATION_BLOCKED`. The
existing raw observation read permissions remain in force.
Receipt SHA-256 is `b367bc5b032426926e7609129920861d0b629c10093c6debd34525a45544f62e`.
[Production closeout receipt](evidence/PPLABS-PRICE-OBSERVATIONS-PRODUCTION-286-CLOSEOUT-2026-12-15.json).

Release the receipt-bound selector closeout and confirm zero pending
production migrations. Then verify daily observation records and publication
gating on a natural PPLabs run. Seasonal execution requires a qualifying
source event and a proven price series under the installed validators.

**15 December 2026 6 Pack stock cross-check.** The storefront and
Store API independently agreed that all five held variants in the
largest retained family (4709) remained out of stock at ?19.99. This
confirms that the existing out-of-stock aggregate guard protects a
genuine wave. Two earlier simple-product disagreements were corrected
in #677. The five rows retain their original review status, and the
next natural #677 run must still prove apply, independent postflight,
idempotency and publication. Evidence SHA-256 is
`44f148b80f4d9c139432f51a7b19e12670c67679307387871bab076aa5982634`.

**15 December 2026 6 Pack validator snapshot candidate.**
[Draft PR #684](https://github.com/SupplementScout/supplementscout/pull/684)
has exact head `46dd90b0537303616eb1f6cf5f16d69efe972ef5` based on
`3145e4b6f69ea5a8681c8391245cff9d1bd90006`. Its four scheduled and
reviewed source reads use the existing validator role and a single
catalogue statement. In the protected production read, all 506 physical
offer states matched the retained baseline on IDs, price, delivery, stock,
URL and freshness at the baseline's timestamp precision. The 504 approved
bindings and the two historic withdrawals remained separate.
The live read and parity evidence digests are
`deb755fc33acb80fa2fe6a623ee5f7f99b73f8737e3194c8dfc5a2807f22478a` and
`daf7e30909206c708fc4dafbb91b5f9ef4ade27248e83d9b9717d3ac87f4af8d`.

All 358 focused tests, local Quick, Full, and Guardian passed.
[PR Full](https://github.com/SupplementScout/supplementscout/actions/runs/49431813971)
passed including baseline and Guardian. GitGuardian and Vercel Preview
passed. The configured integration job skipped on the PR.
The automatic approval review requires a separate exact owner approval
for Ready for Review, squash merge and Production deployment. The PR
remains Draft. Its qualification used base `3145e4b6f69ea5a8681c8391245cff9d1bd90006`.
The later Whey-only release does not touch its four files.
The next natural run must prove apply, independent postflight,
idempotency and Review Queue publication.

**Schedule delivery and onboarding capacity.** The 14 December UTC
configuration has 65 slots across the in-scope retailer workflows,
Review Queue Worker and Watchdog. GitHub created 12 matching scheduled
runs on that date, including two Worker runs against 48 configured
slots. All 12 reached a terminal state. Count differences do not
identify the original intended occurrence of an individual run.
The two-day sample contained 28 created runs and zero cancellations.
Eighteen first-attempt completed runs in the shared writer group
reported 130.82 aggregate elapsed minutes, with a 27.87-minute maximum.
This measures created run durations and excludes missing deliveries.
The writer group can retain up to 100 pending runs. The offline
100-retailer rehearsal proves plan isolation within its fixture.
Production throughput at that scale still needs observation.
Evidence SHA-256 is
`562d665593d5d7c68f5d3114b523ca69b565625052447dfb776efd54e84a7b5a`.
[GitHub concurrency](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency)

**15 December 2026 01:16 UTC schedule delivery evidence.** GitHub Actions is
enabled, all 12 inspected workflows are active, and the cron and timezone
definitions stayed unchanged across the 14 December sample. Every created
run started its first non-skipped job within three to five seconds. Review
Queue Worker `355214106` created two scheduled runs 17 hours, 43 minutes
apart. The active Discount Supplements and KIOR workflows created no
scheduled runs on that UTC date. The evidence localizes the observed
shortfall to the period before run creation. GitHub must correlate its
scheduler records to distinguish delayed from missing events.
The local support packet includes exact workflow and job IDs, UTC timings,
cron definitions and the documented freshness impact. SHA-256
`3832cc8035cf5208e73584cbc3dd61cc1e0645df08f187165cff366b7cbe4da7`.
External submission remains pending authorization.
[GitHub schedule behavior](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)

**Gladiator source read.** The 00:35 UTC complete native Shopify capture
matched the 603 approved parent and variant pairs, with 325 available
within policy and two catalogue-policy holds. No in-stock approved row
reported a compare-at discount. Evidence SHA-256 is
`ff467903b8d0d3ba9090500588b7146b720209b090081e719818a9c9d8df6591`.
The next natural update still supplies freshness and seasonal
verification.

**15 December 2026 Gladiator seasonal qualification.** The 04:31 UTC
Shopify read matched the same 603 exact variant bindings. Production
agreed with the registrar's approved manifest fingerprint
`f2e46baa948348ccd92535095ad6833ee2a4b3b7a11547335c580e7a1b07962a`.
There was no existing observation producer or identity series. Of 593
structurally recordable offers, 591 remain eligible to record after the
explicit formulation holds for 4111 and 4217. The native feed advertised
no eligible discount. Compared with production, 24 of 349 previously
available variants became unavailable with simultaneous price differences.
The wave covered ten families, including four concentrated families,
with zero restocks and 276 unavailable of 601 rows outside the formulation
holds. Existing mixed-change and stock rules still govern those rows.
Comparison SHA-256 is
`453b2271560e8789214702ce26d24e9627522bfe7795ce1a05755671a9ef1059`.

The candidate uses the shared Shopify quote reader, proof validator and
executor with the existing Gladiator registrar. The registered proof is
exact to its child batch and expires at the earlier of the parent expiry
and 15 minutes from capture. Isolated PostgreSQL accepted the 50% discount
and 100% return, rejected invalid history, replay, identity and permission
drift, and retained the previous observation data and publication flags
through rollback. Both formulation holds remained excluded. Evidence
SHA-256 is `ecd1ee1d73c46f4960b43a6961720a00339444af1cb0316201affd56e8fda0ea`.
All 64 focused tests, Quick, Full and the existing isolated registrar
suite passed. The historical test artifacts were restored.

The code is gated by the unregistered proposal
`20261215043000_enable_gladiator_seasonal_price_evidence.sql`.
Forward SHA-256 is
`5ba3ec6fb9ab7c99e63fc48d214753fc90a4cd3c1949cb5472602d1f8fd1267a`.
Rollback SHA-256 is
`8511ba004e02aaddcd58eefb6dd274f3522e032564c9f08a28df3e4ef057a603`.
The earlier ledger-285 projection is historical. Use the readback and
ledger-286 projection in the current checkpoint before any registration.
The inactive Whey Okay and Gladiator proposals both bind the current
recorder body. Whichever is installed second needs renewed function
lineage, an exact rollback and preflight against the first receipt.
Registration and protected execution retain their separate approvals.
The first natural confirmation and actual seasonal cycle remain pending.

### Code release sequence

The table records the qualified Draft heads at this checkpoint. For each
resynchronisation, use the latest successful checks and exact head on the linked
PR to bind the release decision. Keep a Draft until approval. After each squash
merge verify the released tree, main CI and Vercel Production before starting
the next dependent release.

| Order | PR | Recorded exact HEAD | Scope and dependency |
| --- | --- | --- | --- |
| Released | [#665](https://github.com/SupplementScout/supplementscout/pull/665) | `bf0a6075c47598cc56f6db1e1d3024376ffaf580` | Committed worker receipts and existing control-only recovery. |
| Released | [#661](https://github.com/SupplementScout/supplementscout/pull/661) | `8705d98b17e53f69f9239c0ac5fbffbd6e95f3a2` | PPLabs publication binding. Verify scheduled publication on a natural run. |
| Released | [#666](https://github.com/SupplementScout/supplementscout/pull/666) | `dbe8ccc4a1709ed8afd055ce608d668ee6fd9e30` | Selected migration preflight reader. SQL approval remains separate. |
| Released | [#660](https://github.com/SupplementScout/supplementscout/pull/660) | `d53c47256dd65b77bd0e78d17eec95715dd0b31d` | Capture-bound approval expiry before #655, #662 and #663. |
| Released | [#667](https://github.com/SupplementScout/supplementscout/pull/667) | `47562ee0d625c7be328098e7dd43079a2a225911` | Receipt-bound PPLabs ledger closeout at 280. |
| Released | [#655](https://github.com/SupplementScout/supplementscout/pull/655) | `971b9cb9fe6a278a0fc3941346faa72f11c67340` | Proportional stock checks, GYM HIGH seasonal evidence and Fit House idempotency. |
| Released | [#659](https://github.com/SupplementScout/supplementscout/pull/659) | `f27a1323ee7129e8d963e37f7bf75adb86c51c26` | Shared publisher code for pending-evidence refresh. SQL approval remains separate. |
| Released | [#656](https://github.com/SupplementScout/supplementscout/pull/656) | `a1d3287644c1c9c5540ca9866b12e75c2198c160` | Bounded eBay refresh and the 96-row offline onboarding rehearsal. The #659 publisher safeguards were preserved. |
| Released | [#664](https://github.com/SupplementScout/supplementscout/pull/664) | `9f942b871290cb51ad7e3878cd88804f10a6c486` | eBay exact restocks after #656. Require a natural run and independent production readback. |
| Released | [#658](https://github.com/SupplementScout/supplementscout/pull/658) | `c5c401bc241b019b4e45b5caf50055f66eff6be9` | Bounded 6 Pack prices and restocks. Require matching Store API evidence and a natural postflight. |
| Released | [#657](https://github.com/SupplementScout/supplementscout/pull/657) | `fa7df0c52a46660914cbdc1a4d410475057e6f5d` | Consolidated overnight code and publisher registration from all four reviewed scopes. |
| Released | [#669](https://github.com/SupplementScout/supplementscout/pull/669) | `86dac9e95c18581156d74e92691f0e640527c85b` | Receipt-bound publisher closeout at production ledger 281. |
| Released | [#670](https://github.com/SupplementScout/supplementscout/pull/670) | `b05d3cb45e4c073e244d11f331cd1d1c86e5bbba` | Selection of the existing H&B observation SQL as the sole production pending migration. |
| Released | [#671](https://github.com/SupplementScout/supplementscout/pull/671) | `6871166affda1e2acca83f4e8c482f62c59186aa` | Receipt-bound H&B observation closeout at production ledger 282. |
| Released | [#672](https://github.com/SupplementScout/supplementscout/pull/672) | `ae7f2f5b04861bbda67a5bbe85d39fff5bb1747b` | Selection of the existing H&B confirmed-price registration SQL. |
| Released | [#673](https://github.com/SupplementScout/supplementscout/pull/673) | `5d6cb4e7a3814a92898a3170aca95a43a7acf5b7` | Receipt-bound H&B confirmed-price closeout at production ledger 283. |
| Released | [#674](https://github.com/SupplementScout/supplementscout/pull/674) | `7875638f2225c485406bde71ed898f80691883b7` | Selection of the existing Fit House and Jon's seasonal validation SQL. |
| Released | [#675](https://github.com/SupplementScout/supplementscout/pull/675) | `eddd02d5b97f117c77dd01a7641e3b5a7715c8d6` | Receipt-bound seasonal closeout at production ledger 284. |
| Released | [#677](https://github.com/SupplementScout/supplementscout/pull/677) | `eec8f97cd0bc695077f862076d8de85edcec4b8c` | Exact WooCommerce availability and 6 Pack Review Queue source binding. Natural run verification pending. |
| Released | [#676](https://github.com/SupplementScout/supplementscout/pull/676) | `74a3172e0e9b6b602acb3dce916b795dca6c96b6` | H&B seasonal evidence on installed SQL. Natural seasonal execution pending. |
| Released | [#678](https://github.com/SupplementScout/supplementscout/pull/678) | `a03eb218dc80ac28a51372f29a0a2b83b01f213d` | Receipt-backed seasonal continuity. Exact migration applied once and independently verified at ledger 285. Repository closeout consumes this receipt. |
| Released | [#683](https://github.com/SupplementScout/supplementscout/pull/683) | `598599fe1238a0aa02994ebd5b638c9324315d7a` | eBay home-delivery status sealed to the existing source evidence. Verify next natural run. |
| Draft, exact owner release approval required | [#684](https://github.com/SupplementScout/supplementscout/pull/684) | `46dd90b0537303616eb1f6cf5f16d69efe972ef5` | 6 Pack source operations use the protected validator snapshot. Four files and zero migration changes. |
| Consolidated source | [#657](https://github.com/SupplementScout/supplementscout/pull/657) | `03a9e73f8ac0300837b6cb02376b8f712c573dc0` | H&B identity-proven observation and public-chart restrictions. |
| Superseded by #657 | [#662](https://github.com/SupplementScout/supplementscout/pull/662) | `7753d21f8b1c2214892449df6051e4428a784a20` | H&B confirmed-price registration and bounded approval expiry. |
| Superseded by #657 | [#663](https://github.com/SupplementScout/supplementscout/pull/663) | `341996c1981651e408b033211f6036689ec5c724` | Fit House and Jon's seasonal Shopify price proof and regular-price reversal. |
| Superseded by #657 | [#668](https://github.com/SupplementScout/supplementscout/pull/668) | `47eccf3cfd14ef730c0dbe6d806eb52c3deb9896` | Selection of the byte-identical publisher SQL and staging exclusion. |

Owner-approved #657 was squash merged at
`64e2b3249c25c1e939aa18307d21f1845b4363a6` from base
`6211a037a4f7db6029ee92a2bc90b52cf34d8199` with the identical reviewed tree
`3535c17ccc3012b87db09bed93055c469ce6062b`. Main
[Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49298932753),
[Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49298932758)
and [Baseline Validation](https://github.com/SupplementScout/supplementscout/actions/runs/49298932710)
passed. [Vercel Production](https://vercel.com/supplement-scout/supplementscout/CBZnxYtw1XonCkKTmtehfehkG5gb)
was READY for that SHA and the public HTTPS readback returned 200.
#662, #663 and #668 are retained as review evidence and must not be merged.
Owner-approved #669 was squash merged at
`f7be8d103ed779710c23af07065aa53587e912d2` with the reviewed tree
`9a482c23cae0748989bf5d76e5cc616567e68fee`. Main
[Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49304522410)
and [Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49304522459)
passed. [Vercel Production](https://vercel.com/supplement-scout/supplementscout/7ZvD7Hn8HnZQXdrv2284x9GWW8mn)
was READY for that SHA, and the public HTTPS readback returned 200.
The released verifier matched production ledger 281 and an empty pending list.
Owner-approved #670 was squash merged at
`5dab9e60477d01ddd2a393cb78ede5f7da3772db` with the reviewed tree
`82093f6eb04b4446fd56c8133a774a16677fc965`. Main
[Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49311389938),
[Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49311389850)
and [Baseline Validation](https://github.com/SupplementScout/supplementscout/actions/runs/49311389906)
passed. [Vercel Production](https://vercel.com/supplement-scout/supplementscout/HWF8VbKPvQ7SpCrbx1UVf9bRGDxu)
was READY for that SHA, and the public HTTPS readback returned 200.
Owner-approved #671 was squash merged at
`b395a6da415fad16bf196a77e5a2b95b6143c6e5` with the identical reviewed tree
`44a92681f7ca6dbcca8bd85e513e2e3ef13e009a`.
[Main Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49318216012)
and [main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49318215849)
passed at the exact released commit.
[Vercel Production](https://vercel.com/supplement-scout/supplementscout/A6vaQj7R9n6HBF4xAfTSxqdJzpAc)
was READY and the public HTTPS readback returned 200. The released verifier
matched production ledger 282 and an empty pending list.
Owner-approved #672 was squash merged at
`84d2c7f2a00332371a4c86b0e26dc8189fbe5720` with the identical reviewed tree
`35ff76e98ab1588b06b6bedc539f7d47a4dde3c4`.
[Main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49323949867),
[Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49323949783)
and [Baseline Validation](https://github.com/SupplementScout/supplementscout/actions/runs/49323949629)
passed at the exact released commit.
[Vercel Production](https://vercel.com/supplement-scout/supplementscout/8rC1zC5Grzc8kHJu4XK54r2JzRqg)
was READY and the public HTTPS readback returned 200. The separately approved
H&B migration is applied and independently verified.
Owner-approved #673 was squash merged at
`b9087ea502246c94affe0c3d01b05830b9ee6e01` with the identical reviewed tree
`4af8f1d9c7d9ddd8625b1514ee85a4b6f11f4a4b`.
[Main Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49331868170)
and [main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49331868226)
passed at the exact released commit.
[Vercel Production](https://vercel.com/supplement-scout/supplementscout/Aamivpa3ciGwoNzMp1oFs3136waC)
was READY and the public HTTPS readback returned 200. The released verifier
matched production ledger 283 and an empty pending list. The next decisions
at that checkpoint were the seasonal registration and separate SQL approval.
Owner-approved #674 was squash merged at
`2a2abb22473a1417941b663ee0060809e79e5b88` with the identical reviewed tree
`f3fb90871d31d8c6b9a8559e6e299045435055c1`.
[Main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49334784970),
[Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49334785269)
and [Baseline Validation](https://github.com/SupplementScout/supplementscout/actions/runs/49334784854)
passed at the released commit.
[Vercel Production](https://vercel.com/supplement-scout/supplementscout/4akxbzF8UUN61NTwVeUUWhhNFWFj)
was READY and the public HTTPS readback returned 200. The separately approved
seasonal migration was independently verified at 284.
Owner-approved #675 was squash merged at
`112fe715813842736623b73e3fc7acbf314d6dd4` with the identical reviewed tree
`6d4e8a536615ed3504077ad0bb3c7d734f8dd651`.
[Main Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49341581566)
and [main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49341581699)
passed at the exact released commit.
[Vercel Production](https://vercel.com/supplement-scout/supplementscout/2DeAw4Chih1mtoY4z4j4SeS9TRW9)
was READY for that commit and public HTTPS returned 200. The read-only
released verifier returned `CURRENT`, 284 entries, fingerprint
`27c8481dd5d196508928cd8aa4376ea0ad367035460f2d30d9a1272a62595287`
and an empty production pending list. The current release sequence and
migration qualification are recorded below.

The production repository binding now includes the publisher migration. The
existing publisher handles the preceding request schemas and can use the
registered pending-evidence refresh. Verify it on the next natural run.
The consolidated release retains the #655 stock reconciliation and #660
capture-bound approval. H&B registration sends its guarded ordinary proof
only with its ledger entry. Fit House and Jon's seasonal proof keeps its own
ledger and history gates. The shared classifier, reader and Fit House
fingerprints are bound to the combined source. The original Drafts serve as
review evidence for the consolidated candidate.

### Database decisions and completion criteria

The fresh production preflight before the apply used the exact sealed
predicate from the released #666 tree. It found zero conflicts and no active
plans or Review Queue executions. The existing resource gate passed with
approximately 2 IOPS and zero queued disk operations. The original validator SHA-256 was
`74e5aa0789b75d48923d4548d034c81d922b4d7cd8e5fbc1c6efa215ddba9af3`
with owner `postgres` and its original ACL. The owner separately approved
`20261213150000_enable_pplabs_confirmed_price_policy.sql` with this binding.

| Approval input | Exact value |
| --- | --- |
| Target | Production project `aftboxmrdgyhizicfsfu` |
| Forward SHA-256 | `2a9311d9dd155dfaadbbf224ba204dcc5f384bbf79cd328a2929ef8cd5a60600` |
| Rollback SHA-256 | `0bdf3611fff86d1b8c26143b14127b10edb48eda81e4a8bf7ee4ee1925b3b84d` |
| Selected applicator confirmation | `3508251b617e4e8f` |
| Pre-apply ledger, 279 entries | `5f7a70897e2704bfbd30d305d53297f65a53f495b42e51438f6861e52ba2a149` |
| Verified ledger, 280 entries | `994fcedc0dedac79f706662bc33b0f1acaf56fa02f69ca2eff7f4a2b8b0cf5e2` |

The selected applicator committed the migration once. Independent postflight
verified the ledger and identical row counts for all five catalogue tables.
A separate production read at 10:07:35 UTC verified the validator SHA-256
`673ffb56221b923c7e6570752bb72e82f69bb875abacd8179054c67e3d6d0b7f`,
the same OID, restricted ACL and security settings. The
[generated receipt](evidence/PPLABS-CONFIRMED-PRICE-PRODUCTION-280-CLOSEOUT-2026-12-14.json)
has SHA-256 `65b02e85f560a1d6f381fe531ad0e449fe75a7b86dbc97dbacbfc8b1aa9401ec`.
The #667 repository binding matches production at 280 entries. The released
read-only verifier found no pending migrations, and the 10:31 UTC read matched
the installed validator body and restricted permissions. Verify confirmed
prices and publication on a natural PPLabs run with the existing 09:17 and
21:17 UTC schedule.
H&B observation, H&B registration and the seasonal validator remain in
proposals. The verified PPLabs closeout at 280 precedes this sequence.

#### Separate publisher migration approval evidence

The #659 proposal is `20261213231000_refresh_unchanged_pending_review_evidence.sql`.
The production read at 11:30:40 UTC matched publisher OID 51979, owner
`postgres`, `SECURITY DEFINER` and an empty `search_path`. Only `postgres`
and `service_role` have EXECUTE. The read-only rehearsal used the exact
eight edits from each SQL file. All anchors matched and rollback reproduced
the live body. At capture there were zero active Review Queue requests and
zero active client I/O or lock waits.

| Approval input | Exact value |
| --- | --- |
| Production project | `aftboxmrdgyhizicfsfu` |
| Forward SQL SHA-256 | `d1e82ccd754202eee87f6aa4960af20788ee2e74c71a63d893ba9ab1be576be3` |
| Rollback SQL SHA-256 | `d69bc8eb1452156e924133a54297aeda639a9a4fe0df0ab170af1778899d80b3` |
| Live and restored publisher body SHA-256 | `10201cafd3bdd6ce21d5322751cd0c11a1f9efa3a7e8bfb186764ea7f04f980d` |
| Projected publisher body SHA-256 | `15d49ae60289ef02bbaeadaebd45a5ad129dd5601b028223ca990529ca3cee1d` |
| Current production ledger, 280 | `994fcedc0dedac79f706662bc33b0f1acaf56fa02f69ca2eff7f4a2b8b0cf5e2` |
| Projected ledger, 281 | `b28ce62d2d5e9f07625bfcb3159a7685d4486825a7dd5add86615bc2ecb8fd61` |

The #657 verifier found ledger 280 and selected only the publisher migration
with zero writes. The released SQL and staging exclusion match #668 exactly.
The 13:11 UTC production read matched the recorder, publisher, shared validator,
H&B, Fit House and Jon's registrar and shared approver bodies and ACLs. It found
219 H&B offers, 219 mappings, no H&B observation producer, zero active control
plans or execution requests and no active client I/O or lock waits at capture.

After the exact owner approval, the protected selected-migration applicator
ran one rollback-only rehearsal and committed the publisher once at 13:45 UTC.
The final capacity sample showed 4.56 IOPS, about 65.1 kB/s and zero queued
device operations. The execution window showed zero active parent plans,
Review Queue execution requests, client I/O or lock waits, and zero conflicting
advisory locks. The independent read-only postflight at 13:46 UTC verified
`POST_APPLY_VERIFIED / CLOSEOUT_REQUIRED`, ledger 281, one stored SQL statement
with the approved forward hash, and unchanged counts of products (1,602),
variants (4,861), retailer mappings (6,010), offers (6,010) and price history
(77,017). Publisher OID 51979, owner, restricted ACL and security settings
matched preflight. The installed publisher body matched the projected SHA
and the PPLabs confirmed-price validator remained byte-identical.
The [applicator receipt](evidence/PUBLISHER-PENDING-EVIDENCE-PRODUCTION-281-CLOSEOUT-2026-12-14.json)
has SHA-256 `22604fa42505faabf7edd7d8498614f41b4797dc15e92b60aaf246c8b48cde88`.
Released #669 consumed that receipt, moved the repository binding to 281
and removed the applied migration from production pending. The migration
must not be replayed.

#### Selected migration sequence

Production project `aftboxmrdgyhizicfsfu`. Close each applied selection against
its independent receipt before registering the next proposal. The publisher
is applied and closed out. The ledger binding orders identifiers
deterministically, so the H&B observations file can follow the earlier
publisher release even though its migration timestamp sorts before it.
The H&B registration owns the shared approval expiry change. The seasonal
migration and its rollback leave that shared function intact when the H&B
registration is in the ledger.

| Step | File | Forward SHA-256 | Rollback SHA-256 | Applicator confirmation | Ledger |
| --- | --- | --- | --- | --- | --- |
| Applied once and independently verified | `20261213231000_refresh_unchanged_pending_review_evidence.sql` | `d1e82ccd754202eee87f6aa4960af20788ee2e74c71a63d893ba9ab1be576be3` | `d69bc8eb1452156e924133a54297aeda639a9a4fe0df0ab170af1778899d80b3` | `cd8d89b293f02f58` | 280 → 281 |
| Applied once and independently verified | `20261213203000_enable_holland_barrett_price_observations.sql` | `7051a48e01c53c1a31de75616a621300412e3b7ac92524aead2ac4c989cc1554` | `6602bc0435dc7c7290c7cafb70023affca16f5617ce795bead4fa6b35bf2c42a` | `06a49709eed02fbe` | 281 → 282 |
| Applied once and independently verified | `20261214010000_allow_holland_barrett_confirmed_price_registration.sql` | `35a45b872082c7544efd6f9fcc370f3466489e37faefd3b0f85f268d2b91c4b8` | `137ecd3e5964f6dd5fceb8bd285f9c46daad038ffc05f8f07a4efcb5622c9bc8` | `8462c73407018553` | 282 → 283 |
| Applied once and independently verified | `20261214023000_validate_mixed_seasonal_price_evidence.sql` | `600865ef9789e3eddb64b4bdf30023a45b046f21649489388bd9c0cfe7c8ca8b` | `b39e27132d0e8d9e7cdeef8b6ea7d2b89c7fbc10bd15c2e17b0a1bc9a47fc5cd` | `2469d3830f75ab38` | 283 → 284 |

| Ledger count | Production ledger SHA-256 |
| --- | --- |
| 280 | `994fcedc0dedac79f706662bc33b0f1acaf56fa02f69ca2eff7f4a2b8b0cf5e2` |
| 281 | `b28ce62d2d5e9f07625bfcb3159a7685d4486825a7dd5add86615bc2ecb8fd61` |
| 282 | `db8f297d5f0c8040c9a1e744d1d5e042cac85f6b9910fa0f005d8c2a77eb4476` |
| 283 | `e9a25f88be5d1898b078863b50efe81d5383c684bdc5164b698a235eb5072959` |
| 284 | `27c8481dd5d196508928cd8aa4376ea0ad367035460f2d30d9a1272a62595287` |
| 285 | `9103ad40a9ca0a1d1b045f66fcecb2744054144e3dea28f9e5e809c5a897b44e` |

The #670 registration selected one byte-identical production file and
pinned its staging exclusion. The protected applicator selected only that
file against production ledger 281. The later proposal confirmations are
projected for one selection per release.
H&B registration and seasonal selection include `preflight_required: true`
and their SQL-owned blockers predicate. Renewal of every package requires the
released exact inventory, project identity, source and rollback hashes,
function bodies and permissions, execution and Review Queue state, current
resource capacity and the protected rehearsal approval required at execution.
For H&B observations, verify 219 exact bindings and an absent producer before
application. Its rollback disables the producer and preserves accrued price
history. The H&B registration and seasonal wrappers put their leading comments
inside the existing transaction envelope to satisfy the applicator. Their SQL
statements, scope and rollback behavior are identical to the source Drafts.
Every application and receipt-bound repository closeout needs its existing
separate approval. Each registration keeps a single production pending entry
with the exact forward SHA and pins its exclusion from staging. The released
283 closeout preceded the seasonal registration, exact code approval and
separate SQL approval. The protected seasonal application is complete.

- At 14:08 UTC, the production read matched all 219 H&B mapping and offer
  identities to the approved manifest
  `6c0ca5ee3bba035671ef587de2b9d08ae0a96402f1364e88e413b71f73cea3b8`.
  The exact binding digest was
  `75a686ef8ba2f277a4e49375a2b592371b09b109f9eadd4c8410ace32eedd152`.
  No H&B observation producer, active review request or writer lock was
  present. The import function matched its seal and the recorder was owned by
  and executable only by `postgres`. Forward projection yielded recorder
  SHA-256 `8a7cbf3b4b01b1ee0d210f76519749b944ae0a0c80298f3ad4069845b68b705b`.
  The exact rollback restores recorder SHA-256
  `d42128b2811fa8053df1402b7a09e6a9a4a269540c73ac9a76c789ec722d4200`,
  disables the producer and preserves accrued history. The existing
  anonymous raw `price_history` SELECT policy was verified separately.
  `PUBLICATION_BLOCKED` excludes these observations from the public chart
  readers alongside the separate Deals publication rules.
- At 14:45 UTC, the protected preflight reconfirmed all 219 bindings, no
  producer, the same function seals and permissions, and no execution or lock
  conflicts. The 65-second capacity sample passed at 3.28 IOPS with zero
  queued device operations. Under separate exact owner approval, the
  applicator completed one rollback-only rehearsal and one commit. Independent
  postflight verified `POST_APPLY_VERIFIED / CLOSEOUT_REQUIRED`, ledger 282,
  one approved SQL row, recorder OID 34900 with the expected body and ACL, and
  a single enabled H&B producer scoped to `approved-219`, standard single
  purchases and `public_use=blocked`. The existing anonymous SELECT policy
  remains in force on raw `price_history`. Products (1,602), variants (4,861),
  retailer mappings (6,010), offers (6,010) and price history (77,017) retained
  their counts. The [application receipt](evidence/HB-PRICE-OBSERVATIONS-PRODUCTION-282-CLOSEOUT-2026-12-14.json)
  has SHA-256 `6de3ce236d05665f7fd2978fdac23cb3ca32d428a9e1135af2f28c316fd2c34a`.
  Released #671 binds the repository to 282 with no production pending
  migration. The observations migration is complete.
- The 15:12 UTC production read renewed the 282 to 283 registration package
  against the released closeout. The candidate verifier selected one file
  and reported an empty sealed blockers list. The 219 approved H&B bindings
  matched the recorded digest. The existing producer remained blocked for
  publication and raw `price_history` retained its anonymous SELECT policy.
  There were zero active parent plans, Review Queue executions, conflicts,
  client I/O waits and lock waits. The read-only forward and rollback
  projection matched both live function bodies, preserved signature, owner,
  ACL and security settings and restored the original bodies byte for byte.
  The forward registrar SHA-256 is
  `869db775bf045d50f7e7320c02da06f468592ee6bfe9ceded16da0d241e86f83`.
  The forward approver SHA-256 is
  `88b616f35a0ce2c096ebd30726f848fbe6defb02a34607c791aab12f6dc49dc8`.
  The shared validator stayed at
  `673ffb56221b923c7e6570752bb72e82f69bb875abacd8179054c67e3d6d0b7f`.
  Child approval remains bound to the first capture window. Execution needs
  a fresh sealed check and current resource sample after the exact code
  release. The protected rehearsal and application require separate owner
  approval covering the exact selected migration.
- At 15:42 UTC the released #672 selector again matched all 219 H&B bindings,
  the blocked producer, exact function bodies and ACLs, and an empty sealed
  blocker list. The capacity sample at 15:41 UTC passed at 2.37 IOPS and zero
  queued disk operations. Under separate exact approval, the protected
  applicator ran one rollback-only rehearsal and committed once. Independent
  postflight returned `POST_APPLY_VERIFIED / CLOSEOUT_REQUIRED` at 283
  with one exact SQL statement, unchanged catalogue counts and the two
  expected installed function hashes. The two-capture proof, 15-minute
  expiry, `PUBLICATION_BLOCKED` and raw anonymous SELECT remained in force.
  The [application receipt](evidence/HB-CONFIRMED-PRICE-PRODUCTION-283-CLOSEOUT-2026-12-14.json)
  has SHA-256 `9903a061d43f2114ae9de8d6780ffbfcc79c4c681ae1a2a0596476bdc1fc0a90`.
  Released #673 consumes the receipt and empties the repository's production
  pending list at 283. The H&B registration migration is complete.
- The 16:15 UTC read renewed the seasonal package on the released 283
  closeout. The candidate selected exactly one file and the sealed predicate
  returned zero blockers, with no active parent plans, executions or writer
  locks. It matched both enabled exact observation producers, the Fit House
  and Jon's registrar lineage and existing ACLs. Read-only projections
  restored the shared validator and both registrars byte for byte on rollback.
  The forward shared validator SHA-256 is
  `6a3ab4ef08ad0d9af06d6490eb5a7dc285dd64f8b6fa50dd82c58cd0087f67b9`.
  Both directions preserve the installed H&B-linked approval expiry guard.
  H&B remains `PUBLICATION_BLOCKED`, and raw `price_history` retains the
  existing anonymous SELECT policy. The released #674 preflight reconfirmed
  those checks and zero conflicts immediately before both protected attempts.
  The 16:30 UTC resource sample passed at 113.75 IOPS and zero queued disk
  operations. One approved rollback-only rehearsal passed, followed by one
  approved commit. The independent 16:32 UTC postflight matched ledger 284,
  one statement with the approved SQL hash, all three expected installed
  function bodies and ACLs, the unchanged H&B-linked expiry and publication
  guards, and unchanged counts in all five catalogue tables. The
  [application receipt](evidence/SEASONAL-PRICE-VALIDATION-PRODUCTION-284-CLOSEOUT-2026-12-14.json)
  has SHA-256 `0e5806f7400d1679b4891e6f8009b338849402e4e71d7fdd3c5dbd70f6a99fc2`.
  Released #675 consumed the receipt and emptied the repository pending list
  at 284. Any later seasonal execution needs fresh exact source evidence.

### Overnight reconciliation and production verification

All 12 reviewed scopes from #655 through #666 are released. Ten shipped in
their own releases (#655–#661 and #664–#666). The verified #657 tree includes
the #662 H&B registration and #663 seasonal scopes as well as the #668 publisher
registration. The superseded candidates remain review evidence.

| Selected migration | Ledger transition | Applicator receipt |
| --- | --- | --- |
| Pending Review Queue evidence publisher | 280 → 281 | [Receipt and repository closeout](evidence/PUBLISHER-PENDING-EVIDENCE-PRODUCTION-281-CLOSEOUT-2026-12-14.json) |
| H&B observations | 281 → 282 | [Receipt and repository closeout](evidence/HB-PRICE-OBSERVATIONS-PRODUCTION-282-CLOSEOUT-2026-12-14.json) |
| H&B confirmed-price registration | 282 → 283 | [Receipt and repository closeout](evidence/HB-CONFIRMED-PRICE-PRODUCTION-283-CLOSEOUT-2026-12-14.json) |
| Fit House and Jon's seasonal price validation | 283 → 284 | [Receipt and repository closeout](evidence/SEASONAL-PRICE-VALIDATION-PRODUCTION-284-CLOSEOUT-2026-12-14.json) |

The 16:32 UTC read used the watchdog's 24-hour commercial predicate on the
14 eligible integrations. It found 2,782 fresh and 1,980 expired offers
among 4,762 commercial candidates, with zero unknown delivery costs and zero
unverified timestamps. The latest natural attempts below were read from
GitHub at 16:29 UTC. All precede the final registration release. Stage
results belong to each retailer's job, including those in shared workflows.

| Integration | Fresh | Expired | Latest natural attempt and observed result |
| --- | ---: | ---: | --- |
| GYM HIGH | 46 | 1 | [49150237578](https://github.com/SupplementScout/supplementscout/actions/runs/49150237578) apply, postflight and idempotency passed |
| Whey Okay | 0 | 658 | [49131236947](https://github.com/SupplementScout/supplementscout/actions/runs/49131236947) apply passed, postflight failed, idempotency skipped |
| Discount Supplements | 82 | 52 | [49171665730](https://github.com/SupplementScout/supplementscout/actions/runs/49171665730) apply, postflight and idempotency passed |
| Dolphin Fitness | 1 | 2 | [49157620692](https://github.com/SupplementScout/supplementscout/actions/runs/49157620692) apply, postflight and idempotency passed |
| Simply Supplements | 104 | 3 | [49155791473](https://github.com/SupplementScout/supplementscout/actions/runs/49155791473) apply, postflight, idempotency and publication passed |
| KIOR Health | 10 | 0 | [49176185439](https://github.com/SupplementScout/supplementscout/actions/runs/49176185439) apply, postflight and idempotency passed |
| Fit House | 153 | 15 | [49135704742](https://github.com/SupplementScout/supplementscout/actions/runs/49135704742) retailer apply, postflight, idempotency and publication passed |
| Jon's Supplements | 350 | 24 | [49153949168](https://github.com/SupplementScout/supplementscout/actions/runs/49153949168) apply, postflight, idempotency and publication passed |
| 6 Pack Supplements | 221 | 165 | [49142014134](https://github.com/SupplementScout/supplementscout/actions/runs/49142014134) apply passed, reporting postflight failed and idempotency skipped |
| eBay UK | 227 | 88 | [49158955376](https://github.com/SupplementScout/supplementscout/actions/runs/49158955376) apply, postflight and idempotency passed, publication job failed |
| 10 Reps | 0 | 865 | [49135704742](https://github.com/SupplementScout/supplementscout/actions/runs/49135704742) source dry-run failed with the retained HTTP 403 evidence |
| Gladiator Nutrition | 325 | 26 | [49181082241](https://github.com/SupplementScout/supplementscout/actions/runs/49181082241) apply, postflight, idempotency and publication passed |
| Holland & Barrett | 155 | 64 | [49181082241](https://github.com/SupplementScout/supplementscout/actions/runs/49181082241) apply, postflight, idempotency and publication passed under the earlier policy |
| PPLabs | 1,108 | 17 | [49188002494](https://github.com/SupplementScout/supplementscout/actions/runs/49188002494) apply, postflight and idempotency passed, publication failed |

The latest scheduled [Review Queue Worker](https://github.com/SupplementScout/supplementscout/actions/runs/49220528624)
failed during execution. Fit House receipt recovery for that run is complete.
The latest [watchdog-triggered fallback](https://github.com/SupplementScout/supplementscout/actions/runs/49238164133)
started but failed its read-only owner-decision audit before execution.
The last [watchdog](https://github.com/SupplementScout/supplementscout/actions/runs/49237659170)
was also non-green. The latest evidence still requires natural production
verification of the released worker, fallback, publisher and resource guard.

After closeout, verify natural PPLabs and eBay publication, 6 Pack and Whey
Okay postflight and idempotency on released code, and exact seasonal discounts
and reversals for Fit House and Jon's when those changes occur. H&B still
needs natural confirmed-price registration with its two-capture expiry and
publication block. 10 Reps depends on restoration of the permanent feed.
6 Pack and eBay still need durable regular-price evidence for seasonal
reversals. Ordinary GYM HIGH refresh passed and seasonal execution still
needs a qualifying natural case.

The closeout at 284 is released and verified. The Goal stays paused pending
an owner decision to resume implementation. Completed operations and the
Fit House recovery stay closed.

Isolated PostgreSQL verified the four forward transitions and reverse rollbacks
from ledger 280 with fresh function definitions and synthetic catalogue rows.
It preserved function ACLs, ownership and identities, rejected active execution
conflicts, kept the H&B approval expiry during the seasonal rollback and
preserved catalogue row counts. The existing isolated publisher and
confirmed-price regressions also passed. Protected historical replay inputs
were excluded from this qualification.

### Remaining implementation and verification priorities

On 14 December the next [natural Whey Okay run](https://github.com/SupplementScout/supplementscout/actions/runs/49348198488)
was created at 17:28:54 UTC for the existing 02:17 UTC schedule. Routing and
the retailer job started within 16 seconds of creation. Apply and independent
postflight matched 575 freshness confirmations in the approved 589 scope,
with 14 held rows and zero price, stock or history deltas. Fresh-source
idempotency proposed zero commercial changes. Publication passed and
refreshed 14 existing review rows with zero catalogue writes. The independent
17:37 UTC production check found 475 fresh and 183 expired commercial
offers. The successful execution verifies the #655 postflight correction.
Reliable schedule delivery remains open.

The existing authenticated 10 Reps CSV returned HTTP 403 in a read-only
check at 17:35 UTC. The earlier worker fallback's only system failure was
the already recovered Fit House request. The natural worker passed at
23:18 UTC with zero active executions and zero writes. Natural fallback
and worker capacity sampling with eligible requests remain unverified.

The released ledger enables the common bounded ordinary-price policy for
all 14 eligible profiles. PPLabs retains its stricter registrar ceiling.
The mixed-batch seasonal path is installed for Fit House and Jon's. GYM HIGH
has the released atomic seasonal path. Each requires fresh matching captures,
durable exact regular-price evidence, and the applicable stock, delivery,
identity and price guards. Large discounts and returns to regular prices for
the other profiles need source and history qualification before their existing
executors can use seasonal proof. Eligible ordinary discounts already within
the common rule continue to use that rule.

| Integration | Ordinary automatic price path | Seasonal discount and regular-price return | Stock and source priority | Latest verified scheduled retailer run (UTC) | Fresh / expired (16 December, 08:58 UTC) |
| --- | --- | --- | --- | --- | --- |
| GYM HIGH | Atomic path released. The latest natural postflight verified 65 timestamps with zero price changes. | Atomic seasonal evidence path released. The four observed discounts were outside approved bindings. An eligible event remains pending. | One identity hold published. Hosted fresh-source idempotency failed with `SOURCE_HTTP_ERROR`. Independent fresh read-only capture matched all 65. Reverify the hosted step. | 12-16 00:16, partial verification, [run 49681744315](https://github.com/SupplementScout/supplementscout/actions/runs/49681744315) | 46 / 1 |
| Whey Okay | Latest natural run committed 575 confirmations. Independent postflight passed and Review Queue refreshed 14 cards. The hosted job hit a history-count mismatch after commit. | Ledger 288 producer verified with 341 daily observations and public use blocked. An exact seasonal price transition remains pending. | Four aggregate stock holds and ten missing variants remain protected. The receipt fix awaits release and hosted idempotency verification. | 12-16 13:29, committed, [run 49808028529](https://github.com/SupplementScout/supplementscout/actions/runs/49808028529) | 475 / 183 |
| Discount Supplements | Mixed path released. 91 confirmations verified through postflight and zero-write idempotency. | 105 structurally eligible bindings. Exact quotes still returned HTTP 429. Twenty-seven quoted reversals require durable regular-price evidence beyond the ordinary limit. | 15 new OOS rows and three identity conflicts held and published. No stock changes entered the catalogue. | 12-16 02:40, PASS_WITH_REVIEW, [run 49703524685](https://github.com/SupplementScout/supplementscout/actions/runs/49703524685) | 81 / 53 |
| Dolphin Fitness | Mixed path released for one exact writer binding. Postflight and zero-write idempotency passed. | Native quotes and durable anchors for the approved offer still need qualification. | One approved in-stock confirmation. Two expired legacy offers remain outside the writer. | 12-16 01:24, PASS, [run 49692467436](https://github.com/SupplementScout/supplementscout/actions/runs/49692467436) | 1 / 2 |
| Simply Supplements | Mixed path released. Natural postflight, idempotency and Review Queue passed for the latest 114 confirmations. | Zero of 120 meet canonical size and pack requirements. Qualify native quotes and approved packaging before selecting the dormant producer. | An earlier natural restock is verified. The latest run changed no stock and held six offers. | 12-16 01:01, PASS, [run 49688868521](https://github.com/SupplementScout/supplementscout/actions/runs/49688868521) | 105 / 3 |
| KIOR Health | Mixed path released. The latest 11 confirmations, postflight and zero-write idempotency verified. | Six compare-at quotes observed. All 11 variants lack canonical size and pack counts needed by the observation contract. | The eleventh confirmed offer was already unavailable. Await a qualifying transition. | 12-16 03:06, PASS, [run 49707115551](https://github.com/SupplementScout/supplementscout/actions/runs/49707115551) | 10 / 0 |
| Fit House | Mixed path released. Natural postflight and zero-write idempotency verified for 262 confirmations and 238 daily observations. | Mixed proof and ledger 285 continuity are active. An exact natural discount or return remains pending. | 22 held rows remain protected. Review Queue publication passed. The control-only recovery remains closed. | 12-16 13:45, lane PASS, [run 49811198089](https://github.com/SupplementScout/supplementscout/actions/runs/49811198089) | 153 / 15 |
| Jon's Supplements | Mixed path released. 457 exact timestamps, 454 daily observations, postflight and zero-write idempotency verified. | Mixed proof and ledger 285 continuity are active. An exact natural discount or return remains pending. | Three actual restocks verified. Review Queue protected 49 held rows and resolved four previous cards from source. | 12-16 00:47, PASS, [run 49686651977](https://github.com/SupplementScout/supplementscout/actions/runs/49686651977) | 347 / 30 |
| 6 Pack Supplements | Earlier atomic price changes verified. Latest natural postflight, zero-write idempotency and publication verified for 334 confirmations. | Scheduled producer naturally verified at ledger 289 with 248 daily observations and public use blocked. Await a qualifying seasonal event. | 170 held and published for review, including all 123 expired public candidates. No stock transition qualified in this run. | 12-16 14:22, PASS, [run 49818753207](https://github.com/SupplementScout/supplementscout/actions/runs/49818753207) | 268 / 123 |
| eBay UK | Natural execution verified 223 offers, including one price and one history row. Postflight, zero-write idempotency and publication passed. | Native offers still lack a usable marketing reference and historical pair. Producer remains disabled. | Exact restocks supported. #693 naturally verified eight availability-only holds published to policy review with zero execution requests. 28 HTTP 404 offers isolated. | 12-16 01:31, PASS, [run 49693508680](https://github.com/SupplementScout/supplementscout/actions/runs/49693508680) | 224 / 92 |
| 10 Reps | Mixed path released. The permanent authenticated feed remains externally blocked. | Qualify source and history once James supplies a working permanent feed. | Last natural source read returned HTTP 403 before any write. The external endpoint will not be re-probed without new retailer evidence. | 12-15 22:11, external HTTP 403, [run 49660171715](https://github.com/SupplementScout/supplementscout/actions/runs/49660171715) | 0 / 865 |
| Gladiator Nutrition | Mixed path released. Latest 577 confirmations, independent postflight, idempotency and publication passed. | Ledger 287 producer verified with 567 proven daily observations, all publication blocked. Await an eligible seasonal event. | The 24 mixed holds and both formulation exclusions were preserved. The 12-offer staging trial closed with successful postflight, isolation and idempotency. Watchdog correlated the existing production profile with its natural run. | 12-16 03:45, lane PASS, [run 49712657609](https://github.com/SupplementScout/supplementscout/actions/runs/49712657609) | 325 / 26 |
| Holland & Barrett | Prior natural execution verified 35 two-capture prices. The latest apply stopped before writes at timestamp binding. #699 is released and 189 expired offers await natural requalification. | Partnerize observation path active. Two £10-to-£20 returns lack independently proven durable anchors. | Review Queue publication passed separately for 30 current holds. `PUBLICATION_BLOCKED`, anonymous raw SELECT, identity and partial-source guards remain in force. | 12-16 03:45, apply FAIL before #699, [run 49712657609](https://github.com/SupplementScout/supplementscout/actions/runs/49712657609) | 0 / 219 |
| PPLabs | Natural verification after ledger 286 passed with 1,287 confirmations, three ordinary price changes, independent A before B and zero-write idempotency. | The producer recorded 1,278 proven daily and three price observations. Publication remains blocked. An eligible seasonal event remains pending. | Four restocks passed, 52 cases in review, six exclusions untouched and Review Queue sealing verified. Preserve the 09:17 and 21:17 UTC schedule. | 12-16 04:19, PASS, [run 49717253847](https://github.com/SupplementScout/supplementscout/actions/runs/49717253847) | 1100 / 31 |

The retained 6 Pack and eBay execution artifacts contain current commercial
observations. They contain no exact verified regular-price series for
seasonal execution. The 6 Pack scheduled observation producer is enabled at
ledger 289. Its first natural execution and an exact qualifying event remain
to be verified. For eBay, qualify the native regular-price evidence against
the current approved listing scope before proposing a producer change. The
eBay seasonal observation producer remains disabled.

1. Verify the first H&B cycle on #699 and remaining scheduled Worker
   delivery. The hosted Watchdog and its empty-approved-queue fallback
   passed their expected operational checks. Resource sampling during
   eligible fallback work remains pending. PPLabs after ledger 286 and
   Gladiator after ledger 287 passed their observation checks. Track run
   creation independently of runner and execution timing. Resolve only
   demonstrated defects. Do not repeat committed catalogue operations to
   prove delivery reliability.
2. Verify the first natural 6 Pack and Whey Okay producer cycles after
   the completed ledger 289 and 288 closeouts. Keep eBay and H&B seasonal cases
   subject to the exact regular-price evidence and existing safeguards.
3. Preserve the closed Gladiator staging sample and its independent
   postflight, zero-write idempotency and retailer isolation evidence. Retain
   the shared scheduler and monitoring verification, #656 preview and
   100-retailer test evidence. New partners remain outside this checkpoint.
4. Keep 10 Reps externally blocked until James supplies new permanent feed
   evidence. Validate the existing adapter against a complete current GBP
   export and exact approved bindings after source access is restored.

Implementation completion means the eligible ordinary price, seasonal and
stock paths are qualified, source and scheduling blockers are resolved or
bounded, and independent postflight, idempotency and queue handling are
demonstrated. The 14-day production observation period follows that milestone.
The implementation Goal is active. The platform has yet to meet the
observation entry criteria.

**14 December 2026 Fit House stock decision reconciliation.** After the
verified [#665](https://github.com/SupplementScout/supplementscout/pull/665)
release at `f277923f245294fe23cad6dcd1474fb1c072cf6b`, all 20 committed offer
states still matched the exact Fit House closeout package. The original
request `a73dbf51-85c7-483a-b707-86a0ba40c3cb` was FAILED at that checkpoint. On the
released code its idempotency preflight rejected 118 current OOS offers against
117 expected. The signed prior OOS decision for offer 1889 was dropped when
the current restock was counted. Source reconciliation also missed the
transient signed delta. The correction retains contiguous verified decisions
for the same offer, nets the result against the first verified before-state
and passes both signed components to source reconciliation. The approved
stable baseline of 104 and the existing evidence checks remain in force.

At 09:08:48 UTC, the existing planner at
`c31467b25d64d3847f3b2a63b8d28d85b3c16ae0` used a fresh complete native Shopify
snapshot of 231 products and 284 current approved database bindings. The two
historical exclusions remained excluded and all 20 committed terms matched.
Offer 1889 classified as `VERIFY_NO_CHANGE`, with zero commercial candidates
in the resulting executable classification. The guarded closeout still
requires the correction to be released, separate exact owner approval of
evidence `949d43f71b107cb75a59768b0cf1befae6963ade03982fe38830b14da4ed75bd`,
and a fresh protected recheck. No closeout or catalogue replay ran.

Before the releases, synchronised Draft heads with green Full CI and Project Guardian were
[#661](https://github.com/SupplementScout/supplementscout/pull/661)
`8705d98b17e53f69f9239c0ac5fbffbd6e95f3a2` and
[#666](https://github.com/SupplementScout/supplementscout/pull/666)
`fcaa991de8d1ba65c1c4b8e53cb2d7d6e354fed8`. The release queue and all other
Draft heads are recorded in the canonical checkpoint included in #661.
The Fit House closeout recorded above completed after #656 with separately
approved control authority and fresh source evidence.
The approved PPLabs allowlist precedes seasonal validation.
H&B registration accepts either the original proof or
the PPLabs-only proof and must precede #663 seasonal SQL. The seasonal SQL
recognises the shared expiry installed by H&B registration and preserves it.
The H&B observation recorder and pending-review publisher have independent
function lineage and their own application approvals.

**14 December 2026 receipt-backed seasonal continuity.** Fit House run
[`49354699442`](https://github.com/SupplementScout/supplementscout/actions/runs/49354699442)
left 19 exact offers with a proven earlier observation on the same UTC day.
All 19 matched the immediate before-state and current after-state of a
committed timestamp-only refresh. The bounded proposed predicate reproduced
all 19 matches in a production read-only query at 18:46 UTC. This verifies the
continuity check for those offers. Each future commercial change still needs
its own native quote, both fresh captures and the existing price guards.

The shared validator proposal checks continuity through the existing mixed
execution ledger. The runner uses the existing read-only validator and gets
only the matching receipt reference. Registration and approval verify that
reference against the same protected state. The rollback restores the two
previous function bodies. Normal exact-timestamp evidence, daily history
deduplication, publication restrictions and current role grants are preserved.
The proposal removes default grants on the new private helper. A local
regression fixture replicates the production defaults and verifies that only
the owner has direct execute access to the helper.
The runner stays on the installed contract until separate selected migration
registration, approval and receipt-bound closeout. Verify a qualifying price
change on a natural run after activation.

**14 December 2026 eBay seasonal source check.** At 18:52 UTC, two native
Browse reads agreed for six exact existing listings with previously confirmed
price changes. All returned GBP prices, verified listing continuity and
home-delivery availability. None returned a `marketingPrice` object in this
sample. The later restricted readback found 19 legacy history rows across
the six offers. All 19 lacked currency, availability and identity-series
evidence. All six current timestamps had a legacy row, but none was an
eligible anchor. The existing readback bound membership version 3 at 322
offers. It found 317 exact native matches, 310 of them in stock, and five
review-only legacy bindings. The snapshot counted 468 raw history rows and
zero daily confirmations. The disabled recorder contract still names the
older Exact-237 continuity scope. Qualify the current approved scope and a
genuine native seasonal price case before proposing any activation. Preserve
the configured publication block, the existing anonymous SELECT boundary
and applicable [API licence limits](https://developer.ebay.com/join/api-license-agreement).
Keep verified
ordinary prices on the existing path and qualify a genuine promotion before
enabling seasonal treatment for eBay.

**15 December 2026 eBay native price terms binding.** An independently
confirmed eBay price or restock could previously retain the same payable
price when the native reference price, discount, pricing treatment or
coupon availability changed. The existing Browse capture now binds those
terms by SHA-256 in its offer source fingerprint. The approval artifact keeps the digest and preserves the previous shape for sources
that do not report a promotion or coupon. Source terms drift retains the
affected offer for review using the existing price and restock controls.
The comparison uses the existing Browse requests and execution permissions.
[eBay Buy API requirements](https://developer.ebay.com/api-docs/buy/static/buy-requirements.html)

The 131-test eBay suite passed, including a stable promotion that
qualified an ordinary price change and a changed reference price that
held the same payable price for review. Coupon and restock regressions
passed. Quick and Full passed in an isolated artifact directory.
The first natural capture after release remains necessary to verify the
comparison. A valid regular-price anchor and separate observation
approval remain prerequisites for seasonal execution.

[PR #687](https://github.com/SupplementScout/supplementscout/pull/687)
was approved for code-only release at exact head
`70638be8196f21a34154594301984c2ac16bc413`.
[Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49467475324),
[Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49467475286)
and Vercel Preview passed. Full includes baseline validation. The
standalone baseline and Integration jobs are filtered for this scope.
The [GitGuardian rescan](https://github.com/SupplementScout/supplementscout/pull/687/checks?check_run_id=152283139351)
passed on the exact head after the first scan was interrupted.
The squash merge at `abb058a7e9babf996cec90984873207c52f597f7`
matches reviewed tree `6eb7171104978f68dc885f1e39ee5cdd5a1aade2`.
[Main Full CI](https://github.com/SupplementScout/supplementscout/actions/runs/49469093134)
and [main Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/49469093378)
passed. [Vercel Production](https://vercel.com/supplement-scout/supplementscout/FwEtopPzhkmtpy3cZgykJPSzGUEC)
is READY at the released commit. The home page, robots and sitemap each
returned HTTP 200. Production remains at ledger 285, fingerprint
`9103ad40a9ca0a1d1b045f66fcecb2744054144e3dea28f9e5e809c5a897b44e`,
with no pending migrations. PR #615 remains Draft and
`PPLABS_REFRESH_ENABLED=true`. The first natural eBay run on the new
source fingerprint is pending verification.

**15 December 2026 staging onboarding baseline.** The read-only staging
ledger guard rejected the repository's 120-entry binding. It accepted the
exact 121-entry binding after including
`20261209120000_project_reviewed_v3_existing_physical_size`, which is
already recorded in the [11 December selector evidence](evidence/PPLABS-EXACT-REGISTRATION-2026-12-11-SELECTOR.json).
The resulting staging fingerprint is
`9333b901bb0ad6799cef3b89bc17d49086738fc9181e6e6cd7cee0148788da6c`.
The installed SQL and the private function body match the historical
hashes, and direct execute permission remains owner-only. The local
closeout admits this already applied entry in the staging selector and
excludes it from production. The three staging pending migrations are
unchanged. No SQL was applied. The next onboarding check is a protected
read-only Gladiator staging run on the existing 46-offer scope with fresh
source evidence. The retained 04:31 UTC source capture matched all 46
exact staged product and variant identifiers, of which 33 were available.
This overlap check did not execute the staging validator. Any staging
write still requires the existing approval.

The owner resumed the stabilisation checkpoint at 12:43 UTC and approved
#684 at exact head `bd0d5107636dc6d48fba60de94f09c5728951ac7`. It was
squash merged as `c5fe724eabcf7bcfe8b3b23a47a062fa9117f7c5` with
the reviewed tree `66da1b38b62e28bd31e05be92849c823ff569679`.
[PR Full](https://github.com/SupplementScout/supplementscout/actions/runs/49539302354)
and [main Full](https://github.com/SupplementScout/supplementscout/actions/runs/49542918196)
passed, including Project Guardian and baseline validation. GitGuardian
and Preview passed. The
[production deployment](https://vercel.com/supplement-scout/supplementscout/4BCzU8Kcotj9BwNJ8PdTGU9vqk6w)
is READY and the public home, robots and sitemap returned HTTP 200.
The [GYM HIGH push source monitor](https://github.com/SupplementScout/supplementscout/actions/runs/49542918290)
passed. Production matches all 286 ledger entries and has no pending
migrations. The latest visible natural 6 Pack refresh still predates
#677. The first natural run on the protected snapshot remains due.

The #688 candidate reconciles the same staging history against this
released base. Fresh readback matches 121 staging and 286 production
version/name pairs, with no extra or missing entries in either scope.
The private staging function still has its exact installed body
`e14b76c7ddeaa5d55f1c0acd29bf97368ee558af056890f80900aa48a5f61453`
and owner-only execute ACL. The restored forward file SHA-256 is
`45479a59b91d9f0830f90dd4c551e69071bb6c595d2484e9430bd2f5db0e6afd`.
The restored rollback file SHA-256 is
`b32c5c5097b3316f51d0686b93a7c9d03f516bded415057b10dd1aba27dfc4b4`.
Both environments exclude this file from pending application. Staging
retains the existing three separate pending files. The next real
qualification is the 46-offer Gladiator staging profile. Begin with the
protected dry run. Bind the exact fresh output before requesting the
separate staging apply decision. Keep the existing shared schedule and
monitoring evidence distinct from the staging execution receipt.

The owner requested the next checkpoint after 24 hours, on 16 December
at 12:43 Europe/London. Preserve the existing 10 Reps external block and
leave the three future partners outside this work.

**15 December 2026 natural Gladiator production refresh.**
[Scheduled run 49469238641](https://github.com/SupplementScout/supplementscout/actions/runs/49469238641)
on `abb058a7e9babf996cec90984873207c52f597f7` applied 29 batches
and confirmed freshness for 577 offers. Independent postflight found 577
timestamp changes and zero changes to prices, availability, shipping,
offer URLs, mapping URLs or price history. Twenty-four offers remained
held by MASS_OOS and two by catalogue policy. Among the 601 classified
offers, total unavailability rose from 252 to 276. The 24 changes hit
the four-offer gross threshold and the 35% total-unavailability cap.
The net increase of 3.99 percentage points stayed below the five-point
cap. The two formulation holds stay excluded. The next stock qualification
must account for such exclusions and verify whether the price and stock
changes on the 24 exact variants are independently eligible. The fresh-capture idempotency
check passed with zero write attempts and zero approvals. The Review Queue
source binding passed. Automatic publication refreshed 26 existing review
entries with 53 control writes and zero catalogue writes. The retained postflight logical hash
is `6fc088402bee95fe41c428c89ce6cea82bb2cdba9e93519dc588ae6798be5a7e`.
[Run artifact](https://github.com/SupplementScout/supplementscout/actions/runs/49469238641/artifacts/16846676653)

**15 December 2026 natural H&B production refresh.** The same scheduled
run applied 187 offers in 10 batches. Independent postflight verified 35
two-capture price changes, 152 unchanged confirmations, 35 history rows and
zero stock changes. Idempotency passed with zero writes. Both native
£10-to-£20 regular-price returns (offers 4502 and 4512) stayed in review
as `HARD_PRICE_ANOMALY`. Seasonal history qualified zero of the two
witnesses. The review publisher created four entries, refreshed 28,
superseded one and resolved 35 by source, with 137 control writes and zero
catalogue writes. This verifies ordinary price execution. Seasonal
qualification remains open and public chart and Deals restrictions continue.
[H&B artifact](https://github.com/SupplementScout/supplementscout/actions/runs/49469238641/artifacts/16846197619)
[Review Queue artifact](https://github.com/SupplementScout/supplementscout/actions/runs/49469238641/artifacts/16846554083)

**14 December 2026 mixed seasonal prices — Fit House and Jon's candidate.**
The shared refresh uses native Shopify GBP quotes and the existing durable
price observations for exact seasonal discounts and returns. Two identical
captures bind the variant, SKU, price, availability and delivery. SQL checks
the exact offer, immutable history series, variant and pack before registration.
Child approval expires within 15 minutes of the first capture. The existing
catalogue, stock and absolute price guards apply. Both profiles use the same
source proof, history validator and approval deadline.

Local tests qualified a half-price discount and the corresponding 100% price
increase back to regular price. Quote drift, a missing price anchor, a changed
pack, foreign currency and expired evidence were rejected. The full proposal
and rollback also ran against the retained native PostgreSQL schema and
preserved all function grants. The H&B rehearsal still refreshed 158 offers
and held 61 under the installed policy. Production has 167 current proven
Fit House anchors across 167 eligible in-stock exact variants and 360 Jon's
anchors across 374. A sampled Jon's variant matched its stored £29.99 and the
native £39.99 comparison price. These checks measure available history and
source support. A seasonal change still requires its own fresh exact evidence.

The SQL stays in proposals. Use the exact forward and rollback hashes in the
selected migration sequence above.
Version `20261214023000_validate_mixed_seasonal_price_evidence` must be approved and recorded separately before
the profile can execute a seasonal change. Apply pending price proposals in
their existing ledger order. The production migration inventory remains at
the currently released baseline.

## 13â€“14 December autonomous operations checkpoint

1. **Commercial safeguards â€” release candidate.** Combine the qualified GYM HIGH
   seasonal path and automated proportional stock guard in one review. Ordinary
   eBay and GYM HIGH prices are already released in
   [#654](https://github.com/SupplementScout/supplementscout/pull/654) at
   `4592984e4d04d55476b62d431b249fdb97567a74`. Natural eBay run
   [49158955376](https://github.com/SupplementScout/supplementscout/actions/runs/49158955376)
   verified 227 refreshes including nine prices, with fresh idempotency.
   GYM HIGH awaits a natural confirmed-price case. Seasonal mixed-batch execution
   remains gated by validator lineage and qualified observations. The H&B producer
   proposal [#657](https://github.com/SupplementScout/supplementscout/pull/657)
   and the bounded 6 Pack price wave [#658](https://github.com/SupplementScout/supplementscout/pull/658)
   await review. The permanent 10 Reps source returns HTTP 403.
2. **Reliability â€” natural evidence pending.** Read the PPLabs 21:17 UTC
   scheduled execution, the first natural eBay and GYM HIGH pricing runs and any
   Review Queue fallback. Verify postflight and idempotency from retained
   artifacts. PPLabs migration 20261213150000 remains pending [#652](https://github.com/SupplementScout/supplementscout/pull/652)
   with separate owner approval and a clear control queue required before apply.
   Whey Okay run [49131236947](https://github.com/SupplementScout/supplementscout/actions/runs/49131236947)
   committed 575 confirmations. Its report counted four stock changes held in
   review. The corrected deltas come from the sealed executable plans. The
   retained postflight and independent production readback agree on 575 refreshes,
   14 held rows and zero stock or price changes.
3. **Resource cost â€” bounded read-back.** Measure technical approval and
   execution growth using existing metadata and retained receipts. Keep
   approval and replay checks authoritative. Draft [#656](https://github.com/SupplementScout/supplementscout/pull/656)
   reuses eBay metadata and role connections and isolates a protected decision
   before Review Queue publication. The existing resource guard deferred one
   approved Fit House request with zero writes in
   [49145099337](https://github.com/SupplementScout/supplementscout/actions/runs/49145099337).
4. **Onboarding â€” offline rehearsal complete.** The existing
   [retailer onboarding runbook](../retailer-onboarding-runbook.md) is extended
   in #656. The 96-record rehearsal verified 26 existing and 70 new candidates
   and two dependency-safe plan previews of 50 and 46 rows.

**13 December 2026 durable seasonal prices â€” local execution candidate.**
The existing 90-day price history qualifier now feeds the guarded GYM HIGH
atomic path for exact priced variants with native regular-price observations.
The first natural attempt requires two complete GBP captures and a matching
durable regular price. Approval expires with the first capture. Stock,
delivery, URL and mapping must agree. The existing Â£20 ceiling and stock
guards apply, and the normal receipt and postflight checks remain in use.
A half-price promotion can return to the identical observed regular price.
Only the sole price-percentage flag on an exact half-price anchor may qualify
via its immediate proven predecessor, and the recorder keeps that flag.
Live producer eligibility and exact release approval precede activation.
Live H&B and eBay receipts report `PRODUCER_DISABLED`. Only 114 of 219 H&B
offers pass the current recorder's structural checks. GYM HIGH has an active
producer and 50 of 66 structurally eligible offers.

Natural H&B run [49181082241](https://github.com/SupplementScout/supplementscout/actions/runs/49181082241)
held 37 price changes. Exact first-quote replay identified 23 regular-price
returns and 14 discounts with unchanged stock and delivery. The shared
refresh checks the existing durable history before spending a second capture
on a seasonal-only case. Matching fresh captures can bind qualifying history
for later review. Missing history or an unsuccessful optional capture keeps
the affected offers in review. The existing mixed-batch execution policy
continues to govern every offer.

The scheduled GYM HIGH candidate now holds exact in-stock rows with a price
change of at least Â£20 and unchanged delivery, mapping and URL before sealing
the executable artifact. It uses the existing manual Review Queue card for
each held offer. The executor retains the same ceiling for all remaining rows.
The offline replay of run [49150237578](https://github.com/SupplementScout/supplementscout/actions/runs/49150237578)
preserved 65 executable rows and one review. Adding one exact Â£20 anomaly to
that evidence yielded 64 executable rows and two reviews. A price and stock
change still hit the global guard. The sealed rows and review IDs stayed
identical on an independent build. The owner-approved manual scope stays exact.

**13 December 2026 proportional stock qualification â€” local candidate.**
The automated opt-in evaluates gross stock loss and family concentration even
when restocks offset net loss. The shared isolation path requires two matching
healthy captures and an exact manifest partition before independently releasing
stock. Explicitly absent variants stay in review. Their worst-case contribution
to gross, net and total OOS must fit the existing limits. New OOS transitions
in their families remain held. An invalid native availability value cannot
stand in for an explicit OOS observation or for a missing variant.
Existing profiles keep their policy values and exact Review Queue requests keep
their original guards. Offline replay covers all 14 approved scope sizes.
The retained PPLabs source has 1,321 exact observations and 18 absences,
including two previously available offers. Worst-case gross OOS is 11 against
the threshold of 12. Replaying the native capture through the current planner
selects six additional stock-only offers, with one new OOS in each of six
children and the installed child limit of three. Three related OOS offers and
all 18 absences remain held. Losing an exact mapped observation or its explicit
stock state in the second capture rejects the plan. A simulated reread after
applying the sealed plans to the offline state proposes zero commercial
changes and preserves all 21 review offers. The retained source is offline
evidence.

**14 December 2026 PPLabs natural refresh and Review Queue binding.**
[49188002494](https://github.com/SupplementScout/supplementscout/actions/runs/49188002494)
committed 1,310 offers with 15 price changes and four restocks. Segment A
passed independent postflight before Segment B registered. A fresh capture
proposed zero commercial changes, and independent production readback
confirmed 1,110 fresh commercial offers, up from 1,093. Eleven approved and
four excluded commercial offers remained stale. The run held 29 approved
rows for review and completed without widening the catalogue.
Review Queue publication rejected the archive because the profile expected
the local evidence directory name. The released code expects the exact
archive prefix used by the existing schedule. Run, attempt, repository,
commit, artifact digest and sealed scope checks continue to govern publication.
The failed publication has no receipt. Verify the released binding on the
next natural run.

**14 December 2026 Review Queue committed receipts.** Natural Worker run
[49220528624](https://github.com/SupplementScout/supplementscout/actions/runs/49220528624)
passed the bounded Supabase resource check and committed one Fit House
restock and 19 timestamp-only confirmations. The queue worker omitted the
committed-child evidence from its postflight report. The existing postflight
correctly rejected that report. An offline replay using the original before
and after snapshots and the consumed approval reconciled exactly 20 offers,
one stock change, zero commercial history changes and 20 daily observations.
The worker now passes the existing guarded receipts to the unchanged
postflight and requires fresh idempotency before marking a request executed.
The original request remains failed in the control ledger. The candidate
extends the existing control-only recovery to this precise missing-receipt
failure. An explicitly supplied owner-approved evidence digest binds the
original three artifacts, the consumed approval and all 20 planned offer
states. It reproduces the independent historical postflight and then
requires the existing live postflight and fresh source idempotency before
the control-only RPC. Candidate evidence for request
`a73dbf51-85c7-483a-b707-86a0ba40c3cb` has canonical JSON SHA-256
`949d43f71b107cb75a59768b0cf1befae6963ade03982fe38830b14da4ed75bd`.
The natural [fallback](https://github.com/SupplementScout/supplementscout/actions/runs/49238164133)
reached the owner audit and performed zero writes. PR #665 was released at
`f277923f245294fe23cad6dcd1474fb1c072cf6b`. Exact control closeout requires the
stock reconciliation correction and a separate owner decision backed by
current evidence.

**14 December 2026 eBay exact restocks.** The first scheduled attempt
can qualify a stock-only return for an existing listing with two matching
native Browse reads that both say `IN_STOCK` for home delivery. Both reads
verify the exact listing, GTIN, business seller, GBP price and delivery terms.
The existing atomic executor consumes the approval within the source freshness
window. Independent postflight checks one stock change and zero price history
changes per restock. A fresh read-only replay confirms the same listing and
requires no commercial update. The source and database regression tests
exercise failed deliveries, absent availability, commercial drift and replay.
The two retained reads of eight exact listings contained no qualified
restocks. One row also showed changed commercial terms. Production restock
verification remains pending a separate code release and a natural run.

**14 December 2026 H&B common confirmed-price registration — proposal.**
The installed 25% registration limit remains active. The candidate carries the
existing H&B two-capture proof through registration once the exact database
ledger entry is installed. The common limits remain strictly below £20 and
50%. The registrar compares the offer's price and stock with the bound state.
The existing child approval cannot outlive the first capture, and the executor
keeps its normal expiry check. Identity, shipping, stock, history, and the
219-offer manifest retain their existing validation.

In an isolated replay of the retained native PostgreSQL schema and source, the
installed path refreshed 158 of 219 offers. The proposal refreshed 186 and
retained 33 for review. SQL rejected a missing proof, a mismatched offer set
and an extended approval. Independent postflight, idempotency, replay
protection, Review Queue publication and SQL rollback were verified locally.
The later [scheduled H&B capture](https://github.com/SupplementScout/supplementscout/actions/runs/49181082241)
contains 35 holds within the common limits and two £10-to-£20 returns that
still require durable regular-price evidence.

Released #672 selected `20261214010000_allow_holland_barrett_confirmed_price_registration`
after the observation closeout. Its one approved application is independently
verified above. Observe the next natural run for fresh commercial source
qualification under the released policy.

**13 December 2026 eBay and GYM HIGH ordinary prices â€” code released.**
Both use the existing common price policy and guarded atomic executor. The
first natural schedule can qualify matching prices within the original
15-minute capture window, preserving stock, shipping and exact identity.
eBay checks exact listings through its native Browse adapter and reconciles
price and history counts. GYM HIGH audits its exact native catalogue again
when the existing aggregate price brakes require confirmation. The GYM HIGH
executor verifies the confirmed offer, mapping and history receipt before
the transaction commits. The original stock brakes and review scope still
apply. Production qualification follows a separately approved code release.
The released GYM HIGH baseline ran naturally in
[49150237578](https://github.com/SupplementScout/supplementscout/actions/runs/49150237578).
Postflight recorded 65 freshness confirmations, 49 daily price observations,
and zero price or stock changes. A separate database read matched all 65.
Fresh source idempotency kept offer 541 in identity review.

**14 December 2026 confirmed mixed-price approval expiry â€” local candidate.**
The shared mixed refresh, Jon's and Whey Okay validate ordinary prices against
the first capture's 15-minute window. The existing batch approvers now use the
earliest deadline from the source, sealed validation and requested approval.
Expired or mismatched evidence blocks registration before plan creation and is
checked again immediately before approving each confirmed-price child.
The existing SQL executor enforces the shorter approval. Freshness-only
children and separately approved contracts retain their current deadlines.
This Draft is synchronised with released #666 at
`670d50b4fb57c02f80e713abfff0aa7b7c14528b`. Release #660 before the dependent
Fit House stock correction in #655 and the shared proofs in #662 and #663.

**13 December 2026 6 Pack natural execution â€” independently reconciled.**
Scheduled run [49142014134](https://github.com/SupplementScout/supplementscout/actions/runs/49142014134)
ran with the reviewed PR #651 tree at `f709cf784fb0ccfabaf08c9012779930020b8852`
and committed 22 price updates and 269 timestamp-only confirmations. The database
postflight compared actual prices against zero because the execution report
omitted its expected deltas. The original independent database snapshot and
the sealed plans reconcile all 291 updates and 22 history rows. A fresh
read-only idempotency check proposed zero business changes and retained 213
review rows. [#653](https://github.com/SupplementScout/supplementscout/pull/653)
released the reporting fix at `bfc4ed8efc1aa6d3ce23dcb176609ca2f26e4755` with
passing main CI and Vercel Production `dpl_2BHLM5VJJ31hMMD1oVLEaPPmrMNG`.
The report uses the shared action contract and derives deltas from the same
validated plans. The natural execution was used exactly once.
PR #651 main checks passed and Vercel Production deployed as
`dpl_EjMdEDwpbpGrzs3V759DGyqJK4bu`. Before execution the 17:23 UTC read-only
capture isolated the same 213 offers and the validator accepted all 22 prices.

**13 December 2026 6 Pack independent restocks — Draft [#658](https://github.com/SupplementScout/supplementscout/pull/658).**
The retained run isolated 73 newly unavailable offers and one restock. Offer
`2174` was still out of stock in the database at 21:48 UTC. The bounded native
read at 21:55 UTC confirmed variant `28831` as available at the same GBP37.99
and GBP4.99 delivery, with the same approved product URL.
During a mass OOS alert, the existing bounded confirmation window can qualify
a stock-only restock after matching native page observations and verifying its
exact Store API membership. The executor binds the observation and original
expiry to the standard existing-offer plan. The remaining changes stay subject
to the same aggregate guards. The receipt-bound idempotency path verifies the
committed restock alongside other committed rows. The targeted live read did
not produce an executable batch or alter the production offer.

**13 December 2026 PPLabs price-policy preparation.**
[#652](https://github.com/SupplementScout/supplementscout/pull/652) merged as
`244947e0fb03b378152aaadff1711b944ea79ae2` with the reviewed tree. It registers
the existing reviewed SQL as production pending. The 279-entry production
ledger and staging exclusion leave the runtime confirmed-price profile inactive.
Apply and receipt-bound closeout require separate exact owner approval.
The existing PPLabs schedule and catalogue restrictions govern production.

**13 December 2026 shared commercial refresh calibration â€” CODE RELEASE VERIFIED.**
[#650](https://github.com/SupplementScout/supplementscout/pull/650) was released
as `422f5536e884a71d3613ae1fc45924b1eee819aa` with the approved tree, passing
main CI and Vercel Production deployment `dpl_BbMNGRMHeJ1CokmvUw3qDA9Q5CB9`.
Production ledger 279 matches the code and excludes the proposed PPLabs migration.
The release reuses the Review Queue worker for delayed schedule delivery and measures routine
queue capacity with the existing Supabase Metrics API. It binds eBay commercial
plans to their actual source row, applies proportional stock isolation only to
confirmed complete PPLabs captures and stages PPLabs ordinary price validation
behind the database ledger. The production schedule and writer roles are unchanged.

Read-only production validation qualified 13 PPLabs price changes and nine eBay
price changes. These observations have limited validity and confer no execution
approval. Historic H&B returns lack a durable verified regular-price anchor.
Seasonal execution and common price activation for 6 Pack, GYM HIGH and eBay
remain pending. No production recovery or migration was performed in this phase.

**13 December 2026 6 Pack independent prices â€” LOCAL QUALIFICATION.** The existing
WooCommerce reader and atomic executor can isolate ordinary, twice-observed price
changes during a stock hold. The Store API confirms GBP and variant membership.
The common price limits and existing independent aggregate and SQL checks still
apply. The sealed source row binds the proof and limits the existing approval
expiry. A retained scope backtest reconciles 269 confirmations, 22 independent
price changes and 213 held rows. Production activation awaits exact release approval.

**11 December 2026 PPLabs twice-daily activation preparation.** The manual
1,315-row freshness execution and replay are complete. The prepared 09:17 and
21:17 UTC workflow uses the shared guarded runner and keeps the repository gate
disabled. Exact release and activation remain separate owner decisions. [Activation evidence and recovery](PPLABS-SCHEDULE-ACTIVATION-2026-12-11.md)

**10 December 2026 owner-approved RPC production release - LIVE VERIFIED / receipt closeout in PR617:**
Approved6f441b92 passed exact-head GitHub Quality Gate48487528419,
Guardian48487528360, baseline48487528391 and GitGuardian; fresh isolated17.6
rehearsal/parity/rollback3/3 PASS. Existing applicator committed only20261210055351,
exact a62d8bcc SHA, at06:34:54.275-06:34:55.328UTC. Independent READ ONLY proves
ledger277/ac295e62, new33986229 body, same OID425638/security metadata and no index.
Current/page2/history/drift full JSON and Catalog Health are unchanged except as_of;
real Data API200 and unchanged app loaders pass. Authenticated admin SSR is not
tested without a local session; public200 and unauthenticated307/login pass.
Five catalogue counts are unchanged. Receipt consumes only this pending; staging
stays120/pending3. Owner's separate Nano-to-Micro intervention at06:16:29 is recorded;
initial balance46%/occupancy32% are owner observations, current metrics unavailable.
No statistics reset. Post-RPC counter baseline06:38:28.748010UTC; compare11/13December
at the same time per calls/workload, with no claim attributing all gains to RPC.
Final matching-code CI/merge receipts are bound to PR617. No index/699be97a,
business-data write, compute/Spend Cap/schedule change, dispatch or new cost.
[Release and immutable receipt](releases/disk-io-queue-20261210/README.md).

**10 December 2026 Disk I/O RPC release preparation - READY FOR OWNER APPROVAL / NOT EXECUTED:**
Independent branch release/disk-io-queue-20261210 starts at main35f7df4f;
verified63978fa1 remains untouched. Exactly one production-only pending migration
20261210055351 preserves the verified RPC body and adds target/body/security
guards; staging remains unchanged. Existing transactional applicator, receipt
and closeout remain mandatory. Full4680/quick1647, selector72, focused17.6 cases3,
read-only observation case1, Guardian and inventory PASS. Original performance
evidence is reused. No production write/DDL, push/PR/merge or infrastructure cost.
Index release is separate and BLOCKED pending measured headroom. No RA-002 or
other retailer scope changes. [Release packet](releases/disk-io-queue-20261210/README.md).

**8 December 2026 final H&B qualification consistency â€” MANUAL PRODUCTION RECOVERY VERIFIED / SCHEDULED RECOVERY PENDING:**
PR605 squashd6e36cb2873c1947577871568b2d5bfc66c51ed9 is Production READY
(dpl_CV6GwQXPPt9x67FPX42AHJvArGSq). Existing common qualification now intersects
the referenced H&B registration price policy; no duplicated limit or retailer-ID
branch. Native276/pending0, H&B85%/baseline4732, fingerprints, all other retailer
policies and security gates remain unchanged; ZERO new migrations. Full native
retained-source replay and local/PR/main gates PASS. One owner-authorized H&B
run48069566498 PASS:158 refreshed commercial offers (118 unchanged,40 prices),
61 held unchanged and published (28 new/33 refreshed review cards), DB postflight
and fresh-source idempotency PASS. Observed fresh total1997 to1956 includes199
unchanged6Pack offers ageing past24h; at a single clock the H&B gain is1798 to1956
(+158). That ageing is outside this task. This supersedes the earlier blocked
checkpoint below; historical evidence and PR603/604 remain intact. Scheduled
delivery, Phase A,10Reps and SEO remain outside scope; no further run dispatched.
Evidence: [qualification consistency](HB-QUALIFICATION-CONSISTENCY-2026-12-08.md).

**13 December 2026 H&B commercial price observations — review proposal.**
The existing recorder preserves exact evidence for commercial qualification.
Observations from a producer whose publication is blocked carry a publication
flag that the existing history readers exclude. Deals has its own release gate.
The anonymous read policy on the underlying price-history table permits
raw row reads. The separately approved production execution and receipt
are recorded in the selected migration sequence above.
The retained-source PostgreSQL replay reconciled 158 refreshed offers and
61 held offers in both paths. The 75 proven observations stayed excluded
from the chart and survived rollback of the exact recorder function.

**8 December 2026 owner-approved H&B source reliability â€” DEPLOYMENT VERIFIED / RECOVERY BLOCKED:**
PR603 squash55fca543878e227ae85a71e02b6f3f1e5ce67484 is Production READY
(dpl_756p37MgnFLuvHgiPf2tTHvKJSKd). Receipt-bound PRODUCTION276/pending0,
five exact SQL bodies/security, old275 compatibility and all14 profile contracts
are verified; STAGING120/pending3 is unchanged. H&B-only85%, baseline4732 and
the existing guarded partial/manual path are released. The sole authorized
run48042793993 passed source health (4394 rows), classification and common SQL
validation but registration correctly blocked28 price changes at or above the
preserved H&B25% limit. Approval/apply/idempotency did not run. Independent DB
readback: no business-data changes, ZERO recovered offers;33 existing-mechanism
quarantine cards published. Do not repeat dispatch or weaken price guards.
Next bounded decision: align existing H&B partial qualification with its stricter
native25% bound, without a new pipeline; another production run needs separate
authorization. Scheduled recovery remains pending. PR602, prior Fit/Gladiator
repairs, all other retailer policies, schedules, Phase A,10Reps and SEO remain
untouched. Evidence and the concrete remaining blocker:
[H&B source reliability](HB-SOURCE-RELIABILITY-2026-12-08.md).

**7 December 2026 P0 retailer reliability â€” owner-approved release verified:**
Status: **FIX VERIFIED â€” SCHEDULED RECOVERY PENDING**; incident remains OPEN.
PR602's exact approved HEAD `9e3d1252d9b81211d5775cd974047f26d2431149`
was normally squash-merged as `cc4041657efd6ff6f690f529d9715b7853e0b9d4`.
Full approved/released tree parity, successful PR/main gates, correct shopping
Production READY (`dpl_DVKj8xSV4UVHmEXwobaPwtJfZxhR`,18:32:27.734UTC)
and independent public200 readback establish deployed-code verification.
The three bounded shared fixes preserve all existing eligibility and approval
rules. Natural scheduled execution, DB postflight, idempotency, Review Queue
publication and freshness recovery are still pending; no manual data/control
write or workflow dispatch was performed. Separate read-only findings are late/
missing upstream GitHub schedule delivery, paused independent observer with a
failed Blob403 build preflight, and external10Reps source403. GitHub Support and
completion of the existing separately approved Phase A procedure are next steps,
not new systems. No RA-002/consolidation, schedule/permission/freshness change,
notification activation or additional production action is authorized. Preserve
PR600/601, every protected experiment and all unrelated scope. Evidence:
[7 December incident](RETAILER-RELIABILITY-INCIDENT-2026-12-07.md).

**5 December 2026 owner-approved single Gladiator manual refresh:**
PR595 is released as main ec6f04a941131f3eb00dfeb6aeecde186367130c,
with approved-tree parity, successful PR/main gates and shopping Production READY
(dpl_7tKdLMgMPNbdeXH7hFaCTkEZawgM). Its earlier pending-release wording below
is historical. The owner now explicitly approves enabling the existing guarded
manual APPLY path for Gladiator only, required tests/docs, guarded merge and
normal shopping deployment, followed by ONE full manual Gladiator workflow run.
This is the sole active retailer task. Reuse the current workflow, classifier,
registration, approver, executor, DB postflight and Review Queue publication;
retain genuine workflow_dispatch provenance and the global writer lock.
Other retailers' manual permissions, scheduled paths and all price/stock/identity
holds remain unchanged. No new executor, database migration, credential or
infrastructure change; Phase A/B and every other protected area stay untouched.
Local implementation is verified: focused194/194, quick1617 and full4645 PASS, with three existing archive skips; build/Guardian PASS. No new test files or production credentials in the quality gates. This is a pre-release snapshot; the release PR description records final deployment and the single live run. The authorized live run is pending. Evidence: [manual refresh packet](evidence/GLADIATOR-MANUAL-REFRESH-2026-12-05.json).


**5 December 2026 owner-approved PR595 production release:**
The owner authorizes release of the common confirmed-price rule after final
checks, including the one selected production migration through the existing
applicator, rollback-only rehearsal, receipt-derived closeout, guarded merge,
automatic shopping deployment and activation of the ten prepared adapters.
The bounds remain strictly below50% AND GBP20, two matching separate captures,
exact existing identity and unchanged stock/catalogue delivery. Unsupported
GYM HIGH/6 Pack/eBay and frozen Predators retain their existing paths. Preserve
all other guards, holds, identity, nutrition and price-history contracts.
No manual retailer job, workflow dispatch, infrastructure/credential change or
Phase A/B action. The existing applicator rehearsed/rolled back and applied
exactly one migration; receipt-bound CURRENT275 has zero pending production
migrations. Staging120 and its three pending migrations are unchanged. Live
READ ONLY confirms exact function bodies/ACL and unchanged catalogue counts.
The installed baseline policy fingerprints stay unchanged; only the separate
v3 proof binds the new price rule. Activation and final live verification
remain pending until the guarded code release. Evidence: [release packet](evidence/CONFIRMED-PRICE-POLICY-RELEASE-2026-12-05.json).


**5 December 2026 owner-approved common confirmed-price policy â€” one offline Draft:**
The owner authorizes the existing-system implementation for review of a common
ordinary PRICE-ONLY class: strictly below50% AND GBP20, two matching independent
captures, exact existing identity, unchanged stock and shipping. Preserve every
other guard and owner hold; do not release unrelated mixed/stock rows when a
price wave is confirmed. Use the existing classifier, proof, guarded validator,
executor and Review Queue. The shared rule is disabled; unsupported adapters
remain review-only. One unapplied SQL proposal and isolated regressions are in
scope. No source capture, dispatch, production SQL/data/control write, merge,
deployment, activation or Phase A work is authorized. The closed PR594 lifecycle
repair is not reopened. Current production metadata READ ONLY confirms ledger274,
zero pending migrations and the existing validation function lineage. Offline
code/local verification is complete for review: focused129, targeted isolated
integration19, quick/full, build and Guardian PASS. Three existing archive-bound
10 Reps cases are skipped; the new tests have no skips. The rule remains disabled,
SQL unselected/unapplied and live release verification pending. Evidence:
[common policy review packet](evidence/CONFIRMED-PRICE-POLICY-2026-12-05.json).


**4 December 2026 Review Queue release approval and SQL closeout:**
The owner explicitly approved production rehearsal/apply, receipt-derived closeout,
required gates, guarded PR594 merge and automatic shopping Production deployment.
The one sealed migration passed rollback-only rehearsal and applied successfully;
its actual applicator receipt binds CURRENT274/fingerprintb0276903 with no pending
production migration. Catalogue counts are unchanged; staging120 and its three
pending migrations stay unchanged. Existing publisher/checkpoint/queue only.
Repository closeout and release gates are in progress; runtime/live repair is not
yet verified. No manual retailer job, source capture, infrastructure/credential
change or Phase A action is authorized. Evidence: [release record](evidence/REVIEW-QUEUE-RELEASE-2026-12-04.json).

**4 December 2026 owner-approved Review Queue lifecycle repair â€” one RA-001 follow-up:**
The approved diagnosis now proceeds to one reviewable correction using the existing
profiles, shared publisher, EXPIRE operation and execution checkpoint. Bound source
ownership to the sealed catalogue; preserve Whey685/870. Atomically close only an
expired, exactly bound, unstarted QUEUED commercial request when fresh evidence
changes; new evidence remains PENDING. The global owner-decision audit stays intact.
Implementation and local incident/PostgreSQL regressions are prepared; quick/full
and Guardian pass. Owner-approved Docker follow-up covers all59 integration files:
200 cases pass in the full run; the one setup-blocked file passes9 cases through
its existing image option. The original command failure remains recorded; no code
or protected test was changed. Live verification remains pending. The SQL remains a proposal with a
paired definition-only rollback. No migration programme, second system, source
capture, production write/SQL, dispatch, merge or deployment. Phase A remains in
its separate incident chat. Evidence, contract and release limits:
[Review Queue lifecycle repair](REVIEW-QUEUE-LIFECYCLE-REPAIR-2026-12-04.md).

Pre-release follow-up: actual concurrent-session probes3 PASS; production READ
ONLY verifies exact function lineage/ACL, CURRENT273 and zero active parents at
the recorded times. The identical SQL is now registered as one pending PRODUCTION
migration through the existing selectors/applicator:273-to274, staging120 unchanged.
The wrapper is compatible with that applicator; selected contracts116, quick/full,
Guardian and inventory PASS. No production rehearsal/apply, CURRENT274 closeout,
merge or deployment is authorized yet. The [exact release packet](evidence/REVIEW-QUEUE-PRE-RELEASE-REVIEW-2026-12-04.json)
owns hashes, commands, live-read timestamps and required conditional closeout.

**3 December 2026 PR593 independent-review runtime correction â€” same designated Draft:**
Reviewed dependency HEAD `340c88e478dd4e20b7baa3479581ba4333e759b7` and its exact
manifest/lock remain unchanged. Owner authorizes only the documented runtime
OIDC boundary correction and regressions in PR593. SDK context/platform header
supplies one request-local Blob credential after existing guards, with no global
env mutation, cache, CLI refresh or network-based token resolution. Missing,
invalid and ambiguous authentication fail before observation/state/mail; invalid
notification settings have a distinct sanitized reason. Focused102 PASS; final
quick/full/Node22 CI and commit evidence belong on the existing Draft PR.
The watchdog document owns the retained-artifact cost allowance and pending
live-test/bypass cleanup gates. No merge, deployment, unpause, credentials,
live I/O, DB/retailer execution or Phase B. INCIDENT remains OPEN.

**3 December 2026 Phase A security dependency correction â€” designated narrow Draft:**
From released main `f1383e5bd337a142e6e1977dd8bfb11f7625af31`, owner authorizes
only the compatible isolated ops fix for GHSA-mrhx-c7xc-m3w5 and offline validation.
Exact scoped override `@vercel/oidc@3.8.10 -> @vercel/cli-config@0.3.6` changes
only CLI config and Zod in the lock; 32 runtime dependencies remain. It fixes
both external and bundled Zod. Clean npm ci/audit: zero vulnerabilities;
focused97 PASS includes real CLI config/Zod and network-disabled SDK contracts.
Existing quick/full gates and exact commit evidence belong on the Draft PR.
No shopping dependency/runtime changes, deployment, unpause, live token, SMTP,
state/DB write, credentials or retailer execution. No new deployment artifact.
The existing watchdog document is the sole detailed evidence/configuration/
temporary-bypass cleanup record. INCIDENT OPEN PENDING OPERATIONAL VERIFICATION.

**3 December 2026 PR592 independent-review recovery correction â€” same offline Draft:**
Review REQUEST CHANGES on HEAD `0cc632eb00e37a7f6ea1f7fd3516d538ab920b1a` identified
numeric recovery validation against the shared observer's string run-ID contract.
Both a string-fixture test and actual observer-to-notification regression reproduced
FAIL against that unchanged runtime before correction. Only notification validation
and regression coverage change; the shared observer remains untouched. Canonical
positive decimal strings are required without coercion. Local focused96 PASS,
quick1586/full4612 PASS,0 FAIL,3 historical SKIP; exact-HEAD CI is recorded on PR592.
Transport/CAS/uncertain-delivery safeguards, disabled switches, empty Cron, all
request/storage/email/memory/build budgets and USD1 ceiling remain unchanged.
No production operation, provisioning, credentials, deployment, sending, dispatch
or Phase B. Stop for independent re-review; PR591 is not reopened.
INCIDENT OPEN PENDING OPERATIONAL VERIFICATION.

**3 December 2026 Phase A notification completion â€” designated offline Draft:**
Baseline main `2a862b5bfe1617e1048f6750b8d8e7b2c770afca`, tree
`951ac9117fd582606984fe8c76f55d233eebb05a`; PR591 CODE RELEASE VERIFIED / NOT ACTIVATED.
Owner approval SHA256 `40ca18d94676063a9cda566e9f4469cbd9173c1fa26c96b75aeddd84077aef22`
authorizes one bounded offline Draft, existing Purelymail and maximum incremental
USD1/month. No suitable isolated notification state is established in the retained
configuration; the permitted candidate is one private Blob object, not production DB.
The existing operations package gains SMTP-only TLS465 transport, durable ETag
reservation and conservative delivery uncertainty handling. Stable per-profile
conditions exclude run IDs/timestamps; complete natural metadata can resolve an
incident but cannot prove commercial freshness. No automatic resend after rejection,
timeout, uncertain acceptance or unconfirmed completion persistence.
Both switches/Git deployments remain false and crons empty; no provider resource,
credentials, permissions, network capture, SMTP connection, DB access, dispatch,
merge, deployment or Phase B. All prior incident/approval/frozen scope remains intact.
The existing watchdog document contains the sole contract, tests, cost assumptions
and exact remaining owner gates. Stop at independent Draft review.
INCIDENT OPEN PENDING OPERATIONAL VERIFICATION.

**2 December 2026 Independent schedule liveness Phase A â€” offline Draft only:**
Owner-approved baseline `cbae731925d44e272684a36ab5eb78281310eaa0`, tree
`604ff1ec50ff4096edad77af638fb7087b8de7cc`; exact local owner decision SHA256
`9f38afdbfccc452f0e9d253f4ac312061a35b80265f685ab6693cffbe75d088f` verified.
One isolated Draft extracts shared watchdog metadata semantics and adds a
dependency-free operations-only package. Runtime is disabled in build output;
no cron is registered, no public app route is added, and branch Preview is
suppressed. Future isolated Vercel Cron hosting, credentials, project creation,
release and activation require separate approvals. Actions read/Contents read
only; no dispatch, DB/source access, production credentials or Phase B.
Existing retailer/worker thresholds, schedules and commercial policies remain;
watchdog self-observation derives 6h/12h bands from one bound cadence setting.
Existing watchdog documentation holds tests, costs, notification decision and
activation checklist. No suitable notification channel is verified or created.
PR586â€“590 and Dec2 commercial recovery remain complete; Whey685/870 BLOCK,
Simply109 prices/1030/12614, eBay4768, H&B714762,10Reps403, frozen Predators,
all SEO/nutrition/identity/history/experiments and Stage3OFF remain protected.
INCIDENT OPEN PENDING OPERATIONAL VERIFICATION. Stop at independent Draft review.

**2 December 2026 Watchdog commercial freshness / observed schedule liveness â€” Draft:**
Owner authorizes one offline extension from main
`a76a397ec7b5af5e669a7c4451380a1d8e12ce77`; PR586â€“589 code releases are verified.
Preflight found no duplicate open repair or newer watchdog run. Reuse retained
run46792305409/artifact15560554537 (JSON SHA256
`081aa9ce52fcba1e2257b42b351f8874c363be5b78a9ac6573406895a49f1c0d`).
It records FAILED_SYSTEM,14 retailers/five failures and worker schedule age315min,
but no24h commercial distribution. No historical distribution is reconstructed.

The existing single SQL aggregate adds bounded stock/price/delivery/time candidate
metrics; public24h comes directly from the existing public policy module. No new
23h business rule or comparison query. Warning horizon9h budgets a six-hour
watchdog interval, the existing hourly homepage margin and about two hours for
monitor/refresh execution. Daily profile creation gaps use24h/33h liveness bands,
not assumed intended cron occurrences. Actual per-job execution, manual recovery,
unknown selection/history, disjoint skips and external failures stay distinct.
New failures are evaluated after existing monitored-backlog policy, so its48h
ceilings cannot excuse new24â€“48h expiry. Known unavailable cohorts remain visibly
unavailable. Existing result/exit-code/report contracts and eBay attestation stay.

See [existing watchdog documentation](WATCHDOG-CORRELATION-HARDENING-2026-11-19.md)
for exact semantics, limits, Aâ€“V regression, measured synthetic cost and the
separate independent-trigger decision. Final focused/quick/full and exact-HEAD CI
evidence belongs on the single Draft PR. Test-file inventory373 is unchanged.
No production DB/source access or writes, dispatch, merge or deployment; no cron,
retailer/importer/worker/public/cache/identity/nutrition/history/SEO change.
INCIDENT OPEN PENDING OPERATIONAL VERIFICATION. No next implementation.

**2 December 2026 Simply safe review publication â€” offline Draft boundary:**
PR586â€“588 code releases are verified. Starting main
`74e425de950d7732fef59ae40a88788dcf6dd8bf` has approved tree
`63d00a75b3d3d921969f1c530c94bf9813162155`. No duplicate repair PR or later
ordinary Simply success was present at task preflight; latest ordinary run
46772363220 remains historical failed evidence, not current price evidence.

The reproduced PR588 fixture passes classification/plan sealing with109 held
prices,8 executable verifications and3 synthetic canonical conflicts, then
fails the released publication gate: source-missing review partition drifted.
The v2/28 November authority admits SOURCE_MISSING only. Proposed v3 keeps
AUTOMATIC/schedule-only, complete healthy HTTP200/pagination, approved manifest,
SQL validator, source/baseline/run/freshness hashes and full120-offer coverage.
It references existing SOURCE_REVIEW_POLICIES for exactly MASS_PRICE,
MASS_CHANGE and CANONICAL_IDENTITY_CONFLICT alongside SOURCE_MISSING. Explicit
manual-only normalization excludes generic mixed commercial review cards.
The absence count equals only actual missing-source rows. Aggregate evidence
is recalculated with the existing guard policy/predicate; the existing PR588
observation/execution/quarantine accounting is validated where price proof
applies. Observed prices remain evidence, never executable proposed offers.
No source-missing-only v2 contract is silently reused as v3 authority.

The existing source binder, sealed request and PR586 lifecycle retain PENDING,
KEEP_UNCHANGED, idempotency, compatible legacy cards, duplicate protection,
approved-decision preservation and owned-kind-only reconciliation. Existing
worker adapters and coordinator exclude both manual operations even if a card
were separately approved; no new execution request or worker authority is added.
Current focused regression has213 PASS covering Aâ€“O, including actual shared
buildRun/dry-run, mocked SQL, valid ordinary price/stock execution alongside
manual reviews, non-price MASS_CHANGE, invalid bindings/guards/identity,
expiry, seal failure, idempotency, lifecycle and other retailers. Final local
quick/full and exact-HEAD CI evidence belongs on the single Draft PR; test-file
inventory373 is unchanged. Mock results are not production execution evidence.

All-review/zero-executable remains blocked: the existing driver does not run
SQL validation without plans, so complete-source publication still refuses it.
Latest worker failure46855769070 (previous main a90176a) is independently proved
by artifact15592425088, owner-decision-audit.json SHA256
`54c08b43f5bd42c08c9e767cb8936089dc084f3a2a47aa2f2287efbce5f3aa15`:
the sole system failure is ACTIVE_REVIEW_DUPLICATE for7:670, IDs1030/12614.
No cause is inferred for the other three runs. This PR does not mutate those
reviews or repair the worker; fresh valid lifecycle/operational proof remains
required. The109 historical IDs/prices and commercial validity remain unknown.

This task adds no source capture, DB query, workflow, infrastructure or cadence.
Runtime overhead is bounded in-memory validation/hashing of at most120 approved
rows and small per-review evidence; recurring network/DB/paid-service cost is
unchanged. Task live source reads0, production DB reads0, business writes0,
control-plane writes0. Branch-only Preview suppression uses existing vercel.json.
A separate exact owner release is required for the expanded scheduled manual
publication authority. No merge/deployment/publication/dispatch/apply is performed.
PR587/588 runtime, thresholds, identities/nutrition/history, public freshness,
schedules/watchdog, other incidents and frozen SEO/guides/experiments are protected.
INCIDENT OPEN PENDING OPERATIONAL VERIFICATION. Stop at this Draft; no next repair.

**2 December 2026 Simply confirmation/execution contract â€” offline Draft:**
Owner authorization is one correction Draft from main
`a90176a56ff5a0c88f2b687a06e191e76a04fb73`; no merge or deployment. PR586/587
remain CODE RELEASE VERIFIED. This supersedes earlier Draft-only checkpoints
solely for the new confirmation-accounting defect; it does not reopen either PR.

**Reused production evidence:** ordinary Simply run46772363220/job143088901905,
artifact15551918514, diagnostic SHA256
`2dff6a99dafcf69ec8554b8d8320c2bde7d79bf596266e2fe7a486df9fe3e149`.
Source health and matching independent mapped fingerprints passed. Its guard
scope has109 UPDATE_PRICE +8 VERIFY_NO_CHANGE; MASS_CHANGE/MASS_PRICE block.
Aggregate isolation retains8 unchanged rows and holds109 prices, but the earlier
confirmation IDs reach a batcher requiring them in its executable input. The
artifact omitted those original IDs; no synthetic ID is presented as historical
production identity. The prior extra capture failed after3 transport attempts.
Reviews1030/12614 remained PENDING/no execution requests at09:42:51 UTC; offer670
is outside the historical117 candidate rows. That lifecycle issue is separate.

**Established contract:** matching captures confirm an observation, not permission
to execute every observed change. Existing validationRequest already projects
the original proof onto each sealed child, and SQL requires the exact child price
IDs (v2 all prices; v1 hard anomalies), fingerprints, target and freshness. Control
registration, approval/execution, review decisions and idempotency retain their
existing artifact/plan/request bindings. No proof format, SQL, threshold, batch
limit, owner approval or publication contract changes.

Keep automaticPriceConfirmation at its original boundary and retain its complete
ID list/fingerprints. Bind those observations to immutable row evidence hashes.
Before batching, account for each observation in the final executable rows or
an explicit quarantine. Reuse the aggregate guard's own predicate and BLOCK/scope
evidence, or the existing bound stock-identity hold evidence. Keep original
identity/source/target binding; prohibit a quarantined price from execution and
unconfirmed prices from acquiring v2 confirmation. Missing IDs, altered evidence,
unrelated actions and scope omissions without quarantine remain blocked. Existing
owner selectors cannot silently discard a confirmed price or broaden authority.
Feed only accounted executable confirmation IDs into the unchanged batcher; the
original complete proof and review rows remain available to existing consumers.

The existing diagnostic gains approved-scope-bounded observation/executable/
quarantine IDs, explicit exclusion reasons and evidence fingerprints, also on a
contract mismatch. It logs no raw source/target payload, price or authenticated
URL. There is no new logger, confirmation system, reader, workflow or dependency.

**Offline evidence:** the same synthetic fixture (IDs900001 onward) against the
released engine fails with the actual confirmed price scope drift. The corrected
actual buildRun produces8 sealed VERIFY_NO_CHANGE rows,109 MASS_PRICE reviews
and3 initial identity reviews; no price authorization is attached to unchanged
children. Other cases cover partial MASS_OOS quarantine, normal confirmed
execution, child proof/seal hashes, idempotency, new/missing IDs, changed capture
fingerprints, forged guard/identity evidence and owner scope restrictions. Eight
new cases stay in the existing Simply suite. The shared-runtime hash assertion
in Gladiator's existing test is reviewed/resealed, preserving the assertion.
Final focused/quick/full and exact-head CI/security results are recorded on the
single Draft PR. Test-file inventory373 remains unchanged.

**Cost and boundaries:** live source reads0, production DB reads/writes0 in this
offline task. Routine reader/DB calls, capture count, retry policy and cadence
are unchanged. Confirmation paths add two row-binding hashes per confirmed row
and bounded reuse of the existing quarantine predicate; no recurring network or
database request is added. This is a small bounded CPU/diagnostic-byte cost, not
a zero-cost claim. The existing vercel.json branch list disables only this Draft
branch's deployments. All protected public/cache/catalogue/nutrition/history,
retailer/schedule/watchdog/SEO/guide/experiment scope remains untouched.
Commercial validity of the109 prices is not established or approved here. Fresh
ordinary refresh, valid source/authorization, publication, DB postflight and
idempotency remain required to prove operational recovery. INCIDENT OPEN.

**2 December 2026 Permanent Automation Repair 02 â€” implementation / Draft review:**
Owner approval is one bounded Deals correctness Draft PR from main
`79be15a2bb259b0f86f7312730315d625a5eabdc`; no merge, deployment, production
write/configuration change, cache invalidation or manual retailer dispatch.
PR586 is CODE RELEASE VERIFIED, with approved/main tree
`676769fed524386b7807f445b1cc260b41f8c037`. Ordinary GYM HIGH run46760693019
at that main succeeded; do not repeat Repair01 or commercial recovery.

**Confirmed causes and reused boundary:** the hourly cache held final selected
Deals rows, so later offer expiry could neither remove stale comparison evidence
nor recover a different offer/variant. The best-price badge used the selected
group's latest check instead of the displayed best offer's own check. Newly
committed evidence missing before the next cache bucket is normal bounded
latency, not the same defect as expired prices. No complete existing invalidation
or revision signal covers all commercial writers; declared lifecycle cache tags
do not supply that signal. No MAX(timestamp) revision heuristic is introduced.

The existing Deals query/pagination, normalizeOffer identity/price checks,
retailer/variant ranking, getDeliveredPrice, isOfferFresh, hourly lifecycle
loader, timestamp formatters and both shared consumers remain authoritative.
Cache compact normalized evidence for every eligible exact variant, including
offers excluded by retailer deduplication and variants not selected for display.
Store retailer metadata once and only one copy of normalized delivered amounts.
Small selection references come from the same normalizer, not another pricing
pipeline. Reuse them only while isOfferFresh confirms the oldest retained check
at the actual request time; after an expiry, select again from complete retained
evidence. Before capture, groups with fewer than two distinct retailers can be
omitted: expiry alone cannot make them eligible. A new source read can add them.

**Explicit contract:** 24 hours remains the maximum offer age, including the
existing exact boundary. Each surviving variant needs two distinct eligible
retailers. Prices, best offer, retailer counts, variant choice and raw-scope
summaries come from that same selection. Raw-scope summary still counts all
qualifying raw offers across every eligible variant, before display deduplication.
The shared cache interval remains3600 seconds; other hubs are unchanged. The
hour key requires synchronous complete refill, so new committed evidence is
visible on the next successful request in the next bucket: at most60 minutes
plus source-read time, not instantaneous accuracy. Complete/partial errors,
ten-page truncation and oversized snapshots fail closed and are not cached.
Successful reads remain below10000 rows; the encoded cache body, including its
JSON-string escaping, is capped at1900000 UTF-8 bytes with headroom under
Next16.2.9's2MiB entry limit. This prevents a
silent cache-storage rejection from becoming a catalogue read per visitor.
The UI separates snapshot time from individual offer checks and uses the best
offer's timestamp. Homepage code/ranking and its extra one-hour margin are unchanged.

**Measured cost, existing harness:** read-only source captured
2026-12-02T08:01:24.416Z contains3637 in-stock positive-price rows,3277457 JSON
bytes. Existing bounded application read is four pages per fill, unchanged:
nominal24 hourly fills/96 source queries per active cache partition/day, with
the same existing cold-concurrency/error retry caveats. Warm shared Deals reads
remain zero; homepage's three bounded optional-detail/history reads are unchanged.
Serialized cache143330â†’180126 bytes (+36796); estimated deserialized heap
about165.4â†’224.6kB for Deals, measured over32 retained JSON copies. No unbounded
raw catalogue is cached. Source read, JSON cache transport and actual production
React SSR are modeled offline; SQL/network/cache-service latency, CSS/Flight and
field CWV are not measured. Same read-only input, isolated revision processes,
15 alternating batches per revision, existing harness and source/metadata/client
props/read parity; homepage HTML parity is exact. Deals HTML changes intentionally
for corrected timestamps/snapshot wording and is verified separately by SSR tests.
Warm wall medians(ms): Deals2.432â†’2.729; homepage1.475â†’1.859. Warm CPU(ms):
Deals2.396â†’3.090; homepage1.678â†’1.934. Cold wall: Deals26.396â†’25.294;
homepage26.624â†’25.871. Cold CPU: Deals26.786â†’25.643; homepage26.375â†’26.313.
This is an explicit small warm-render/entry-size tradeoff, not a zero-cost or
field-performance claim. Full measurements: ignored worktree
`tmp/repair02/final-benchmark.json`; retained-source input and baseline HTML are
there too. The existing vercel.json list disables deployment only for this Draft
branch; no production settings or extra Preview are changed/created.

**Regression evidence:**69 focused PASS/0 FAIL cover expiry during a cache hit,
cheapest expiry with two alternatives, single-retailer removal, variant reranking
while another variant remains eligible, duplicate-retailer alternatives, raw
summary scope, invalid/future dates, stock/delivery changes, bounded rollover,
partial/complete errors, byte/truncation limits, schema/HTML and homepage margin.
Controlled SSR replay at the released baseline keeps expired offer41; the fixed
page removes it with zero additional reads and an honest empty state. The739
fixture retains GBP28.76 until rollover, then shows offer4734 at GBP19.95 with
three retailers and matching HTML/link/counts. No production fixture writes.
Inventory373 is unchanged; cases stay in existing suites. Required quick/full,
Guardian and exact-head CI/security results belong in the single Draft PR.

**Other incidents remain separate:** ordinary Simply run46772363220 on new main
failed its dry-run with `confirmed price scope drift`; binding/apply/publication
were skipped. No new reconciliation receipt or manual1030/12614 recovery is
claimed.10Reps HTTP403, external schedule delays and watchdog alignment remain
outside this repair. All protected catalogue/history/nutrition/SEO/guide/experiment
scope is untouched. INCIDENT OPEN PENDING OPERATIONAL VERIFICATION.

**1 December 2026 Permanent Automation Repair 01 â€” implementation / Draft review:**
Owner authority is one coherent implementation and one Draft PR only, from main
`f5e03d3071b3a3bb3a8632ce5d11e6c51a3640bd`. This supersedes historical
Draft-only work descriptions below for these four defects; it does not start a
retailer migration or grant production-write authority. PR564 is merged as
`ed37821ef6bd69d078e29c95cb255f55b0d165ef`; PR565 is merged as
`e2a0cf03601a9563e6656fe241d7f9b460b92045`. Both are main ancestors.

- Discount run46498742746: baseline rejects classifier106 because the profile
  expects102. Add MASS_OOS to the existing declarative admission list; shared
  accounting, authorization and classifier remain unchanged. The captured
  70 executable /32 MASS_PRICE /4 MASS_OOS /3 canonical-conflict partition now
  validates as109 approved,106 classified,39 excluded review rows. The classifier
  module does not export a shared publication admission list. Keep declarative
  admission in the existing profiles, without duplicating classifier accounting
  or changing its unrelated regression-pinned implementation.
- Simply: source-missing lifecycle includes SOURCE_FAILURE/SOURCE_MISSING and
  IDENTITY_CONFLICT/MANUAL_REVIEW_IDENTITY only when SOURCE_MISSING is present.
  Shared reconciliation supersedes into a replacement already present, with
  its existing ID/fingerprint; it cannot create multiple incoming active problems
  for one offer. Foreign lifecycle conflicts fail closed, approved evidence is
  preserved or blocks changed evidence, and existing decision/execution-request
  protection remains mandatory before apply. Expiry never authorizes closure.
- Gladiator run46516865425: all24 captured UPDATE_PRICE_AND_STOCK bindings had
  stale totals and canonical source URLs differing from protected affiliate URLs.
  Reuse canonical-json.addDecimalStrings for the existing unchanged-shipping
  proposal; new captures retain the complete source-proposed offer in the
  existing review report. Validate and carry that proposal through publication,
  and bind source_url to that exact proposed offer URL, as the eBay
  producer contract requires. Raw mapping/source URL evidence remains separately
  hash-bound. Compare captured shipping/total with the current before state;
  preserve nulls, stock, identity, affiliate parameters and delivery restrictions.
  Any observed shipping delta becomes the existing SHIPPING_POLICY_DRIFT/manual
  review with the full observed offer retained. Profiles without that policy
  fail closed; unchanged SQL rejects shipping changes in commercial apply.
  Historical summary-only contracts remain compatible with their original
  unchanged-shipping proposal; no old artifact gains new execution authority.
- Shared workflow: retain one job/four existing composite calls. Each publication
  explicitly requires successful checkout/setup/install, its own four artifact
  outputs and original retailer/event routing, and !cancelled(). A sibling
  publication failure no longer implies a success() skip. No continue-on-error;
  the failed job stays red. No cron, concurrency, credentials or business execution change.
  The existing vercel.json branch list disables Preview only for this Draft
  branch, preventing an unapproved deployment when its commits are pushed.

**Evidence and limits:** baseline replay fails for the confirmed reasons; fixed
captured Discount partition passes. Local replay of all24 Gladiator rows passes
all24 total/unchanged-shipping/exact-URL predicates. At20:52:47 UTC, PostgreSQL
SELECT over those payloads in BEGIN READ ONLY also passes24/24. The production
publisher definition was read (SHA256
`09dd34b96dec68c88a5c16bf63820f0d39ca02f6eb3329c5f1586b9feacc38ab`)
and its unchanged binding predicates checked. This is payload/SQL compatibility,
not a mutating RPC test, current-offer acceptance or production recovery.
No mutating RPC, business write or control-plane write occurred.

**Current Simply pair â€” controlled resolution remains blocked:** targeted
production read at20:52:47 UTC confirms review1030 and12614, retailer7/offer670,
both PENDING, no decisions, execution IDs or execution requests; two history
events remain intact. Existing shared RPC supports SUPERSEDE into an existing
replacement by offer/fingerprint. Read-only proposal:
`tmp/simply-1030-12614-readonly-reconciliation.json` in the implementation
worktree; exactly REFRESH12614, SUPERSEDE1030â†’12614, no CREATE/approval/deletion.
Canonical request SHA256
`fb4182d075984559b20c72b7d4f32b662d38a6f49d9d54f3949fda637dfed436`.
This is an unsealed diagnostic proposal, not executable approval. Latest ordinary
run remains46465865268; its source contract expired1December16:48:09.163 UTC.
Existing source verification/authorized retry reject stale evidence. A fresh
ordinary sealed source, current guarded baseline and separate exact owner
execution approval are required before resolution; no dispatch or migration is
needed/authorized here. Historical expired1030 is still active until controlled
reconciliation, correcting the older interpretation that expiry removed it.

**Validation:** focused397 PASS/0 FAIL, including negative partitions, historical
lifecycle, duplicate/approved protections, all affected shared consumer regressions,
commercial before-state/affiliate binding, sibling failure and setup/artifact
isolation. Inventory reviewed: existing373 files and inventory seal unchanged;
new cases stay in existing suites. Local quick1484 and full4415 PASS, zero FAIL,
three historical SKIP; full includes the required isolated production build.
Guardian passes before/after these ledger edits. Final Draft HEAD CI must pass
before handoff; final gate IDs belong in the single Draft PR and task closeout.
Tests/mocks/static SQL and SELECT predicates remain
separate from real publication. INCIDENT OPEN; no production recovery claimed.
No merge/deployment, collection, database write or next architecture task.

**28 November 2026 PR559 legacy compatibility closeout â€” Draft only:** the
owner authorizes the minimal correction after release preflight stopped at
8eacdec1. Schema1 reconciliation evidence without authority metadata is accepted
only by the existing separately authorized artifact retry; explicit invalid
authority is rejected. Simply's declarative bound-authority requirement keeps
report/source/immutable-contract metadata mandatory for AUTOMATIC/v2. Restore
the unchanged 259-operation legacy test instead of adding metadata to its
fixture. Reuse sealed real SQL/seal/service-role evidence; no production replay
or new SQL reads are needed. New local gates and actual-head CI precede handoff.
No merge or deployment of the new SHA is authorized. See the dated closeout in
[Simply publication hardening](SIMPLY-REVIEW-PUBLICATION-HARDENING-2026-11-19.md).

**28 November 2026 Simply automatic SOURCE_MISSING publication â€” Draft PR #559,
release approval pending:** the owner's new dated decision supersedes the
historical no-review-write policy only for non-executable SOURCE_MISSING within
the existing approved120. The shared profile separates complete-source
validation from authority; Simply is AUTOMATIC with actual schedule admission,
while 10 Reps remains OWNER_AUTHORIZED_ARTIFACT_ONLY. A new v2 review-scope
contract rejects old Simply OWNER evidence. The unreleased manual review-only
option is removed; manual dry-run cannot publish and manual apply retains its
existing business authorization. Other review kinds are excluded from the
source-missing lifecycle. The existing publisher reads its publication seal
after RPC and emits the exact receipt digest; the watchdog's existing matcher
observes a receipt verification step that also requires complete refresh
postflight. No watchdog logic, thresholds, monitored backlog, schedules,
rollout, SQL, application or executor changes. Historical ZIP/seals and the
earlier completion record below remain evidence. Local matrix/lifecycle,
mock publication/idempotency and receipt-shell regressions are separate from
production proof. Required local gates and exact-head CI must pass before
handoff; release still requires owner approval of final SHA. No merge,
deployment, production publication or business writes are authorized here.
See [current policy and implementation evidence](SIMPLY-REVIEW-PUBLICATION-HARDENING-2026-11-19.md)
and [dated owner decision](../Automation-Reliability-Owner-Decisions.md).

**28 November 2026 Simply shared pipeline completion â€” Draft only:** reuse
PR #559 and its existing worktree, preserving both original commits/evidence,
on main `06fa1c2db85c5abfb20bb3896e35ed29f3fe58ef`. Simply's approved 120-offer
refresh, protected apply, postflight and idempotency stay unchanged. Configure
the central source-missing profile from the existing authority/config, bind
pre-execution sealedFiles and invoke the existing shared composite/publisher.
Preserve the owner's original exact 27-ID monitoring/no-review-row-write
decision through OWNER_AUTHORIZED_ARTIFACT_ONLY; no AUTOMATIC grant is inferred.
The immutable 15207952662 ZIP exposes overwritten final dry-run evidence, so
it cannot become a new valid production source contract. An explicitly derived
local replay and synthetic lifecycle/mutation regressions cover 120/117/3;
future captures are bound before execution. Missing source remains review-only.
Reuse current shared owner-mode validation and rollout handling; do not retain
the old unmerged Draft's duplicate validators or extra OFF-availability guard.
No production publication, business apply, source fetch, SQL/migration, rollout,
schedule, credential or eBay membership change is authorized. Ledger stays
273/pending0, STAGING120 unchanged, eBay v3/322 and EPN protected. Discount's
released patch, historical owner decisions and Predators Gear remain untouched.
See [current revision and historical evidence](SIMPLY-REVIEW-PUBLICATION-HARDENING-2026-11-19.md).

**27 November 2026 Automation Reliability Recovery â€” owner-authorized local
repair / Draft PR only:** one bounded recovery covers Queue Worker scheduling,
Discount publication, GYM HIGH source and 10 Reps feed access. Discount reuses
the existing mixed-partition profile; the shared exact-ID check now rejects
duplicates before comparison. The retained 72-executable/37-review failure and
prior 106-executable/3-review success both pass locally without writes.
Worker schedule delivery remains platform-blocked, GYM HIGH has a successful
current local read but awaits runner verification, and the 10 Reps endpoint
explicitly rejects its configured feed key. No artificial code fix, threshold
change, source bypass or remote configuration change is made for those causes.
See [diagnosis, regressions and operator actions](AUTOMATION-RELIABILITY-RECOVERY-2026-11-27.md).
Production stays 273/pending 0 and STAGING 120 unchanged; eBay v3/count 322,
85 additions and all EPN bindings are protected. No eBay API, business writes,
approvals/apply, imports, canonical corrections, rebinds, migrations, workflow
dispatch, merge or deployment is authorized. Earlier Phase 20 evidence and the
750/862 exclusion remain intact; Predators Gear is outside scope.

**27 November 2026 Phase 20 â€” 85 imports read back; final membership handoff
in progress:** canary PR #570 merged as `90c8876d40ba29d69442091eb603f53db225abee`;
version 2/count 240 reached Production READY. Current-scope read-only run
46046668952 passed with 157 executable, 83 review and zero blocked; all three
new members were executable. Its verifier, database before-state and existing
reconciliation passed without database or Review Queue writes.
The next execution stopped after 27 successful plans because the unchanged
protected guard rejected 750/862: the same parent and equal `external_options`
as the newly imported 750/861. No approval or apply was created for 750/862;
no guard, option, identity or expected state was changed to bypass it. Independent
readback and ledger accounting passed. The other 55 unattempted cases passed
the protected read-only validator and fresh JIT qualification, then completed
through the same executor with 55 consumed approvals and independent readback.
Actual total: 85 new mappings, offers and initial price observations; no new
canonical products/variants. Version 3 proposes exactly those 85 actual additions,
count 322, preserving all 237 legacy identities and EPN URLs. Final PR/CI,
deployment and current-scope maintenance remain to be verified separately.
750/862 remains excluded from this execution and requires separate resolution;
its historical commercial acceptance is preserved. Natural expanded-scope
refresh/watchdog execution is not claimed by the read-only dry-run. All original
artifacts, the stopped receipt, 89 decisions, 86 historical packages and 170 cases
are retained in `tmp/ebay-commercial-phase20-2026-11-27/`. No SQL, workflow,
schedule, public application, credential or unrelated retailer change; ledger
273/pending 0, Predators Gear excluded.

**27 November 2026 Phase 20 â€” first three imports read back; membership release
in progress:** the owner authorizes up to the exact 86 accepted packages, with
canary first and no new canonical products/variants, corrections or migrations.
Fresh manual-v4 plans passed the protected validator. Existing approval/apply
created mappings/offers 4896/4709 (481/761), 4897/4710 (423/1837) and 4898/4711
(1492/4670), with three initial price observations. Independent protected
readback confirms exact identities, GBP delivery and source-returned EPN URLs.
Version 2 proposes those actual three additions to the unchanged legacy 237.
Release CI, deployment, public visibility and maintenance remain separate gates
before any of the remaining 83 imports. Historical v1 test fixtures retain
their original contract; a fresh-process regression validates the active
manifest and shared consumers. Evidence: `tmp/ebay-commercial-phase20-2026-11-27/`.
All 89 decisions, 86 historical packages and 170 cases remain intact; 743/809,
the three accepted blocked cases and Predators Gear are excluded. Ledger stays
273/pending0; no SQL, workflow, schedule or credential change is authorized.

**27 November 2026 Phase 19 â€” owner-authorized membership release:** publish,
CI, normal merge and the existing production deployment path are authorized
for the prepared Phase 18 patch, with active version 1, additions [] and the
same Exact-237 identities. Release review narrows legacy native review to
the five exact after-bindings from the September remediation; other native
drift still fails closed. One exact branch rule prevents Vercel Preview for
`feat/ebay-commercial-activation-readiness-phase18`; main remains enabled.
No migration, import, business approval/apply, new eBay API call or membership
expansion is authorized. Actual commit/CI/deployment, compatibility and READ
ONLY postflight receipts belong to `tmp/ebay-commercial-phase19-2026-11-27/`.
All 89 decisions, 86 packages, 170 cases and historical evidence are retained.

**27 November 2026 Phase 18 â€” local eBay activation preparation only:** the
existing refresh scope now has one local versioned membership contract, with
active version 1 preserving the frozen Exact-237. The 86 accepted packages
retain their historical evidence and have freshly prepared v4 plans checked
through the existing production READ ONLY validator. Synthetic 323/240 scopes
exercise the existing maintenance/artifact/postflight path. No production
write, import, technical approval, activation, migration, workflow dispatch,
commit, push, merge or deployment is authorized or performed in this phase.
The five native-ID differences from September remediation stay review-only;
they are not a Phase 17 regression or authority to rebind listings. See
[Phase 18 evidence and future handoff](../rollouts/ebay-commercial-activation-readiness-2026-11-27.md).
This checkpoint does not start a new RA consolidation task or supersede any
owner-deferred retailer decision.

**23 November 2026 eBay Draft565 safe synchronization â€” local verification PASS;
separate release approval required:** existing565 is synchronized with released
main ed37821e without rewriting its original25f70336 commit. Only the execution-
ledger insertion conflicted; both dated histories are preserved. The original
seven-file eBay patch is unchanged, all shared profile definitions equal main,
and Gladiator603/MASS_PRICE/MASS_CHANGE/E/K plus10Reps owner-only publication
remain intact. Historical45028324611/2739/7584 replay now produces non-executable
SHIPPING_POLICY_DRIFT policy review; normal price/stock/combined contracts pass.
Focused274 and full4147 PASS (3 existing SKIP); native PostgreSQL NOT_RUN because
Docker is unavailable. READ ONLY confirms237 mappings/offers, CURRENT270/pending0
and no active eBay execution; five known external-ID conflicts remain untouched.
No SQL/config/cron/source-reader/publisher/executor changes, production writes,
dispatch, publication or release. Final head-bound CI belongs in Draft565.
Gladiator review-only45155656444 is independently PASS with416 published cards;
its production apply remains PENDING_NATURAL_RUN. eBay production NOT_RECOVERED.
[Sync, regression and owner-controlled next step](GLADIATOR-EBAY-RECOVERY-2026-11-22.md#pr565-safe-sync-and-release-readiness).

**22 November 2026 evening Gladiator/eBay recovery â€” READ ONLY / Draft only:**
main unchangedc6955304, CURRENT270/pending0. Existing Draft564 remains unchanged;
fresh Gladiator sourceHTTP200/161/881 still has416 held prices and603 stale
offers. eBay natural45028324611 refreshed156 with postflight/idempotency PASS,
but publication fails on one shipping delta mislabeled UPDATE_PRICE. SELECT of
the actual live guard isolates review7584; minimal existing-policy quarantine
is prepared separately, without SQL/guard changes. Real queue loader, pagination,
history, REVIEW_ONLY and counters pass. Production recovery remains BLOCKED;
no writes/dispatch/release. [Evidence and owner-controlled plan](GLADIATOR-EBAY-RECOVERY-2026-11-22.md).

**22 November 2026 Gladiator minimal E/K closeout â€” implementation prepared,
production NOT RECOVERED:** the owner authorized only existing Draft564 code,
tests and local verification. The existing two-capture opt-out keeps hard price
anomalies outside executable plans; two existing read-only publication policies
cover HARD_PRICE_ANOMALY and CANONICAL_IDENTITY_CONFLICT. Numeric guardrails,
shared runtime, SQL, cron, manifest and Draft565 remain unchanged. The 187/416
aggregate regression still passes. No release, approval/apply, publication or
production write is authorized; normal-cron authority needs a separate decision.
[Latest implementation, test evidence and exact cron boundary](GLADIATOR-REFRESH-RECOVERY-2026-11-22.md#owner-authorized-minimal-ek-closeout).

**22 November 2026 Gladiator refresh recovery â€” local correction / production
BLOCKED:** READ ONLY confirmed CURRENT270/pending0 and 603 stale approved offers;
last complete natural apply was 19 November (603). Run44923097560 correctly
isolated 416 MASS_PRICE rows but its shared publication profile expected only
187 classifier rows and failed before apply. The minimal existing-profile fix
reuses shared read-only aggregate policies; incident regression and archived
artifact replay pass locally. Today's neutral Shopify read returned HTTP429;
no fresh-price/live-recovery claim, production write, publication or release.
[Recovery evidence and approval-bound next step](GLADIATOR-REFRESH-RECOVERY-2026-11-22.md).

**20 November 2026 PR560 controlled release ? SQL APPLIED / REPOSITORY CLOSED:**
exact approved counter migration has independently verified270/ea11b693, same
reader privileges and unchanged business/queue/control data. Actual applicator
receipt consumed production pending; staging120/pending3 unchanged. Canonical
counts494/9/0, SQL performance61.911 to51.329ms, focused263 and isolated SQL4 pass.
Code release/live verification and restoring the27 paused writers remain pending;
no publication/catalogue/automation logic change. [Current release evidence](CATALOG-HEALTH-REVIEW-COUNTS-RELEASE-2026-11-20.md).

**20 November 2026 PR560 controlled release â€” BLOCKED BEFORE REHEARSAL:**
exact approved3e64e69b/main81349995 and migration hash match. Production READ ONLY
preflight failed with Query read timeout; separate READ ONLY connection timed
out. Staging and all release stages remain NOT_RUN. No business/queue/migration
writes, no workflow disable/enable, no merge/deploy;269/PENDING stays unchanged.
Normal authenticated production page still renders Unavailable. No runtime or
architecture change was made. [STOP history and receipts](CATALOG-HEALTH-REVIEW-COUNTS-RELEASE-2026-11-20.md).

**20 November 2026 Catalog Health implementation â€” NEEDS_OWNER_APPROVAL:**
approved4348460a design is implemented in Draft560. The existing queue reader
adds four retailer-summary fields; health reuses one bounded page reader and
rejects missing/invalid summaries. Exact SQL migration is pending production;
CURRENT269/f54057cd and staging120/pending3 remain unchanged. Actual isolated
SQL rollback/apply, unchanged ACL/data,14-retailer status/scale tests and client
compatibility pass. Current production readback yields494/9/0; no hardcoded
reference counts or business/queue writes. Controlled270 is only tool-derived
future closeout, not an applied state. See [implementation evidence and release order](CATALOG-HEALTH-REVIEW-COUNTS-IMPLEMENTATION-2026-11-20.md).

**20 November 2026 Catalog Health counter incident â€” NEEDS_OWNER_APPROVAL:**
READ ONLY on main81349995/269 reproduces7082>1000 and all-retailer Unavailable.
Existing reader/available functions do not expose the required three aggregates;
PostgREST aggregates returnPGRST123. Implementation stops at the owner's SQL
boundary. The minimal design extends the existing current-summary projection,
with one bounded loader call, no new reader or data path. Isolated status/scale
design checks pass; live filtered parity491 pending/9 source failures/0 blocked.
No runtime change, pending migration, business write, publish/approval/execution,
workflow, watchdog or durable change. See [proposal and evidence](CATALOG-HEALTH-REVIEW-COUNTS-2026-11-20.md).

**20 November 2026 PR558 safe publication boundary â€” NEEDS_OWNER_APPROVAL:**
one owner-scoped follow-up reuses the shared publisher/RPC, immutable source and
existing exact authorized-artifact retry. Generic owner-only profile policy keeps
10Reps scheduled publication in preparation, preserving its commercial path and
other retailers' automatic publication. Fresh44712746385 verifies950=836+114 and
259 full-request operations;109 are evidence-only versions,36 explicit source
resolutions. Decisions/executions are protected; no operation list is filtered.
This remains Draft-only code on main857847ab/269/pending=[], not production proof.
No PR559, durable rollout, migration or data write. Existing371-test-file inventory
is preserved. See [implementation, evidence and controlled next decision](PR558-SAFE-PUBLICATION-BOUNDARY-2026-11-20.md).

**19 November 2026 owner-scoped hardening â€” NEEDS_OWNER_APPROVAL:**
separate shared-watchdog Draft PR preparation uses main3a0ee9a/CURRENT269,
pending=[]. Exact retailer jobs, immutable workflow-version skip proof,
publication wrapper names and bounded scheduled history are corrected without
changing existing limits, fingerprint checks or native historical FAIL receipts.
Local/API verification does not earn ordinary observation credit or global
LIVE VERIFIED. Simply publication and10Reps canonical review are independent
Draft scopes; worker schedule investigation is read-only. No new runtime,
table, migration, executor, publisher or production mutation is included.
See the [scoped watchdog report](WATCHDOG-CORRELATION-HARDENING-2026-11-19.md).

**19 November PR556 owner-approved controlled release â€” IN PROGRESS:** exact
source `da4f591b` and migration06286512â€¦187aa passed protected rehearsal, rollback
readback and one production apply. Independent READ ONLY confirms CURRENT269,
fingerprintf54057cd, unchanged1494/4228/4580/4580/57204 catalogue counts, exact
function body and service-role-only ACL. The generated
[repository closeout](evidence/PR556-QUEUE-READER-PRODUCTION-269-CLOSEOUT-2026-11-19.json)
is authoritative for production pending=[] and269; staging remains120/pending3.
The existing worker is temporarily paused for cutover; code release and genuine
retailer/UI/postflight/idempotency/watchdog evidence remain pending. No Discount
identity correction or discovery expansion is authorized. Follow
[controlled release evidence](evidence/PR556-CONTROLLED-RELEASE-2026-11-19.json).

**19 November shared retailer / Review Queue repair â€” NEEDS_OWNER_APPROVAL:** the owner
authorized one implementation and Draft PR covering quantity identity, early
canonical quarantine, complete scope accounting, the existing shared review
publisher and bounded admin reads. Baseline is `00da6c17`. RA-001 is reused;
RA-004 and unrelated catalogue/SEO work are unchanged. No merge, production SQL,
business write, review publication or mapping correction is authorized here.

Read-only replay of source run `44528441465` against current canonical GYM HIGH
data now builds 65 freshness plans and one existing source-identity review across
66 offers. Discount source `44341714238` and current DB state produce 106 plans
and three canonical reviews (`762`, `2537`, `2538`); all six executable batches
pass the existing production READ ONLY SQL validator. The additional two latent
Default mappings are deliberately held even when their current price is unchanged.
No mapping is guessed. The admin defect reproduces at 6694 eligible historical
rows versus the old 5000 complete-read bound. The proposed service-role-only
read function passes isolated PostgreSQL at 5000/6694/10000/20000 rows, latest
execution, history, permissions and revision-change cases. The additive reader
migration is registered as pending in the existing selected applicator; current
production bindings remain CURRENT268. Local Project Guardian, baseline, Quick
and Full gates PASS (4098 safe tests), and the complete 58-file Docker gate PASS
(198 tests, zero failures/skips). Fresh Discount capture at15:16:29Z also proves
106 executable (90 freshness/16 stock) plus3 reviews in6 native READ ONLY batches;
a later local request returns429 again. All65 GYM HIGH atomic plans pass native
READ ONLY SQL; common publication accounting and renamed sidecar replay PASS.
Draft [PR556](https://github.com/SupplementScout/supplementscout/pull/556) carries
the current code and CI checks. Production activation, review publication,
postflight, idempotency and watchdog after release are NOT_RUN; this is not a
production success declaration. The exact release order,
rollback and held mapping-correction scope are in the
[release packet](SHARED-REVIEW-RELIABILITY-2026-11-19.md).
See [repair evidence](evidence/SHARED-REVIEW-RELIABILITY-2026-11-19.json).

**19 November header-only rehearsal correction â€” NEEDS_OWNER_APPROVAL:** the
protected rehearsal of source `6afe2275` stopped before DB connection because
its initial comment preceded `begin;`. The owner authorizes only moving that
comment, updating hash bindings and adding real-file applicator regression
coverage. CURRENT268 and PENDING remain unchanged. No renewed production
rehearsal, apply, merge or deployment is authorized. Original STOP history and
the corrected hash/test evidence are retained in the
[header correction record](evidence/PR556-REHEARSAL-HEADER-2026-11-19.json).

**17 November H&B - DEPLOYED / ENABLED / CONTROLLED REVIEW VERIFIED / ORDINARY SCHEDULE PENDING:**
PR539 merged at08:59:40Z as4d91fde9, with the same tree as approved feature heada124a7db.
Main quality44051477879, Guardian44051478297 and baseline44051477923 passed;
Production7848668005 is SUCCESS for that exact main SHA. Public root/robots return200.
Final isolated PostgreSQL44049768753 passes196/0/0 without production credentials.
The exact committed native READ ONLY proves217 unchanged plus2 missing-source
reviews in11 validator batches, with zero writes/approvals/applies.

The owner's postmigration regression check is complete: all11 shared producers
accept CURRENT268 and reject old265; existing workflow dry-runs cover11 other
retailers, with10 passing and Discount retaining its exact earlier validator block.
Discount44051904491 matches pre-migration43907443266 at batch3/18,109 mappings,
VALIDATOR_REJECTED and zero writes. It is not repaired or declared healthy here.
All apply steps were skipped; no historical owner control/recovery was replayed.
GYM HIGH remains owner_deferred. See
[other automation verification](evidence/HB-POSTMIGRATION-OTHER-AUTOMATION-VERIFICATION-2026-11-17.json).

HOLLAND_BARRETT_REFRESH_ENABLED=true was set at repository scope last at09:25:59Z,
after release and regression checks. Existing review-only run44055630899 passes:
217 VERIFY_NO_CHANGE and2 SOURCE_VARIANT_MISSING; shared publication creates exactly
two PENDING manual identity cards5960/5961 for offers4661/4678. Its5 database writes
are review-publication/audit records, with zero catalogue/commercial writes.
Independent owner READ ONLY at09:33:33Z verifies unchanged business hashc90367d4,
unchanged global catalogue counts, zero H&B parents/requests and both cards marked
KEEP_UNCHANGED/automatic_action=false/executable=false. No owner decision or apply
was performed. See [controlled review proof](evidence/HB-CONTROLLED-REVIEW-ONLY-VERIFICATION-2026-11-17.json).

The next step is a genuine daily08:17UTC schedule after Gladiator in the existing
write lane, followed by independent postflight and fresh idempotency. The latest
schedule observed at this checkpoint predates activation. Review-only success is
not production apply proof; manual H&B apply stays unavailable. Keep this goal open
until ordinary execution is LIVE VERIFIED. Future catalogue growth can reuse the
existing reviewed importer, followed by separately approved exact manifest/scope
and matching frozen SQL binding changes through this same guarded path.
Current consolidated evidence:
[activation execution](evidence/HB-SHARED-AUTOMATION-ACTIVATION-EXECUTION-2026-11-17.json).

**17 November earlier owner-authorized SQL apply - CURRENT268 / pre-release observation:**
The three exact owner-approved SQL changes committed through the existing
apply-selected-migrations applicator after a successful rollback-only rehearsal.
Independent owner READ ONLY at08:24:43Z confirms ledger268/fingerprint4da87e64,
the expected function bodies/ACL, unchanged H&B business hashc90367d4 and unchanged
global catalogue counts1494/4228/4580/4580/55071. H&B parent/request/review counts
remain0/0/0. No offer refresh, owner decision or catalogue import was executed.
The authoritative
[applicator receipt](evidence/HB-SHARED-AUTOMATION-PRODUCTION-268-CLOSEOUT-2026-11-17.json)
drives repository CURRENT268/pending=[]; staging remains120 with its same pending
selection and excludes the three production-only migrations.

At this earlier SQL checkpoint the exact approved runtime diff was prepared locally: manifest6c0ca5ee,
preparation_only=false and enabled H&B stock worker/watchdog. The protected source
secret was provisioned in production-readonly at08:34:22Z without logging its value.
Runtime release and the repository enable variable were pending then; the current
entry above records their completed checks, release and enablement. Ordinary
scheduled apply, independent postflight/idempotency and goal closeout remain pending.

**17 November earlier owner decisions - authorization and preflight record:**
The owner separately approved policy/scope, the three exact SQL changes, and
deployment/scheduling in the question reply. The
[authorization receipt](evidence/HB-SHARED-AUTOMATION-OWNER-AUTHORIZATION-2026-11-17.json)
binds the immutable reviewed packet and preparation heade7bdee2e. No permission
needs repeating for that exact scope. Catalogue growth and historical control
recovery/cleanup remain outside authorization; manual apply stays unavailable.

Fresh owner READ ONLY preflight at08:20:08Z confirms CURRENT265 and its expected
fingerprint, exact existing function lineage/ACL, zero H&B parents, requests or
review cards, and unchanged H&B business state. Its timestamp-normalized hash
c90367d4de5024479a818000af5eee91f23dba9b912b69a41552b4b2cd0a3462
also matches the retained earlier snapshot under that same hash contract.
Continue with the existing selected-migration applicator: rollback-only rehearsal,
independent readback, guarded apply, receipt-based closeout, release checks and
the enable variable last. No production mutation has yet occurred at this entry.

The preparation entry below records the state immediately before owner approval.

**17 November H&B existing-offer automation - PREPARATION VERIFIED / OWNER DECISIONS PENDING / NOT ACTIVATED:**
The complete review packet is
[HB-SHARED-AUTOMATION-ACTIVATION-PROPOSAL-2026-11-17.json](evidence/HB-SHARED-AUTOMATION-ACTIVATION-PROPOSAL-2026-11-17.json).
Runtime d5ab176f passes local quick1204/0/3, full3951/0/3 and PR full44038147843;
GitGuardian passes after replacing a synthetic test URI with a passwordless
.invalid fixture. No actual credential was exposed. Isolated PostgreSQL44037623333
passes196/0/0: H&B scope219,217 isolated rows,11 children,25 rejection cases,
parent readiness, replay and exact rollback; the seven legacy profiles still pass.
The SQL and integration runners are byte-identical to its tested6329ab42 revision;
only the synthetic safe-test fixture changed on d5ab176f. The registration suite
isolates its dependencies; full H&B production apply is not claimed.

Fresh native validator READ ONLY on d5ab176f at07:25:57Z again proves217 unchanged
plus2 missing-source reviews,11 valid batches, unchanged business fingerprint and
zero writes/approvals/applies. Immutable evidence: native-d5ab176f-20261117T072547128Z.
Read-only active-parent RPC at07:35:09Z reports no active H&B parent. The dedicated
validator cannot directly inspect FAILED parents, execution requests or the owner
migration ledger; the existing privileged preflight must verify these before any
activation, without automatic close/recovery. Main/Production remains9ec8b226.

The packet contains exact before/after configuration hashes and an unapplied
activation diff. A second unapplied selection diff reuses apply-selected-migrations:
three exact SQL files, rollback-only rehearsal before apply,265->268 derivation and
the existing receipt-based repository closeout before runtime activation. Its
offline overlay proves unchanged staging bindings/pending selections and accepted
transaction wrappers. Actual production selectors remain CURRENT265/pending=[].
No owner credential was loaded, no SQL promoted/applied and no variable/secret set.
Policy/scope, production SQL and deployment/schedule decisions remain separate.
Preparation is ready for review; the goal is not LIVE VERIFIED or complete.

The following records the verified preparation and historical resume evidence.
The owner explicitly resumed the existing goal. Clean head1661654f and all PR539
checks pass, including full43957314136. Main and successful Production7801184951
remain9ec8b226. Fresh native validator READ ONLY at06:54:45Z again accounts for
219 offers:217 VERIFY_NO_CHANGE and2 SOURCE_VARIANT_MISSING reviews. All11 batches
pass; the independent business fingerprint remainsb578023747ed6cb434df072b5145f4dd551dc32a99efe064177d173b7e715048.
Immutable evidence: native-1661654f-20261117T065435667Z. Production function
metadata at06:56:07Z matches the prior lineage; H&B registration and the proposed
parent profile registry remain absent. Zero database/control writes or approvals.
Isolated PostgreSQL CI44034764700 passes196/0/0. The parent-profile proposal now
has real PostgreSQL proof: all7 legacy profiles retain eligibility,16 requires
the exact proposed activated manifest,8 unknown profiles are denied and rollback
preserves all decisions/control state. No historical control cleanup is reused.

The H&B registration proposal20261117212000 reuses the existing control tables,
manifest validator, parent/child approval and executor. Its static frozen boundary
is production-only, pins all219 IDs, requires the existing parent approval entry
point to be ready before inserting any control row, and forbids catalogue/mapping,
affiliate-URL, delivery and hard-price mutations. It has an exact lineage/ACL/target
rollback; it remains outside migration selectors. PostgreSQL proof is recorded above.

The existing shared workflow now declares one YAML-anchored step sequence for
Gladiator and H&B. Fit House/10 Reps runtime pins are unchanged; H&B runs after
Gladiator in the same production-write lane and has no manual apply. Its job is
disabled unless HOLLAND_BARRETT_REFRESH_ENABLED=true; the preparation profile and
unapproved manifest independently deny writes. The existing queue worker receives
only the required profile credential/source bindings; adapter16 remains disabled.
The source URL remains a protected secret, never a committed address.

Watchdog preparation registers14 profiles with13 active and16 explicitly disabled;
disabled IDs are reported and excluded from database/history/artifact requests.
H&B's proposed backlog is limited to exact offers4661/4678, with no allowed failure
codes; it is not an owner-approved active allowance. Shared artifact prefixes are
profile data and prevent cross-retailer evidence selection. The pre-existing
Gladiator monitor's old shadow job/apply-step bindings were reconciled against
successful ordinary production43929759455; debt limits and failure policies stay
unchanged. Regression tests bind both profiles to actual resolved workflow steps.

Preparation tests cover the shared sequence, scheduled/manual guards, credential
isolation and alias precedence; required full gates and H&B SQL proof now pass.
No SQL or activation is authorized by resume.

Before owner activation, prepare and verify this exact sequence:

1. Policy/scope decision:219 existing offers only; preserve source identity,
   delivery/affiliate URLs and catalogue records. Missing/unsafe rows remain
   reviews; approve any exact monitored exceptions separately. Catalogue growth
   remains deferred and uses the existing reviewed importer later.
2. Review exact forward/rollback hashes for the publication prerequisite,
   parent-profile registration and H&B control boundary. Production SQL needs a
   separate owner decision, the existing selected-migration applicator and a fresh
   lineage/security readback; no old recovery
   or cleanup SQL is included. Rollback removes/reverts only exact functions and
   preserves decisions/business/control records; stop first if any active parent
   or in-flight execution requires separate recovery.
3. After SQL approval/proof and receipt-based CURRENT268/pending=[] closeout, a
   separately reviewed activation diff changes the
   existing manifest authorization to OWNER_APPROVED/true and its SHA to6c0ca5ee,
   profile preparation_only=false, the existing publication/worker registration
   and watchdog16 to enabled, and the protected feed secret. No approval status
   or record is changed here by this preparation.
4. Approve scheduled execution separately. Enable only the existing job's variable
   after fresh source/native validation and owner-approved activation checks.
   Manual apply remains unavailable. Never dispatch another retailer or repeat61
   imports. Independent baseline/postflight, fresh idempotency and subsequent
   ordinary scheduled evidence are required before LIVE VERIFIED.

The saved checkpoint below is historical; the current entry above governs resume.

**16 November historical safe pause / NOT ACTIVATED:**
The owner is finishing for today and requested a safe pause until tomorrow.
The goal is paused, not complete. Verified runtime headcded284d is saved in
draft PR539: quick1202/0/3, full3947/0/3 and CI43951814405 PASS. Fresh native
validator READ ONLY at20:39:24Z again passes11 batches/217 unchanged rows plus
2 missing-source reviews, with the same unchanged business fingerprint and0
writes. Its immutable evidence directory is native-cded284d-20261116T203914469Z.

Resume from the unfinished parent-profile SQL proposal20261116211000 and its
rollback/extended existing PostgreSQL runner. These are WIP: local JavaScript
loads, but Docker is unavailable and the new SQL has not run on PostgreSQL.
They remain outside automatic migration selection and have not been installed.
The proposed activated-manifest SHA is a projected artifact, not owner approval.
H&B control registration still needs implementation, followed by shared workflow/
watchdog wiring and the complete activation pack. First refresh Git/CI, ledger,
production metadata and source evidence; do not treat today's feed as tomorrow's
fresh evidence or repeat completed imports. Publication, worker and profile
execution stay disabled. No activation decision or permission was granted.

The owner-designated goal reuses the current shared offer-sync engine and the
completed Gladiator integration pattern; catalogue expansion is deferred. Fresh
validator READ ONLY at19:11:49Z confirms H&B219 mappings/offers,219 histories and
0 daily confirmations. Main/Production remains9ec8b226. Existing owner decisions,
24 OWNER_REVIEW,15 BLOCKED and prior NO/UNSURE are preserved; no import is repeated.

Partnerize is connected as a source-kind adapter in the existing shared engine.
The new H&B row manifest pins the exact219 existing IDs and219 source identity
seals. It remains OWNER_APPROVAL_REQUIRED, production_apply=false, with the
profile preparation_only=true. Every mutating role call fails before loading a
credential; changing the profile flag alone cannot bypass manifest authority.
No publisher/worker registration, watchdog policy or schedule is activated.

The bounded reader preserves literal quotes, UTF-8, textual SKU/raw GTIN, exact
GBP prices and known source delivery. Unknown currency/price/delivery/stock,
identity drift and delivery-policy drift remain explicit read-only review rows;
safe siblings use existing plan builders. Stored merchant and affiliate URLs,
null external_options, catalogue identities, history semantics and approval=false
remain intact. Source snapshots stay in the existing protected artifact path;
no storage backend or executor is added. The URL fingerprint binds the valid
HTTPS endpoint. Only the trailing NUL terminator in Windows download metadata
was decoded offline; the runtime still rejects raw controls and never logs the
authenticated address.

Retained rehearsal:4732 records,219 exact raw GTIN/merchant URL matches and
219 VERIFY_NO_CHANGE, with4513 report-only discoveries. Fresh source retrieved
at19:27:41Z has4711 records and217 unchanged verified mapped rows. SKUs009072
(offer4661) and079395 (offer4678) are absent and remain SOURCE_VARIANT_MISSING
review rows; no OOS transition is inferred. All219 are accounted for. Supplier
generation/per-product update time remains unknown; HTTP file Last-Modified is
17:15:46Z. The profile separately rejects files older than24 hours, unknown file
age and future dates, so a new retrieval cannot disguise an old source file.
The first rehearsal used the shared classifier; the subsequent native validation
below proves the complete current builder/validator path without execution.

The prerequisite common publication incident43846470049 is reproduced exactly:
16 commercial REFRESH bindings are flat;22 noncommercial rows have no binding.
The preparation-only SQL proposal resolves flat/nested once at the existing
publication boundary, rejects hybrids and retains the stored representation.
Identity, money, URL, before-state, owner-decision, role/ACL, audit, atomicity and
zero-catalogue-write checks remain intact. Forward SQL stays in supabase/proposals,
outside both automatic selectors; the guarded exact-function rollback is retained.
Live READ ONLY metadata at18:15:59Z confirms function SHA
0a5b87716f638fbadeb6fdea9091c414db580a002c0dd2d7597e56d61db8fbf2.

Isolated integration43937059837 on92e67034 passes196/0/0, including both publication
representations,38/16/22 partition,36 negative cases, owner immutability, replay,
whole-request rollback and function rollback. The preceding two runs passed that
regression but failed in owner-withdrawal's temporary startup socket. That runner
now reuses waitForStablePostgres with container-loopback TCP, excluding the image's
temporary Unix-only initialization server; its lifecycle/business assertions all
pass. No test was removed or weakened. Local Docker remains unavailable.

Profile-stage local quick1199/0/3 and full3940/0/3 pass; Guardian passes before evidence.
The reviewed inventory is364, including14 source/transport/classifier cases and
8 H&B profile/builder cases in quick/full. Full219-row synthetic runs verify
price, stock, compound changes, history,217/2 partitioning, unsafe sibling
isolation, source-file freshness, collapse and the preparation authority boundary.
Existing retailer configurations and SQL migration selection remain unchanged.

Fresh native READ ONLY dry-run on exact515b102f at19:48:20Z passes11 validator
batches/217 rows; all217 are VERIFY_NO_CHANGE, with the same2 missing-source
review rows. All validator sessions prove the dedicated login/role,ro=on and
SAFE_UPDATE=null. Independent before/after H&B business fingerprint is unchanged:
b578023747ed6cb434df072b5145f4dd551dc32a99efe064177d173b7e715048.
No control row, approval, apply or business write occurred. Fresh catalogue
metadata confirms no installed H&B/Partnerize registration function. Native
success proves structural readiness of this bounded path, not owner authorization.

The current bounded code stage connects the existing publisher/profile, disabled
stock worker registration, admin capabilities and read-only postflight scope.
Source, identity, delivery, hard-price and aggregate-policy exceptions produce
KEEP_UNCHANGED review cards with retained evidence and no executable offer.
Publication in both ordinary/retry modes stops before credentials while the
profile is in preparation; active worker adapters remain the same five. H&B's
two-capture hard-price authorization is explicitly disabled, and its confirmation
fingerprint also binds GTIN, delivery, validation and raw unknown stock. Existing
retailer behavior remains under its prior settings. Quick1202/0/3 and
full3947/0/3 pass, including the complete new publication round-trip; no test
inventory file was added or removed at this stage.

Live shared-contract READ ONLY at20:28:12Z identifies the remaining SQL gate:
prepare_sequential_retailer_offer_sync_parent_approval still has the exact closed
retailer list4,5,7,8,9,14,15 and its matching slug CASE;16 is not authorized.
Current function SHA36ec800fd0056c5d556138ef3fe75f5dda627cd6fc6d193f2dc08ce6c1f23309
is retained with the original owner/ACL/security definition. Batch approval and
execution already delegate to the existing shared internal functions. Do not
bypass the parent approval or repeat Gladiator's historical failed-parent cleanup.

Next: prepare the exact H&B control-registration boundary and a registry-based
extension of the existing parent approval, preserving existing eligibility and
every role/workflow/expiry/state guard; finish watchdog/shared-workflow wiring.
Then repeat the fresh native read-only proof on the final prepared head. Prepare
the complete activation pack before requesting separate exact owner approval for
production policy, registration/migration and scheduled apply. No production SQL,
control registration, approval, retailer dispatch or business write occurred.
RA-004 remains BLOCKED and SEO priorities are unchanged. See the
[bounded preparation evidence](evidence/HB-SHARED-AUTOMATION-PREPARATION-2026-11-16.json).

**15 November reviewed new-product identity â€” PRODUCTION SQL VERIFIED / REPOSITORY CLOSEOUT:**
PR537 tested head3bd8862234125ed1654ddd78ed3a15ce2c737f55 merged once as
a62c439cf46b9c5703d7bb163cd681be5a4a8c2b at07:30:18Z; exact Production
deployment7800248296 succeeded at07:31:14Z. Temporary vercel.json was removed
entirely; main had no settings in that file. Final quick1177/0/3 and
full3914/0/3 pass (PASS/FAIL/SKIP); GitHub full, Guardian, baseline, GitGuardian
and Preview pass. Real isolated PostgreSQL43689411828 passes195/0/0 on the
exact final PR head, preserving V2/V3, genuine conflict rollback and replay.

The owner authorized one standard rollback-only rehearsal and one guarded
apply of20261114213000, SHA256
343425521c09d402e7dd59f4d49964ad3803630481864fcc02adccf0e118c590.
Rehearsal PASS/committed=false was independently verified against all210
function hashes/owners/ACL, ledger264 and protected catalogue data. Apply
PASS/committed=true recorded exactly one migration, ledger265 fingerprint
cc72cabf7c6ec9c9b8b86ce0b3d8261e368cce62c638b8cc8f7b40fe745e98e6.
Exactly the approved two functions changed and one owner-only overload was
added; all other functions, existing metadata and catalogue contents remain
unchanged. The production read-only validator accepts005646's intended new
Magnesium Citrate parent, rejects the Biotin325 slug collision and denies a
caller-supplied private created-parent ID. No commercial approval or import.

This closeout consumes the pending binding using the runner's authoritative
[repository receipt](evidence/REVIEWED-NEW-PRODUCT-IDENTITY-PRODUCTION-265-CLOSEOUT-2026-11-15.json).
Historical264 and earlier fixtures/receipts are frozen explicitly. Staging
configuration and SQL bytes are unchanged. SQL must not run again for closeout.
H&B91/91/91, Six Pack223 PENDING, Discount, PR532, legacy145/mapping120/offer155/
review702 and completed Solgar/Huel records are preserved. The new parent and
variant IDs for005646/001409 remain unknown. The latter needs the first actual
receipt, fresh baseline, new sealed DRAFT and separate exact commercial approval.

Automation preflight inventories38 active GitHub registrations (37 files on
main; one historical V3 proof registration),18 scheduled workflows including
14 retailer/platform workflows, and all14 production retailers. Shared runtime
bindings require only the standard CURRENT265 closeout, with no workflow,
schedule, permissions or retailer-policy edits. Existing watchdog43684613262
already failed before release for worker scheduling delay and retailer backlog;
Discount43601564750's pre-existing identity failure is not repaired here.
Normal scheduled post-migration runtime must be reported PENDING until observed;
final compatibility evidence and actual outcomes belong to the release handoff.
No commercial dispatch, Six Pack/Discount operation or new monitor is added.
See the [database verification](evidence/REVIEWED-NEW-PRODUCT-IDENTITY-PRODUCTION-265-VERIFICATION-2026-11-15.json).

**14 November reviewed V2 new-product identity correction â€” PROPOSED / NOT DEPLOYED:**
The owner-scoped correction reuses the preserved Solgar collision evidence.
Current main/Production is efbe06a1d8531cee9590133886c122a22265470a,
CURRENT264 pending=[], with H&B91 mappings/91 offers/91 initial histories.
The completed005662/005637/003518 imports are not repeated.

A V2 NEW plan must create a genuinely absent parent. Any normalized-name or
slug collision, including an identical existing parent, requires an explicit
existing-product plan. The existing full private V2 identity validator gains
an owner-only overload for checking the actual just-created parent; public
preflight/approval cannot provide that ID. The existing executor uses INSERT's
generated ID for V2 NEW plans and reuses the same complete identity checks
after creation. A count variant must agree with its parent's dosage format.
An independent in-memory probe also reproduces a resealed plan whose new-parent
identity differs from its reviewed manifest row. Existing V2 package validation
now binds name, brand, category, format and canonical approval name exactly;
the SQL boundary checks the declared canonical name as well. V1/V3 package
contracts retain their existing behavior.
V3, legacy paths, approvals, sealed-plan bindings and commercial refresh remain
under their existing contracts. No retailer or product-family exception is added.

Exactly one forward-only migration20261114213000 is prepared, hash-bound as
pending for production and excluded from staging's absent V2 lineage. Ledger
values and historical migration bytes/receipts are unchanged. This branch is
not deployed and does not declare migration265 applied. The existing isolated
PostgreSQL Quality Gate43686185910 passes195/195 with zero skips on
9dbd2b93334e6dc6095cb7729005d3f06ba78989. It verifies the actual Solgar60/120
pair, post-create conflict rollback, private-role boundaries and genuine V3
new-parent approval/execution. Earlier failed fixture attempts are retained
as diagnostic evidence; only this completed receipt proves the final contract.

Local quick1177 PASS/0 FAIL/3 existing SKIPs and full3914 PASS/0 FAIL/3 existing artifact-dependent SKIPs
pass, including TypeScript, ESLint, production build with verified system CA,
baseline validation and Project Guardian. The362-file test inventory seal is
unchanged. Local PostgreSQL execution is SKIP because Docker is unavailable;
static tests are not substituted for actual database evidence.

Fresh authenticated Partnerize retrieval2026-11-15T06:33:22.892Z preserves both selected
Magnesium Citrate source rows.005646/60 tablets and001409/120 tablets remain
PRODUCTION_SQL_NOT_DEPLOYED. One new parent and two count variants are the
future intended structure. Only the first anchor can be sealed now; the
second explicit-existing-parent plan requires the actual future generated ID,
a fresh readback, a new sealed DRAFT and its own exact approval. No ID is
invented and no implicit reuse or new dependency mechanism is introduced.

The branch-only vercel.json prevents preview deployment during isolated CI;
remove it and revalidate before a separately authorized release. No merge,
deployment, production/staging SQL write, migration execution, approval or
import occurs here. PR532, legacy145/review702, Six Pack, Discount, existing
H&B91 offers, RA-001, suspended RA-004 and SEO priorities remain unchanged.
See the [scoped contract evidence](evidence/REVIEWED-NEW-PRODUCT-IDENTITY-2026-11-14.json).

**14 November Solgar shared V2 guard recovery â€” CODE COMPLETE / DRAFT ONLY:**
The owner-scoped five-candidate task reuses the sealed manufacturer evidence;
no new family audit is performed. Main/Production remains
ba3d4590af441d84a46df977e2c6310b051c67c8, CURRENT264 pending=[], H&B88/88/88.
Fresh authenticated Partnerize retrieval19:05:04.083Z has unchanged selected
rows, TLS enabled and unknown supplier generation time; backlog remains233.

The new-parent policy now reuses the same reviewed retailer-slug resolution as
lookup, closing the remaining display-name derivation without an alias table.
Tablet/capsule family comparison removes only explicit bottle counts, preserves
potency/formulation/release/form, normalizes vegetable-capsule spelling and
compares brand prefixes only against the separately checked canonical brand.
Exact count/format checks and fallback row identities retain sellable-unit
distinctions. No writer, approval, executor or SQL function is changed. The
existing frozen importer hash is reviewed and resealed for this exact change;
other frozen components remain unchanged.

Focused21/21 and related441/441 pass. Quick1175 PASS/0 FAIL/3 existing SKIPs and
full3909 PASS/0 FAIL/3 existing SKIPs pass, including TypeScript, ESLint, Guardian,
baseline validation and an isolated production build with normal TLS/system CA.
The362-file inventory was reviewed and its seal remains unchanged. Local SQL
integration reports3 static PASS/3 Docker-dependent SKIPs; these are not local
PostgreSQL execution evidence. Remote checks belong to the single Draft PR.

All five isolated native dry-runs and full deployed V2 READ ONLY validations
pass technically. Only005662â†’325,005637â†’374 and003518â†’396 form the final sealed
three-row DRAFT, CONDITIONALLY_READY_AFTER_RELEASE. It proposes0 products,
3 non-Default variants and3 mappings/offers/initial histories, H&B88â†’91.
Actual approved-package CLI preflight and execution remain closed to release
and a later real owner authorization; no fake approval is created.

005646/001409 remain NEW_PRODUCT_CONTRACT_BLOCKED. Existing V2 can nominally
create a parent/first variant and later add a sibling using a fresh actual ID,
but a READ ONLY negative probe accepts a proposed new-parent slug colliding
with a different existing family. The selected executor reuses a parent by
normalized name OR slug without a matching V2 actual-parent identity check.
No apply/rehearsal is executed. Both Magnesium Citrate candidates are excluded
from the commercial DRAFT; their diagnostic plans must never be approved.
The smallest follow-up is hardening the existing SQL collision/reuse contract
with isolated PostgreSQL regressions, not adding another creation mechanism.
No SQL migration is required for the two JS fixes, prepared or applied here.

The branch-only temporary vercel.json suppresses deployment for this exact
Draft branch; remove it and revalidate before any separately authorized merge.
No merge/deploy, database write, approval, import, GTIN rewrite, canonical edit,
retailer operation, workflow change or automatic H&B refresh occurs. PR532,
legacy145/mapping120/offer155/review702, HuelChocolate101393, completed Huel,
Six Pack, Discount, RA-001, suspended RA-004 and SEO priorities are unchanged.
See the [scoped evidence and DRAFT hashes](evidence/HB-SOLGAR-V2-GUARD-RECOVERY-2026-11-14.json).

**14 November Huel family guard recovery â€” CODE COMPLETE / DRAFT ONLY:**
The owner-authorized follow-up reuses the preserved11-case investigation and
243-SKU backlog. Current main/Production remains515bda7805cc4b78d2ab3fedb68c7346e9d591fd;
READ ONLY production verifies CURRENT264 pending=[] and H&B78/78/78.
Fresh authenticated Partnerize retrieval15:32:41.153Z preserves all11 source
rows; supplier generation time remains unknown. No full-feed rematching occurs.

The existing shared family key now folds complete-meal descriptors only in
liquid-meal contexts and removes the complete Vanilla Matcha flavour phrase
there. The existing flavour parser recognizes Vanilla Matcha before Vanilla.
Standalone matcha, Lite/Black/other formula lines, versions and unknown
qualifiers remain meaningful. Brand, parent, format, flavour, volume, pack,
GTIN, mapping, duplicate and Default guards remain independently enforced.
No retailer/SKU exception, importer, approval mechanism or migration is added.

Focused28/28, V2/V3-related contracts412/412, quick599/599 and full3902 PASS,
0 FAIL,3 existing artifact-dependent SKIPs pass, including TypeScript, ESLint,
Project Guardian and production build with normal TLS/system CA trust. The
362-file inventory remains unchanged. Local PostgreSQL tests report3 SKIPs
because Docker is unavailable; the2 other integration-file tests pass, which
is not PostgreSQL execution evidence. Remote CI/security results belong to
the single Draft PR; no remote integration PASS is inferred here.

Corrected local dry-run and the complete deployed V2 SQL READ ONLY validator
pass11/11 technically. Chocolate SKU101393 remains REVIEW: H&B sucralose and
manufacturer-help stevia descriptions conflict. It is excluded from the one
ten-row commercial DRAFT. That package passes10/10 SQL, exact sealed replay,
fingerprint and selected create_variant executor-identity checks. It proposes
ten missing non-Default variants under existing parents1313/1314, zero new
products and ten mappings/offers/initial histories, conditionally H&B78â†’88.
No candidate is READY_FOR_OWNER_APPROVAL on deployed code. Approved-package
CLI preflight remains closed to the real owner approval; no fake approval,
approver call or apply was used. Release must precede fresh final preflight
and a separate commercial owner authorization. Chocolate does not block ten.

The temporary vercel.json disables preview only for this feature branch;
remove it before any future merge. No merge, deployment, production/staging
write, approval or import occurs in this task. PR532, legacy145/065462/review702,
Six Pack, Discount, prior NO/UNSURE decisions, RA-001, suspended RA-004 and SEO
priorities remain unchanged. Solgar is not investigated. See the
[bounded evidence and DRAFT fingerprints](evidence/HB-HUEL-FAMILY-GUARD-2026-11-14.json).
Older checkpoints below remain historical; the six PR534 offers are already
imported and are not repeated by this sprint.

**14 November targeted protein-family correction â€” CODE COMPLETE / DRAFT ONLY:**
The separately authorized six-SKU investigation reused the existing backlog and
manufacturer evidence, then authenticated fresh Partnerize evidence and current
production READ ONLY state. H&B remains72/72/72, CURRENT264 pending=[]. All six
rejections reproduce on deployed main225a8c9a; official manufacturer GTIN/variant
groupings establish the proposed units under existing parents7/178/743. No
historical NO or UNSURE is overridden and no canonical target is replaced.

The existing shared family key now removes complete decimal measures before
punctuation normalization, folds the redundant whey-protein descriptor and
three compound protein-flavour phrases, and recognizes only the complete
trailing ISO-XP whey-isolate expansion. Other formulation qualifiers remain
distinct; PR531 bar-flavour behavior and independent identity checks remain.
Focused22/22 and quick599/599 pass; full reports3896 PASS,0 FAIL and3 existing
10 Reps artifact-dependent SKIPs, including TypeScript, ESLint, baseline
validation and an isolated production build. The existing362-file test
inventory was reviewed and revalidated without adding or dropping a test file.

The two minimum shipping DRAFT packages (five free-delivery rows and one3.49GBP
row) pass corrected dry-run and deployed V2 SQL READ ONLY6/6. All six are
CONDITIONALLY_READY_AFTER_CODE_RELEASE; none is READY_ON_CURRENT_MAIN. No owner
approval, technical approval, import, migration or deployment is authorized by
this checkpoint. The isolated feature branch suppresses its own preview through
the existing Vercel branch setting. PR532, legacy145/065462/review702, the previous
six completed variants, Six Pack and Discount remain untouched. RA-001/RA-004
and SEO priorities are unchanged. See the [bounded evidence and exact DRAFT
fingerprints](evidence/HB-FAMILY-GUARD-2026-11-14.json). Final remote CI/security
results belong to the one Draft PR; production release and commercial execution
remain separately gated.

**13 November PR531 release preparation â€” OWNER AUTHORIZED / PRODUCTION VERIFICATION PENDING:**
The owner authorized final cleanup, mandatory verification, exactly one squash
merge and production verification of the existing shared correction. Commercial
execution of Soft cartons037527/037563/037613 remains separately gated;
Classic work does not block this shared correction. Compound flavour
phrases Caramel Cashew/Rocky Road are removed from family keys only in explicit
bar-name context. Exact flavour, unit, pack, canonical-target and GTIN contracts
remain independent. Existing gram/bar variants derive total mass from per-bar
size and pack_count; current read projections carry that field, PDP facts show
12 Ã—55g (660g total), and bar comparison/offer labels retain exact packs.
No stored sizes, verification flags, query count, indexing gate or runtime
architecture is changed. Existing focused tests, quick/full gates, TypeScript,
ESLint and isolated build pass. Real local V2 SQL scenarios remain explicitly
SKIPPED because Docker/local PostgreSQL is unavailable; live full V2 SQL READ ONLY
accepts all three combined variant+mapping+offer+history plans without writes.

Authenticated Partnerize capture2026-11-13T14:12:24.237Z retains exact manufacturer
carton GTINs, GBP32+0 and in-stock for all three. Supplier generation time remains
unknown. One sealed three-row DRAFT requires a separately authorized code release,
fresh production/source preflight and exact canonical/commercial owner approval.
The owner additionally confirmed legacy151/145 as Caramel Cashew Single55g in
the visual handoff. This is identity evidence only: review702 remains PENDING,
canonical fields/mapping120/offer155 remain unchanged, and all four Classic rows
stay REVIEW for their separate guarded follow-up. CURRENT264/pending=[] and
H&B60/60/60 are the read-only baseline. No commercial or technical approval,
import, workflow dispatch or migration is authorized by this code release.
The original main has no Vercel configuration. Its temporary branch-only
suppression file is removed entirely, restoring native preview/production
deployment. Final-head CI, exact squash/deployment SHA and independent read-only
postflight receipts are required before reporting release completion; preserve
them under `tmp/retailer-feeds/pr531-release-20261113/`. RA-001, suspended RA-004
and SEO priorities remain unchanged.
See [bounded preparation evidence](evidence/BAREBELLS-SOFT-SHARED-PREPARATION-2026-11-13.json).

**13 November PR530 release preparation â€” OWNER AUTHORIZED / PRODUCTION VERIFICATION PENDING:**
The owner authorized cleanup, verification, squash merge and production postflight
of this existing correction; commercial imports and approvals remain prohibited.
The base has no Vercel configuration. The temporary branch-only deployment
suppression is removed in full, restoring native preview/production deployment.
Focused regressions additionally reject wrong explicit product and variant IDs.
Independent production READ ONLY checks at `2026-11-13T07:09:31.822Z` accept both
prepared V2 plans and reject invalid-checksum and conflicting-canonical GTINs
through the deployed full SQL validator. The ordinary importer dry-run does not
validate GTIN checksums; that existing mandatory V2 SQL boundary is unchanged.
The release must retain the final-head CI, exact squash deployment and independent
read-only postflight receipts before declaring production verification complete.
No new SQL, workflow, importer or commercial authority is introduced.

**13 November generic cream-flavour preparation â€” HISTORICAL LOCAL VERIFICATION:**
The shared safe-create cream-word check incorrectly excluded an exact existing
protein variant named Vanilla Ice Cream. The narrow generic correction removes
only recognised flavour phrases from that one exclusion check in protein-powder
evidence. Cosmetic evidence, remaining cream words, all other exclusions and the
existing category/GTIN/variant guards are preserved. No retailer-specific rule,
SQL change or new importer is introduced. Five regression tests cover flavours,
cosmetics, exclusions and exact existing identity protections. Quick/full gates,
TypeScript, ESLint and the isolated build pass; the new test file is registered
and the complete 362-file test inventory is resealed.

READ ONLY production evidence confirms CURRENT264, pending=[] and H&B16 at
50 mappings/offers/initial histories, with existing commercial/control data,
SQL functions, Six Pack223 PENDING cards and Discount unchanged. Authenticated
Partnerize capture `2026-11-13T06:30:48.172Z` contains4691 rows; supplier generation
time remains unknown. SKU065569 maps to296/790, GBP63.70+0, in stock, and passes
the deployed classifier and full V2 read-only contract. SKU111790 maps to1371/4055,
GBP48+0, in stock: deployed code still blocks it, while the prepared correction
and full SQL read-only validation pass. One sealed two-row free-shipping DRAFT
retains separate commercial approval requirements; no OWNER_APPROVED manifest,
technical approval or apply was created.111790 remains conditional on a separately
authorized code release and production verification, followed by fresh preflight.

Temporary native Vercel configuration disabled automatic deployment only for the
original draft branch to honor its no-deployment boundary; the owner-authorized
release cleanup above removes it. The72 human-review cases and all historical NO/UNSURE
decisions remain unchanged; the next focused evidence pass is the eight Applied
Nutrition barcode/version cases. RA-001, suspended RA-004 and SEO priorities stay
unchanged. See [preparation evidence](evidence/CREAM-FLAVOUR-TWO-CANDIDATE-PREPARATION-2026-11-13.json).

**12 November reviewed GTIN migration264 â€” DATABASE VERIFIED / REPOSITORY CLOSEOUT PREPARED:**
Owner-authorized standard runner rehearsal PASS (`committed:false`) rolled back;
independent readback found all207 original functions, owners and ACL unchanged.
One guarded apply PASS (`committed:true`) then advanced production263 to264,
fingerprint `63b783c65666e95231ec613abf403fead03c474eaa8149cc89739c992c3e8cda`.
Exact approved SQL SHA remains `d5a9a19e34ea2bc78dc8bdc331b6c85680d5c1efd0ef40a1f022ea58979550cf`.
Only the five intended functions changed; commercial and control-table hashes
remain unchanged. H&B16 remains2/2 and Six Pack retains223 PENDING cards;
Discount is unchanged and deferred. Live READ ONLY V2 validation accepts39
previously conditional candidates and retains062468 in REVIEW;065569 still
requires commercial approval and the broader279 REVIEW decisions remain.
No approvals, commercial imports, refresh/publication reruns or staging SQL.
This repository closeout reconciles the production binding and fixtures to
CURRENT264 with pending=[]. Its release is verified by the PR/main checks and
matching production deployment metadata. Historical preparation records remain. See the [actual runner closeout receipt](evidence/REVIEWED-GTIN-PRODUCTION-264-CLOSEOUT-2026-11-12.json)
and [rollback, apply and independent verification](evidence/REVIEWED-GTIN-PRODUCTION-264-VERIFICATION-2026-11-12.json).
RA-001, suspended RA-004 and SEO priorities are unchanged.

**12 November reviewed cross-retailer GTIN contract â€” LOCAL VERIFIED / NOT DEPLOYED:**
Production remains on main `eb4dd1b63adff40849f35af62e73dec1cd22524c`, CURRENT263,
with H&B16 mappings/offers2/2. Read-only closeout confirms both prior offers and
initial histories unchanged. No import, approval, migration, schedule or refresh
was executed in this preparation task.

The reviewed V2 approval validator rejected every other-retailer GTIN peer,
including an identical product/variant binding. Its earlier generic read-only
RPC did not run that reviewed identity contract. V3 had the same cross-retailer
GTIN predicate. One private GTIN validator now permits only exact cross-retailer
canonical identity, retains same-retailer/source and cross-target conflicts,
checks existing GTIN consistency/checksum and compares zero-extended codes.
V2 read-only preflight and its existing approval boundary share the complete
identity validator; the package executor validates all sealed plans before any
approval. V3 keeps its envelope, role, approval and idempotent replay contracts.

Forward migration `20261112130000_align_reviewed_catalogue_gtin_identity.sql`
is prepared, pinned and pending for separately authorized production execution;
it is excluded from the staging lineage without the V2 runtime. Frozen ledgers,
existing SQL approvals, importer, retailer workflows and search are unchanged.
Quick/full Quality Gates pass; local PostgreSQL covers V2 and both V3 lineages,
cross-retailer acceptance, genuine conflicts and rollback/replay protection.

Fresh4685-row Partnerize evidence gives39 READY conditional on the unapplied
correction,1 REVIEW (`062468`, UPC/EAN resolves to another canonical target),
and0 REJECTED among the remaining40. All12 earlier cross-retailer cases pass;
the other28 split27/1. The remaining feed4643 rows yields1 additional exact
identity candidate,279 REVIEW,2016 NO_MATCH and2347 EXCLUDED. Existing owner
decisions and source discrepancies are retained; no matching result is an
approval. Reuse batches of at most200 and shipping-specific V2 manifests.
Resolve the identity review and maximize existing-catalogue coverage before
any separately scoped refresh activation. No refresh automation is built here.
See [preparation evidence](evidence/REVIEWED-CROSS-RETAILER-GTIN-PREPARATION-2026-11-12.json).
RA-001, suspended RA-004 and the SEO priority order are unchanged.

**11 November H&B ID16 canary compatibility â€” LOCAL DRY-RUN PASS / NOT RELEASED:**
Main remains `ff3a7c96b07fd52242de8845a95d7600e9556f48`. The earlier owner-approved
identity-only bootstrap is complete: retailer16 is `Holland & Barrett`, persisted
slug `holland-barrett`. This task neither repeats bootstrap nor changes that row.
The existing reviewed importer now resolves its declared manifest slug instead
of deriving another identity from the display name; undeclared legacy lookup is
unchanged and an absent declared retailer fails closed. Existing package/state
gates retain the exact retailer-ID binding. No identity or GTIN guard changes.

The deployed V2 read-only RPC returns `{plan_kind:"feed",retailer_id:16}`;
the shared JS consumer previously required V3's `valid:true` response instead.
The same consumer now checks V2's exact two-field success shape against the plan,
rejects missing/contradictory identities and propagates SQL errors. V3 retains its
explicit validity flag and authorization-envelope RPC. SQL and privileges are
unchanged; no compatibility wrapper or second validation path was introduced.

Protected production READ ONLY validation at `2026-11-11T20:26:04Z` passed one
existing V2 `map_existing_variant` plan: source SKU065972, product742, variant795,
GTIN5056555202128, single250g Cherry & Apple, GBP14.40+3.49=17.89, in stock.
Merchant and original Partnerize URLs remain separate and destination-bound.
Actual H&B mappings/offers remain0/0. The feed4689-row snapshot retains SHA
`cb20399b295d17d7d7db328deba8cbf0e73fd29bafa71747300de5c495750834`;
its generation time is unknown. Capture/inspection time is not generation time.
Focused existing suites pass339 tests, including three new regression cases.
The existing importer whole-file test pin is resealed only for the reviewed
lookup change; classifier, reader, executor and SQL pins are unchanged.

The one-row manifest remains `DRAFT_AWAITING_OWNER_APPROVAL`; local CSV/plan/input
hashes and read-only evidence are retained under
`tmp/retailer-feeds/holland-barrett-canary-065972/blocker-resolution-20261111/`.
Release review, owner manifest authorization and the existing guarded approval/
execution gates remain required. No production/STAGING writes, commercial
approval, mapping/offer creation, migration, dispatch or Six Pack change occurred
in this task. RA-001, suspended RA-004 and SEO-20 priority remain unchanged.

**11 November shared affiliate URL SQL â€” COMMITTED / REPOSITORY CLOSEOUT PREPARED:**
Starting main is `730ac3876554162da85285333cc85720fde6189c`. The owner-authorized
existing applicator ran exactly once at `2026-11-11T17:22:05Z` and returned
`PASS / committed:true`. Production ledger advanced from 262 to 263 with actual
readback fingerprint `f8526c3c082662124c678ab26208fc80c54705fd36fb5edee2f9441896fde19c`.
Only `20261110170000_align_reviewed_catalogue_affiliate_url_contract.sql` ran,
with unchanged SHA `97940786dca72e5176b359a2d3811c8fb382320463b0f14664b126005f9af5d0`.
The [actual runner receipt](evidence/HB-AFFILIATE-URL-PRODUCTION-263-CLOSEOUT-2026-11-11.json)
has normalized SHA `93844739a24642abc0f1c99136d7861cc4f9b48d5157e8c3d33fc85f9075cb76`.
Existing postflight returned `POST_APPLY_VERIFIED / CLOSEOUT_REQUIRED`.

Independent read-only postflight at `2026-11-11T17:22:22Z` proved validator SHA
`40f59521fbaa2d062225ed1419e5a17ff11bc92feaece20765ab10632daf3a7c`; OID 70661,
owner postgres, SECURITY DEFINER, postgres-only ACL, search_path and dependencies
are preserved. The other 206 public function definitions/owners/ACLs are unchanged.
Counts and complete row-content digests for products 1399, variants 4070,
mappings 4361, offers 4361, price_history 51152 and retailers 13 match preflight.
H&B retailer/mapping/offer counts remain 0/0/0. No import, approval, publication,
retailer dispatch, STAGING change or Six Pack code/commercial change occurred.

This receipt-driven closeout prepares only the existing repository transitions:
PRODUCTION pending becomes empty; the frozen count/fingerprint becomes the actual
receipt post_state. Historical migration proofs retain their original inventories.
STAGING exclusions/pending and all SQL/runner/runtime/identity guards are unchanged.
Until this closeout is merged and verified on main, main still expects 262 and
normal refreshes can fail closed on ledger drift. This is not a claim that
production repository controls are CURRENT or that automation is fully restored.
RA-001, suspended RA-004 and the SEO priority order remain unchanged.

**11 November Six Pack MerchantReturnPolicy compatibility â€” LOCAL VERIFIED / RELEASE NOT AUTHORIZED:**
Base/main is `f6804e2c152d53fc23fdbbce53fc9b24ca8b5e15`. Failed dry-run
[42993369560](https://github.com/SupplementScout/supplementscout/actions/runs/42993369560),
artifact13843875553, retained complete HTTP200 documents for2819,28570 and7565.
Their verified SHA-256/provenance and five immutable approved bindings are retained
in `scripts/test-fixtures/six-pack-merchant-return-policy-captured-2026-11-11.json`.
The existing `unbuyableParentName` changes only9 added/1 removed production lines:
recognize MerchantReturnPolicy only directly under Organization.hasMerchantReturnPolicy,
with the observed metadata fields and primitive/list shapes. Existing unknown-node,
commercial-property, canonical, identity, source-health and freshness checks remain.
No shared reader, GTIN guard, approval, executor, writer, scope or workflow changes.

The three retained pages use existing UNBUYABLE_SIMPLE_OFFER_UNRESOLVED /
UNBUYABLE_PARENT_VARIANTS_UNRESOLVED isolation. Mapping2241 and2613â€“2615/2674
remain SOURCE_VARIANT_MISSING, proposed_offer=null, without price/stock/URL/freshness
plans or approvals;7565 remains commercially UNVERIFIED. The full-scope local test
combines these3 actual documents with274 existing synthetic pages:504 ACTIVE+2
HISTORICAL,499 fixture plans+5 review, zero execution/writes and unchanged records.
This is not a277-page production capture. Differential parser replay of the same
three retained pages from10 and11November passes6/6; neither replay refreshes data.

The previously verified +2/-1 correction in
`scripts/retailer-active-historical-reconciliation.test.js` is reused byte-for-byte
from `fix/six-pack-deterministic-test-20261110` (SHA-256
`f98daa19a3c67e567b92ea72a88d0675c40533d8a2ac5decb59c97e5e6d60db4`).
Only that test receives context and the established local Date.now mock; no fixture,
capturedAt, assertion, production clock or freshness-policy changes. No branch merge.
Its historical capture exceeded24h against wall time; the test-local correction
restores deterministic replay without treating historical evidence as live.

Current historical reconciliation:11/11 PASS; focused contracts:309/309 PASS.
Existing freshness guard: capture+1s PRODUCT, exactly24h PRODUCT,24h+1ms RETAILER,
future capture RETAILER, all four checked on unchanged retained provenance.
Quick PASS:1119 PASS/0 FAIL/3 pre-existing SKIP. Full PASS:3823 PASS/0 FAIL/3
pre-existing SKIP, all300 safe files through the normal quality gate. TypeScript,
ESLint, isolated production build and baseline migration validation PASS.
Project Guardian passes before/after the checkpoint; inventory remains361 files
with its existing seal. No test files added/renamed or omitted.

Read-only schedule evidence: natural run43006812285 was created11November10:49:24UTC
on unchanged main, long after03:17UTC. It failed SOURCE_CAPTURE with the same three
SOURCE_SCHEMA_MISMATCH products; artifact13849146931 confirms zero writes and
executor/Queue publication were skipped. This is a delayed event, not a new dispatch
by this task. The active schedule has an existing guarded apply path, its own
six-pack-offer-refresh concurrency group, SQL validation, single-use fingerprint-bound
approvals, replay/expected-state checks and postflight/idempotency. These safeguards
do not require a manual dry-run before a valid scheduled apply. An event delivered
after merge can use corrected main and write eligible offers automatically.

No release/production-recovery claim: this task performs no commit,push,PR,merge,
deployment,workflow dispatch,approval,Queue publication or shared database write.
H&B and the original clock-fix worktree are untouched. The combined feature is ready
for a controlled PR after owner authorization. Merge/release authorization must
explicitly accept the existing automatic scheduled apply risk; the unchanged workflow
cannot guarantee a manual dry-run precedes scheduled writes. No schedule is disabled
or modified here. A separately authorized fresh dry-run on corrected main must cover
all277 pages, including previously NOT_REACHED8628; retained/synthetic replay does not
establish present production freshness. Any manual guarded apply needs separate owner
authorization and its own new capture. Old/incomplete artifacts are never applied.
RA-001 unchanged;RA-004 remains suspended; scheduled rollout stability is not advanced.

**10 November final schedule restoration â€” OWNER-APPROVED RELEASE:**
Starting main is `60470af1da8a8a88f2bf0611b60d634b863333f5`. The owner authorizes
one minimal PR, standard squash merge after required checks, the existing normal
scheduled writes/publication, and observation of three natural cycles. Before
merge/main CI/Guardian/Vercel READY this entry is preparation, not a live claim.
After those release gates the status is **ROLLOUT_ENABLED_AWAITING_STABILITY**;
only three verified natural cycles per retailer permit **STABLE**.

The change removes only Fit's explicit schedule veto, restores Six's exact daily
cron, and admits Six's existing publisher after a successful scheduled source job
with all four same-run binding outputs. Manual operations and other retailer jobs
retain their existing contracts. No parser/classifier/executor/SQL/permission,
manifest, approval or schema change; no manual apply, extra dispatch or migration.
Scheduled execution continues to require fresh source/identity checks, ordinary
policy, SQL validation, guarded approval/execution, DB postflight and idempotency.
Six scheduled publication requires the source job's success; a failed catalogue
execution remains a failed workflow. Existing manual captured-review publication
semantics are unchanged. Publication creates pending decisions, not approvals.

Release evidence is the existing10November live read-only runs:
[Fit42794643765](https://github.com/SupplementScout/supplementscout/actions/runs/42794643765)
and [Six42794718703](https://github.com/SupplementScout/supplementscout/actions/runs/42794718703).
Fit284+2 returned246 confirmations/38 review, SQL PASS13 batches; Six504+2
returned293 confirmations/211 review, SQL PASS293 plans. These are dated source
observations, not future runtime expectations. CURRENT262, both exact lifecycle
scopes and absence of active control plans were reconfirmed read-only at10:55UTC.
HOLD1938 remains stock=false;954 requires a new owner stock decision. Six5091 and
4145 remain noncommercial identity review. MASS_OOS, OOS104/OOS1859/EXECUTED1114,
historical decisions, expiry and deduplication remain authoritative. The consumed
historical261 scope is never replayed.

Operational handoff: inspect existing workflow artifacts/Queue and the existing
Automation Reliability Watchdog (`automation-reliability-watchdog.yml`, every six
hours at minute11). Do not add a monitor or substitute manual dispatches. Count
only actual non-skipped `schedule` executions on the released SHA or its approved
successors; GitHub may start a cron late. Planned next cycles (UTC):

| Cycle | Date | Fit House02:47 | Six Pack03:17 |
| --- | --- | --- | --- |
| 1 | 2026-11-11 | PENDING | PENDING |
| 2 | 2026-11-12 | PENDING | PENDING |
| 3 | 2026-11-13 | PENDING | PENDING |

For each cycle record the run ID/SHA, source completeness/health, ACTIVE/HISTORICAL
scope, executable/executed/review/blocked counts, actual commercial deltas and
freshness confirmations, price-history observations, Queue publication evidence,
DB postflight, idempotency and failures in this same ledger. Check actual apply
and publication artifacts, not workflow color. Daily `daily_confirmation` history
is a legitimate recorder result, not a price change: verify identity/provenance,
uniqueness and observation_kind separately from `delivered_price_changed`, replay
and skipped identity observations. Rollout-time zero writes and later authorized
scheduled writes are separate evidence. Safely isolated review debt does not
reopen development; source/integrity failure or unauthorized writes are incidents.
No further development is planned without such an incident. RA-001 unchanged;
RA-004 remains suspended. Older entries below are historical.

**10 November final bounded closeout â€” RELEASE VERIFIED / SIX DRAFT:**
Owner-approved PR519 merged unchanged as
`fbc99f848129ea0753d6514b116b34cba5c53884` (tree equals approved
`b7b506eb6ae8d50642fe18cbe4754e8d8ec5dc49`). Main Quality Gate
[42788324900](https://github.com/SupplementScout/supplementscout/actions/runs/42788324900)
passed3755/0/3 historical skips; main Guardian
[42788324639](https://github.com/SupplementScout/supplementscout/actions/runs/42788324639)
passed. Vercel bot Production deployment7677951252 completed for the same SHA;
public homepage returned200. Fit retains284 ACTIVE+2 HISTORICAL, consumed261
mode is disabled, completed receipts are preserved, and HOLD1938 cannot be
released by an ordinary stock decision. Retained card replay remains7 stock,
15 identity and1 HOLD;954 still requires a new owner decision. Fit is ready for
a separately authorized fresh read-only dry-run, not a restoration claim.

The09:12UTC TLS-verified read-only production snapshot reconfirmed CURRENT262,
both exact lifecycle scopes (Six504+2), OOS104/OOS1859/EXECUTED1114 and no active
parents, children, review execution requests or writer locks. No retailer source
was fetched, no production dispatch, publication, approval or database write.

One bounded Six draft on `fix/six-pack-normalization-conflict-isolation` reuses
the existing normalization evidence gate and quarantine. A complete, fresh,
technically product/variant-bound document may retain a typed identity conflict
as UNVERIFIED/MANUAL_REVIEW_ONLY, without a commercial source row or proposed
offer. Invalid approved GTIN and Gold/Black remain unresolved; no GTIN correction,
rebind, identity equivalence or mapping change is authorized. Incomplete/stale,
wrong-parent or untrusted source evidence remains fatal. The existing Queue
profile uses504 active rows and preserves identity reasons in noncommercial
cards; genuine absence remains separate. Shared classifier, executor, SQL,
approval requirements, catalogue policy and source-health guards are unchanged.
Retained15-incident replay gives4 selected CNP source candidates+11 review+0
unisolated blocks; this is neither all504 source rows nor sealed executable
plans/SQL validation. An injected full-scope fixture proves502 executable+2
identity reviews with2 historical bindings untouched; these are contract counts,
not current shop coverage. Both schedules stay PAUSED. Next owner boundary:
review/merge this Six draft, then one fresh read-only dry-run per retailer.
Publication, apply and schedule restoration require separate approvals and
fresh evidence; stability requires three ordinary scheduled cycles after that.
RA-001 unchanged; RA-004 remains suspended. Older entries below are historical.

**10 November Fit House Automatic Review Queue restoration â€” DRAFT PREPARATION:**
The same PR519 now enforces the versioned owner HOLD1938 before stock plan/card
construction and registration, and reuses canonical Shopify options plus existing
flavour normalization for commercial identity. Present conflicts and unknown
flavour evidence remain distinct read-only reviews. The conservative retained
publication replay is7 stock+15 identity+1 HOLD; the original19+4 source report is
unchanged and is not a new live measurement. The08:27UTC read-only production
check reconfirmed CURRENT262 and unchanged owner protections. No source capture,
publication, approval, production write or merge. See the existing bounded plan
below for the exact safety/release boundary.

The completed 261-confirmation run 42766571104 and its 237 valid daily observations
are preserved as execution receipts. This bounded correction aligns the existing
publisher and native diagnostic with 284 ACTIVE+2 HISTORICAL, reuses mixed review
for 19 stock + 4 missing, retains stock-only commercial authority and owner decision
history, and prepares retirement of the consumed exact 261 mode. The07:27 UTC
production readback confirmed CURRENT262, OOS104, OOS1859, EXECUTED1114 and no
active Fit parent. Both schedules remain PAUSED. No production source capture,
write, publication, approval, dispatch, merge or migration is authorized here.
RA-001 unchanged; RA-004 suspended. See the [bounded preparation and release
boundary](FIT-HOUSE-AUTOMATIC-REVIEW-RESTORATION-2026-11-10.md). Earlier entries
are historical; this is not a production restoration claim.

**10 November exact Fit House confirmation gate â€” DRAFT PREPARATION:** main
98d5b1297e74688ab6439f24c7a6a8e162734eb3 released517. Read-only run42692247024
returned261 confirmations+19 stock review+4 source-missing review, SQL PASS14
batches, zero writes. Owner execution stopped before any write because no native
exact-subset pre-registration gate existed. This bounded preparation versions the
261/23 owner evidence, reuses the existing scope selector and requires exact
source/DB/plan/delta validation after SQL and before registration, including direct
ordinary Fit apply. The manual Fit-only mode excludes Review Queue publication.
CURRENT262 and both pinned state hashes were reconfirmed read-only on10November;
284+2, OOS104, OOS1859 and historical protections remain intact. No source capture,
dispatch, merge, production write or schedule restart in this task; both schedules
remain PAUSED. RA-001 unchanged, RA-004 suspended. Earlier preparation entries are
historical. See the [bounded gate and release procedure](FIT-HOUSE-EXACT-CONFIRMATIONS-2026-11-10.md).

**9 November final targeted repair â€” DRAFT PREPARATION:** #516 is merged on
main800497966452f9c777102b7e6db2c0bd736d0a1f. The one new Fit read-only
run42676328398 captured231 products/326 variants, then exposed the consumed
owner-contract veto again:261 unchanged+19 stock observations+4 missing rows.
The October shared partition already exists; this draft reconciles deferred
bindings across commercial/quarantine rows and retains all19 stock observations
for review. Six uses only retained run42671293775 inputs: four selected CNP
75g/12pc packages normalize, nine unverified rows qualify for existing review,
and two unresolved identities remain hard BLOCK. The owner evidence update in
the existing draft PR517 admits5088 to REVIEW_ONLY using its July28 approved
legacy slug, retaining all technical URL/document guards and no write authority.
5091 has an invalid historical GTIN: independent barcode evidence supports an
unapplied single-mapping correction proposal.4145 remains BLOCK because the
merchant document mixes Black title/URL with Gold description; exact package,
formula and barcode evidence is still required. Fit and all four CNP selected
units are unchanged in this update. No full-source or
SQL end-to-end PASS is claimed. The current read-only production binding is
CURRENT262, reconfirmed read-only at19:59:02Z; both schedules remain PAUSED. No retailer dispatch, apply,
publication, approval, migration or recovery in this preparation. RA-001
unchanged, RA-004 remains suspended. Earlier entries are historical. See the
[bounded implementation evidence](evidence/TARGETED-FIT-SIX-REPAIR-2026-11-09.json).

**9 November two-retailer quarantine preparation â€” current bounded task:**
#515 is merged as2f669cd6, main CI42655256357/Guardian42655256546 passed,
and the exact production deployment was READY. Six read-only run42656307444
completed capture (271 parsed/6 isolated parents,490+14 mappings), then BLOCKED
on115 normalization incidents. Fit run42647242017 retained the four unknown
absences. This owner-authorized draft integrates existing quarantine only:
Fit preserves all78 audited bindings and284+2 lifecycle; Six reuses existing
dimensional checks and technical document identity without changing the global
normalizer. Captured artifacts lack commercial input for a full offline replay;
no VERIFIED/plans or restoration claim is inferred. No source run, publication,
approval or production write is authorized or performed. CURRENT262 is the last
read-only production baseline, reconfirmed at17:38:04Z; RA-001 unchanged, RA-004 suspended, both schedules
PAUSED. Prior preparation entries below are historical. See the
[bounded replay and reuse evidence](TWO-RETAILER-QUARANTINE-2026-11-09.md).

**9 November owner fast-track checkpoint:** #514 is merged as fec18e42 with
equal approved tree, main CI/Guardian PASS and exact-SHA production READY.
One Fit House read-only run42647242017 passed historical reconciliation, then
BLOCKED on four unallowlisted source absences690/2042/2044/2045; no repeat or
write. The owner explicitly preserves Trec Sleep-er and the prior951/999/1114
decisions. One minimal Six Pack draft preparation reuses product source isolation
for technically manifest-bound unavailable parents with unverified commercial
identity, null proposals and no apply/freshness authority. Saved7565 qualifies
offline;8628 remains unverified. No new Six run is authorized or performed.
RA-001 unchanged, RA-004 suspended, both schedules PAUSED. See the
[bounded technical isolation receipt](SIX-PACK-TECHNICAL-ISOLATION-2026-11-09.md).

**9 November bounded blocker repair â€” DRAFT PREPARATION:** the owner authorized
one minimal existing-path fix, offline tests and one draft PR, without merge,
production writes, migrations, retailer dry-runs or schedule restart. Fit House
run42637602428 exposed historical audited rows being required in active scope;
the existing reconciliation now verifies all78 bindings across the activated
284+2 lifecycle and reconciles only76 active audited rows. Six run42635372462
remains BLOCKED: retained7565 content explicitly lists melatonin, lacks exact
225g/7567 evidence and cannot receive an identity alias or REVIEW_ONLY bypass.
8628 remains NOT_REACHED/unverified. Current manifests, RA-001 and OOS104 are
unchanged; RA-004 stays suspended and both schedules PAUSED. This is code
preparation, not production recovery. See the
[bounded repair and owner evidence decision](RETAILER-BLOCKER-REPAIR-2026-11-09.md).

**Status: OWNER WITHDRAWAL DB COMMITTED; RECEIPT-BASED CURRENT262 CLOSEOUT; FIT HOUSE AND SIX PACK PAUSED**

**9 November production checkpoint:** owner authorization b6e7fc5c explicitly
covers #512 merge, one new selected-migration attempt, its technical repository
closeout, project-scoped Vercel Data/CDN purge and public/DB postflight. PR512
merged as b1f33a26514770372982fc518d7f3a8ae466c22b with the approved tree;
main full CI42616969720 and Guardian42616969680 PASS, production Vercel READY.

The one canonical applicator attempt COMMITTED migration20261109120000 with
SHA70957859d879e822db0627c671d5a9bd8e0f77f5c0da58fddce7a011e678fe9e.
Independent TLS-verified REPEATABLE READ READ ONLY postflight confirms ledger262
and fingerprint209719c865f07c9e77006d01f7ae526aa47461b9a0bd5154071b4f29052c8333.
Three products are inactive (951/999 OWNER_EXCLUDED,1114 OWNER_DEFERRED), four
variants inactive. Four mappings/offers and five history rows preserved, all
4361 offers and49064 history rows unchanged. Fit284+2 and Six504+2, SQL/ACL
and stable OOS104 PASS. All control/approval hashes and nine FAILED unchanged.
No source refresh, approval, recovery or commercial-field write was performed.

This technical closeout consumes only the actual receipt's pending entry and
promotes canonical CURRENT261 to262. SQL, exclusions, workflows, manifests and
all business mechanisms remain unchanged. Historical tests retain the sealed
pre-activation261 fixture. Fit/Six stay PAUSED; other retailers unchanged.
The final operational completion evidence, including cache purge and public
readback performed after this repository checkpoint, is maintained in the
technical closeout PR description for branch
`closeout/owner-withdrawal-production-262`. This checkpoint alone does not claim
public completion. RA-004 remains suspended; no schedule restart is authorized.

[Exact canonical closeout receipt](evidence/OWNER-WITHDRAWAL-PRODUCTION-262-CLOSEOUT-2026-11-09.json).
[Audit and original sealed selection](OWNER-WITHDRAWAL-TERMINAL-PREFLIGHT-2026-11-09.md).
The older pending/blocked checkpoints below are historical, not current actions.

The immediate objective is to restore a trustworthy baseline for the existing
production retailer paths before any consolidation work resumes. This is not a
new runtime, importer, approval path or executor. It reuses the current
workflows, artifacts, control ledger, Review Queue, postflight and watchdog.
Work proceeds read-only until a specific recovery or business write has fresh
bounded evidence and separate owner approval.

## 8 November 2026 owner catalogue exclusion preparation

Read-only audit covered all 13 retailers: 1399 products, 4070 variants and
4361 mapping/offer pairs. EXCLUDE: canonical951 / variant1853 with Fit House
mapping2082 / offer1896 and Six Pack4110 / mapping2170 / offer1984; canonical999 /
variant1960 with Fit House mapping2151 / offer1965. DEFER remains canonical1114,
variants2414/2415, Six Pack29928 / mapping2582 / offer2396. Existing v11 DEFER
conflicts with the later approval builder and active manifest; historical evidence
is preserved and current owner policy takes precedence. No current SARMs/research
peptides found under the qualified policy inventory; ordinary nutrition peptides
are preserved. All three canonical public product URLs still returned HTTP200.

The common existing feed guard now rejects excluded/deferred identities before
planning; Six Pack/shared Fit House refresh also stop before HTTP on conflicting
approved scope, without silent row omission. Existing classifier/executor/queue,
approvals and workflows are unchanged. Current manifest bytes/counts remain
506/279 and 286/174. Candidate active scopes 504/277 and 284/172 are proposals
only, not activated or approved; physical records and five history rows remain.
Deploying only the guard would block the entire affected retailer refresh.

Public withdrawal is DEPLOYMENT_BLOCKED by `products_merge_state_consistent`,
which permits inactive products only when genuinely merged. No fake merge,
force-OOS, direct deletion or silent manifest trim is acceptable. The required
general lifecycle extension and coordinated scope/readers/DB-registration change
must be separately reviewed and deployed through the existing migration selector,
with fresh expected-state checks and an owner-bounded write receipt.

See [exact audit and deployment gates](OWNER-CATALOGUE-EXCLUSION-2026-11-08.md)
and [fingerprinted scope proposal](evidence/OWNER-CATALOGUE-EXCLUSION-2026-11-08.json).
Focused regressions: 481 PASS / zero FAIL / zero SKIP; final policy/scope/import
267 PASS and retry boundary 27 PASS. Quick469 PASS; full3680 PASS / zero FAIL /
three prior SKIP, TypeScript/lint/build/Guardian PASS. Actual PR CI evidence
belongs in the PR receipt; no live source dry-run or write occurred. A 9 November
pre-PR DB read failed with connection code08006, so the dated 8 November audit
is retained and fresh successful readback remains a deployment gate.
Business/control/approval/history writes 0; no new plan or lock created by this
task. Six Pack schedule stays paused. This is preparation, not public withdrawal
or RESTORED automation.

## 8 November 2026 paused release and one read-only run closeout

**Result: BLOCKED; schedule stays paused; zero production writes verified.**

PR #509 exact head `5400358d793fc3ac03d1b263f708690411faf828` passed focused
5, quick 469, full 3645 / zero FAIL / three previous SKIP, lint/TS/build and
Guardian. PR CI `42521135503` and Guardian `42521135518` passed. Standard
squash merge `c71c23e84b43e523fe8a9f9187f04a2f518c0d6d` preserved cron and
manual dispatch while excluding schedule at both main job and downstream
Review Queue job boundaries. All three jobs reject schedule, even with
nonempty downstream outputs. No other retailer or approval/executor changed.

Only after that protection was proved on main, PR #508's unchanged approved
head `d46f6c647a3e92140a522c24e14037a8f626cc9e` was squash-merged as final
main `1dce913d28fb727bac9989b49a470cb7ad4bf4af`. Composite tree
`d603344c35b2677e2f96877c11ef4f322cfd7c28` matches the calculated clean
merge; approved runtime blobs and protection blobs are unchanged. Main full
CI `42521757075`, actual job `128856628581`, passed 3669 / zero FAIL /
three earlier SKIP; Guardian `42521757023` passed. Actual PostgreSQL evidence
`42516413463` remains 149 PASS / zero SKIP on approved #508 head; no skipped
integration job is counted as execution on final main. No bypass/force/auto
merge or approved-head change occurred.

One create-only receipt records dispatch `42522154741`, attempt 1,
workflow_dispatch / operation=dry-run on exact final main. Workflow time:
20:50:32-20:58:44 UTC, 8m12s. Fresh source/inline parsing/preflight step:
20:51:27-20:58:41 UTC, 7m14s. Source captured_at 20:51:29.057 UTC. There was one
incomplete traversal, no complete catalogue traversal and no whole-source
Bash retry; one terminal source error and exit 2. No replay or later GET.

All 279 products / 506 mappings reconcile disjointly: PARSED 201 / 406,
ISOLATED 4 / 10, FATAL 2 / 2, NOT_REACHED 72 / 88; attempted 207. The report
retains 412 parsed source positions, metadata for all 201 parsed pages and
both complete fatal HTML documents (429451 bytes total, below 2 MB). Full
source fingerprint, normalization, classifier, validator and sealed artifact
were not reached. Executable/executed plans 0, new review rows 0, blocked rows
506, action_counts empty. Partial freshness is recent, not a full-source PASS.

Fatal 4110 / variant 4110 / mapping 2170 / offer 1984, manifest position 1,
is a complete HTTP200 simple with in-stock inventory plus Not available to buy
online and no Product/Offer JSON-LD. Current unavailable contract requires
outofstock; exact name/count/dose anchors match, so safe diagnosis continued.
The same schema combination occurs at 29928 / variant 29928 / mapping 2582 /
offer 2396, position 207. Here approved Limitless Nootropic versus observed
Limitlesss Nootropic Brain Booster fails exact word identity; count 100 and
brand alone are insufficient. Diagnosis stopped there, not at a transport
error. No fuzzy alias or dose/stock inference is accepted.

Retained existing isolations: 2819 (mapping 2241, manual-only vegetarian capsule
identity); Warrior 2769 (seven variants 3290/3291/3292/3293/3294/3295/3297,
mappings 2492-2498); confirmed bounded 404s 3915 (mapping 2562) and 4150
(mapping 2565). Angel 28570's three mappings 2613-2615 were NOT_REACHED. All
11 protected offers are unchanged; only eight of them were qualified in this
source attempt. There are no newly classified/published review rows.

Independent verified-TLS REPEATABLE READ READ ONLY captures at 20:48:47.024 and
20:59:47.031 UTC show all columns of 506 offers and 506 mappings identical,
ledger261/CURRENT unchanged, full price-history hashes unchanged (539 rows,
latest10247), Review Queue709 and approved import plans49115 hashes unchanged.
Parent/child/apply/batch rows, active approvals, writers and advisory locks are
zero. Business/control/approval/history writes from this task are all zero;
no new DB blocker and no unknown write outcome. Apply, DB postflight,
idempotency and Review Queue publication were skipped, never counted as PASS.

Preserved source artifact `13634261085` provider ZIP SHA
`98d8a2313e490b629f815f7cc1cb00bb83e2d6f14b30f102c61dc5db0730f62b` verified.
Report SHA `eb406b0013c957a994cb412fd570664078b62a7a044ea4e3e84710f4f30fa42d`.
Local evidence: `tmp/508-paused-main-dryrun-20261108/analysis-report.md`,
`verification.json`, `mapping-accounting.csv` (506),
`all-detected-conflicts.csv` (12 affected mappings), `protected-11.csv`,
original report, source job log and before/after full readbacks. Final receipt
is also recorded in the existing pause PR description; no new PR after BLOCK.

No apply can be approved from this incomplete capture. A future separately
authorized minimal general fix belongs in the existing unavailable-simple
qualifier: distinguish online purchasability from physical stock, retaining
review-only, exact identity and all guards, with no commercial proposal.
29928 additionally needs owner source/identity review. Schedule remains paused
in workflow job conditions at lines39/196, marker above; restoration requires
separate owner approval, fresh collision/control inventory and a normal PR
restoring both schedule conditions with regression. No expiry or flag system.
Manual dry-run remains technically available; this task's one-shot is consumed.

## 8 November 2026 source reliability and unavailable-simple review repair

**Status:** implementation ready for review after the evidence gates below; one PR only, no merge authority.
Branch: `fix/six-pack-source-reliability-simple`; approved base above.

The preserved complete HTTP 200 capture of 2819 is 215716 bytes, SHA256
`154f803db06443b37cf468e23996891c35b0728bfab4385051750c7434f3e44c`.
It is a simple product with an explicit unavailable-online notice and no
Product/Offer JSON-LD. The previous parser's qualified unavailable template
required variable; ordinary parsing therefore correctly stopped at missing
Product JSON-LD. No new shop request is needed or made for this repair. The
reduced fixture retains the real simple price metatags as consistency evidence.

Component ownership stays in the existing path:

- `parseSixPackProductPage` / `unbuyableParentName` reuse one complete-document
  identity check for a single known simple/variable type. Existing variable
  qualification remains unchanged. Simple may corroborate exactly two GBP
  display-price metatags; neither they nor parent stock become offer proposals.
- `approvedSourceFailureDisposition` requires typed bounded-reader provenance,
  HTTP 200, complete bounded HTML/hash/bytes, fresh timestamp, exact HTTPS
  origin/request/final/canonical/product binding, reproduced parser evidence,
  immutable manifest, exactly one parent=variant mapping, exact current
  mapping/offer/product/variant/retailer/URL bindings and no shared canonical
  dependency. Exact brand/name words and all commercial quantity tokens must
  match. The result is only existing product isolation and
  SOURCE_VARIANT_MISSING/manual identity review, with new typed reason
  `UNBUYABLE_SIMPLE_OFFER_UNRESOLVED`; no price, stock or freshness proposal.
- Existing `commercialIdentity` / `commercialIdentityTokens` normalize 90 Caps,
  Vege Caps and Vegetarian Capsules to the same count while retaining capsule
  qualifiers. Unspecified versus vegetarian still requires identity review.
  Different counts, units, servings, doses and sizes remain conflicts; no
  mapping/title is changed and no fuzzy identity authority is added.
- The single existing source loop can continue after a first-attempt, typed,
  complete HTTP 200 schema error only with intact document/product identity
  and exact approved name/quantity anchors. Such errors remain FATAL. Any
  fatal prevents normalization, classifier, executable plans and sealing.
  Transient, unknown, 429/5xx, timeout and integrity failures stop further
  products. Prior deterministic fatal evidence still yields exit 2, preserving
  existing reader/Bash no-retry behavior. There is no new scanner or retry.
- Existing `writeSourceFailureReport` and workflow upload retain stage,
  manifest/capture binding, exact IDs/reasons/mappings, metadata and disjoint
  PARSED/ISOLATED/FATAL/NOT_REACHED partitions for all 279 products / 506
  mappings. Never-reached products remain explicit. Fatal raw HTML has one
  2,000,000-byte report budget; overflow retains hash/bytes/provenance only.
  Incomplete source has no complete fingerprint/sealed artifact or published
  classifier review rows. Earlier qualified isolation evidence is retained.

Offline full-scope regressions retain existing 499+7 and 496+10 cases and add
495 executable + 11 unchanged review (Warrior 7, unavailable variable 3,
simple 1). These are synthetic complete-source test outcomes, not actual source
results or refreshes. Existing profile, classifier, validator, sealed artifacts,
postflight and idempotency are exercised; review price/stock/freshness changes
are rejected. Full 506-mapping approved scope is unchanged. One classifier,
one isolatedSourceFailures, one approval system and one executor remain.

Local verification: focused 173 PASS / zero FAIL / zero SKIP; quick PASS
(469 tests); full PASS (3668 PASS / zero FAIL / three pre-existing SKIP),
including TypeScript, lint, Guardian, baseline migration validation and build.
Guardian passed before/after this checkpoint. The original complete 2819 HTML
reproduces the new typed review reason offline; no shop GET was performed.
Exact-head GitHub CI/Guardian and actual isolated PostgreSQL integration must
pass before handoff; their run IDs and results are retained in the PR evidence,
never inferred from a skipped job.
The test inventory remains 355 files with its existing seal; no test is added,
removed, renamed or silently excluded. Production credentials are not used by
quality jobs. No source workflow, approval, publication or production write is
invoked in this task.

**Later merge effect:** the unchanged daily `03:17 UTC` workflow already has
an apply path. Merging this repair can let that path progress past qualified
unavailable simple products and execute other already permitted offers if all
existing guards pass; isolated rows stay review-only. This task authorizes no
merge or additional write. No scheduler, lock, approval, fingerprint, shared
executor, source limit, mapping or migration is changed.

## 8 November 2026 PR #507 merge and one complete read-only Six Pack attempt

Exact approved head `8cf93cc2b185aca3b22cb0a45a7d285ca05630bd`, unchanged base/main
`6c99cd7fd1aa13ddcd6e557ff4fb27ddf6f4efc9`, seven approved files and all normal
checks were freshly verified. Full CI `42508019775` passed 3,644 / zero FAIL /
three previous SKIP; Guardian `42508019777` passed; actual isolated PostgreSQL
job `128814858306` in `42508046053`, attempt 1, passed 149 / zero SKIP.
Repository rules are empty and main is not protected; no checks were bypassed.
There were no active workflow runs before the merge.

Standard exact-head squash merge completed `2026-11-08T18:22:22Z` as main
`dd94e81d744c5ab2bbd78b94f85531b9b39ca2bb`, without bypass, auto-merge or force.
Approved and merged tree are identical:
`a21053b9acba0226fae0023f7733ac77e6ff6ca8`. Main Guardian `42509683613` passed;
full CI `42509683620`, actual job `128819810940`, passed 3,644 / zero FAIL /
three previous SKIP before dispatch. The automatic unrelated
GYM HIGH source monitor triggered by push is read-only and was not manually run.

Manual `operation=dry-run` on this unchanged workflow skips executor, approval,
control registration, business/history writes, post-apply source replay and
production Review Queue publication. Existing schedule is daily `03:17 UTC`
and has an apply path; it remains unchanged and is not selected/simulated by
this manual invocation. Existing concurrency is `six-pack-offer-refresh`,
cancel-in-progress false. Fresh collision check at `18:27:07.602Z` found no
active run and no newer successful source refresh before the permitted dispatch.

Independent verified-TLS REPEATABLE READ READ ONLY baseline at
`2026-11-08T18:24:10.418Z`: 506 full offer rows, 506 mapping rows, history
539 / latest ID 10247, Review Queue 709, approved import plans 49,115, zero
parent/child/apply/batch-approval rows and no active writer. Canonical CURRENT
and all 261 live ledger identifiers agree at fingerprint
`755319fa4f9636e50cf8606e7a0b143945aa8bdd92c2183681e5285aecb4660a`.
The first GitHub metadata read exceeded a local output buffer; it performed no
merge/source action and was repeated with bounded larger metadata capacity.
Production baseline succeeded on its first read attempt without timeout or
runtime changes. Local evidence: `tmp/507-main-dryrun-20261108/premerge.json`,
`merge-receipt.json`, `before.json` and `current-binding.json`.

One create-only receipt records dispatch at `18:27:44.984Z`, source run
`42510124005`, attempt 1, `workflow_dispatch`, input only `operation=dry-run`,
exact main SHA above. Actual job `128821170741` failed with exit 2; executor,
approval/control binding, postflight/idempotency and Review Queue publication
were skipped. No second dispatch, Actions rerun or catalogue replay was sent.

Workflow `18:27:46Z` to `18:30:01Z`: **2m15s**. Source step `18:28:43Z` to
`18:29:56Z`: **73s**, including state read, HTTP and inline parsing. CapturedAt
`18:28:44.935Z` to fatal log `18:29:56.853Z`: 71.918s. This is **one incomplete
traversal, zero full catalogue traversals**. The 2m15s versus earlier 20m14s is
not an equivalent-coverage benchmark. Normalization and the new post-capture
aggregation were not reached, so their live repair verification is not claimed.

The only retained fatal conflict is `SOURCE_SCHEMA_MISMATCH` at parent/variation
**2819**, mapping **2241**, offer **2055**, canonical product/variant **123/138**.
Original cause: `Expected one matching Product JSON-LD block, found 0`.
`last_attempt=1`, network code null, timeout false; one fatal log and exit 2
prove no whole-source retry. Total earlier transport attempts are not retained.

Exact approved manifest remains 506 mappings / 279 parents. The fatal parent is
21st in immutable manifest order. Report retains **19 parsed pages**; the source
loop therefore had **one earlier qualified product isolation** among the first
20 parents, but this read-phase failure writer did not retain its ID/reason.
Accounting is **19 parsed + 1 prior isolation + 1 fatal + 258 unreached = 279**.
The first 20 parents cover **83 mappings**, the fatal parent one, and unreached
parents 422: **83 + 1 + 422 = 506**. The split of those 83 into parsed/isolation
rows and the parsed source-variant count are unknown. No IDs, OOS or full-source
success are invented to fill the retention gap. The complete 506-row binding
account is retained in `mapping-accounting.csv` with this uncertainty explicit.

One bounded later GET of only 2819, existing reader / maximumAttempts 1, at
`18:33:36.727Z` reproduced the same parser error and preserved complete HTTP 200
HTML, 215716 bytes, SHA256
`154f803db06443b37cf468e23996891c35b0728bfab4385051750c7434f3e44c`.
This is later diagnosis, not original workflow HTML or another catalogue run.
It has exact postid/canonical, `product-type-simple`, ItemPage/BreadcrumbList,
`Not available to buy online`, no Product/Offer JSON-LD and no variant payload.
Existing unavailable-parent qualification explicitly requires `variable`, so
the unsupported simple template correctly remains retailer BLOCK. Displayed
price/stock was not turned into an offer proposal. Expected name:
`7Nutrition ZMB + GMC 90 Caps`; observed later title:
`Zmb + Gmc 90 Vege Caps 7Nutrition`. Direct offline token comparison also finds
that `90 Vege Caps` is unrecognized (expected `90capsule`, observed empty); this
is a follow-on diagnostic finding, not another executed workflow conflict or
proof of a changed quantity/formulation. The historical approval-builder's
last-count/Number helper is not blindly imported as an identity contract.

No classifier or validator was reached. **Executable plans 0, review rows 0,
blocked rows 506, action counts empty**, no source fingerprint or sealed apply
artifact. This is whole-retailer hold for incomplete source, not 506 proven bad
offers. 3980 is within the prefix but none of its eight identity normalizations
was reached; its precise parsed/isolation status is not retained. Warrior 2769
and Angel 28570 are beyond the prefix, so live 7+3 isolation was not exercised.
All ten DB offers/mappings remain unchanged and have no new commercial proposal.

Artifact `13628363824` contains only `production-preflight-report.json`.
Downloaded ZIP SHA256 matches the GitHub provider digest:
`36a9e81ae43756cec3b610a68ef2f2864a08ffa0bcfcf077cb878b94616e581a`.
That verifies the diagnostic report, not a sealed apply artifact. Retained:
job log, run/jobs/artifact metadata, before/after snapshots and the explicitly
later one-page diagnosis. Not retained from the run: original HTML, per-page
hashes, variant counts or prior isolation ID/disposition. Full post-capture
reporting cannot be evaluated from this interrupted source read.

Independent verified-TLS READ ONLY after-capture at `18:32:29.478Z` matches all
columns of **506 offers + 506 mappings** and every control hash. Shared business
SHA256 `561cd5d9fe96e79ae71031e82e6e85b1e390d6d187a591d835191d6fb0c06d87`.
History remains 539 / latest ID 10247; Review Queue 709; approved import plans
49,115; parent/child/apply/batch approvals zero. Ledger 261 / CURRENT unchanged,
no active writer, no new control plan and no independent change in this retailer
scope. Together with skipped mutation steps this verifies **business writes 0,
control writes 0, approvals 0, price_history writes 0**. Postflight/idempotency
workflow skips are not called PASS; the independent no-mutation readback passed.

No apply package is ready. One general next-change assessment belongs at the
existing source boundary: strict review-only qualification of complete
unbuyable simple templates when immutable identity/provenance guards permit,
plus retaining partial-capture/isolation metadata through the existing failure
report. Unknown identity, including quantity/modifier ambiguity, stays BLOCK;
no display-price inference, broad name match or product-ID exception is proposed.
The 90 Vege Caps count-recognition gap must be assessed in the same existing
identity contract before any further catalogue attempt. No proposal is coded
or a new PR created under this authorization. Full local analysis, every known
conflict and evidence limits: `tmp/507-main-dryrun-20261108/analysis-report.md`,
`analysis.json`, `postrun-verification.json`, `artifact-verification.json` and
`mapping-accounting.csv`.

This release checkpoint is local outside the merged tree. No code, workflow or
new PR is created in this task. RA-001, existing guarded paths and all schedules
remain unchanged. No offer refresh or RESTORED status is claimed.

## 8 November 2026 Six Pack identity normalization and post-capture reliability

Owner instruction: `SIX PACK IDENTITY NORMALIZATION AND POST-CAPTURE RELIABILITY`.
Base/main was freshly read back as
`6c99cd7fd1aa13ddcd6e557ff4fb27ddf6f4efc9`; latest source run is still terminal
`42503046561`, attempt 1. Its production after-capture at `17:27:06.814Z`, ledger
261 / CURRENT and full unchanged offer/mapping/control hashes remain the latest
retained production readback. This implementation replays retained evidence
offline, with no new production/source request. Branch:
`fix/six-pack-identity-postcapture-reliability`.

The existing `commercialIdentityTokens` / `liveIdentityDrift` owner now reuses
`feed-variant-guards.parseSize` and exact decimal normalization for kg/g packaging.
No dose conversion, float tolerance or fuzzy name match is introduced. Newly
admitted equivalence must preserve the rest of the normalized name. Multipacks
retain count and per-unit mass; explicit box/pack counts, real size/count/dose
differences, unknown units and missing live measure evidence remain guarded.
All eight 3980 immutable bindings are regression-tested through sealed artifact
creation and existing executor scope validation.

Explicit post-capture identity/coverage checks create existing typed
`WooCommerceSourceError` instances; only trusted types/codes reach the unchanged
CLI exit-2 contract. Generic `Error.code`, unknown, transport and HTTP 429/5xx
exceptions are not promoted. `SOURCE_COLLAPSE` is a generic typed permanent
contract reason; the common reader gains no retailer conditions. The real Bash
loop from the unchanged workflow is executed offline against the same CLI main:
one 279-page fixture traversal for deterministic post-capture identity failure,
versus bounded five attempts for an untrusted same-code exception.

The existing `writeSourceFailureReport` / `--report` preserves every proven
conflict found in the same in-memory capture, exact stage/code/approved IDs,
manifest SHA, timestamp, parsed page/variant counts, existing HTML hashes/byte
lengths and already-qualified source-failure evidence. It explicitly denies
complete source-snapshot status and emits zero executable/review plans on this
retailer-wide BLOCK. Classifier and sealed apply artifact creation are not
reached. Unknown normalization errors retain safe context without arbitrary
exception messages; an unknown-only failure remains retryable. They cannot hide
independent proved conflicts later in the captured data, and are not themselves
promoted when another row proves a permanent BLOCK. No raw-HTML store is added.

The complete offline name audit joins all 506 mappings to historical evidence,
including the retained 576-record native snapshot and existing sealed CSV
feeds. It identifies eight safe current-retained equivalence pairs, four
box-versus-single commercial-unit conflicts and 105 historical pairs needing
further evidence. These partition evidence pairs, not mappings: 3980 appears
both as a reordered historical title and a later fully corroborated title.
All candidate groups and the physical-unit-versus-full-identity distinction are
recorded in [the identity evidence audit](SIX-PACK-IDENTITY-EVIDENCE-2026-11-08.md).
No current source state is guessed from historical names.

Local validation: final focused 136 PASS / zero SKIP; quick 1,020 PASS / three
existing SKIP; full 3,644 PASS / zero FAIL / three existing SKIP, including
TypeScript, ESLint, baseline validation, production build and Guardian. The
final-head PR CI and isolated PostgreSQL results/run IDs are recorded separately
in the review PR description for this branch; skipped ordinary-CI integration
is never counted as PostgreSQL evidence. Inventory reseal was reviewed:
355 existing test files, SHA256
`7c2d270f8b1bc713d3921bf108f34611a4d4c941bd53e461d18824fe2c6037c4`,
unchanged because cases were added only to existing files. All fixture/manifest
seals remain unchanged. Final-head CI/PostgreSQL evidence is required before
review-ready handoff. Existing Warrior seven / Angel three review-only
semantics, 506 = 496 + 10 partition, fingerprints, approvals, executor scope,
postflight and idempotency are exercised without production writes. No workflow,
approved mapping, migration or shared executor changes are included.

## 8 November 2026 PR #506 merge and one complete read-only Six Pack attempt

Exact approved head `53c3a06c0f557d0599f91e89543a99d179d7b799`, unchanged main/base
`3253699f605ac8b25adc4bc668d66e355f20f8d9`, five approved files, clean worktree and
ordinary checks were reverified. PR full `42500480416` passed 3636 / zero FAIL /
three existing SKIP; actual PostgreSQL integration `42500486867`, attempt 1,
passed 149 / zero SKIP. Normal full CI's skipped integration was not counted.

Standard exact-head squash merge completed at `2026-11-08T16:56:57Z`, without
bypass, force push or removing other changes. Merge/main:
`6c99cd7fd1aa13ddcd6e557ff4fb27ddf6f4efc9`. Approved and merged tree are identical:
`b06c90c7fb82833c75d645c529d94290d3ee6ffd`. Main full `42502458843`, actual job
`128797953227`, passed 3636 / zero FAIL / three existing SKIP. Main Guardian
`42502458804` passed before dispatch.

Manual dry-run code/workflow inspection on this merged tree confirms only
state/source reads and local artifacts: no executor, approval, control
registration, business/history mutation or production Review Queue publication.
No reviewed selector or special apply mode was selected. Natural schedules and
source limits remain unchanged. Separate parsing/classification timings and
total unapproved source-variant counts are not instrumented by the existing
workflow; absent measurements will not be invented.

The first strictly READ ONLY baseline attempt hit the existing 120-second query
read timeout, with no source dispatch or writes. A second READ ONLY capture,
without changing any limits, succeeded at `2026-11-08T17:02:17.943Z`; the full
49,115-row approval transfer took 74.818 seconds. It preserves all 506 offer and
mapping rows, all ten Warrior/Angel offers, history 539 / latest ID 10247, 709
Review Queue rows, empty parent/child/apply/batch-approval tables and full-row
hashes, with no active writer. This was an audit-read retry, not a source run.
At `17:03:16.008Z` a separate READ ONLY CURRENT check confirmed all 261 ledger
identifiers and fingerprint
`755319fa4f9636e50cf8606e7a0b143945aa8bdd92c2183681e5285aecb4660a`,
production identity and no active approver/executor. GitHub collision assessment
also found no potentially conflicting active workflow.

One create-only dispatch receipt records run `42503046561`, attempt 1,
`workflow_dispatch`, exact main SHA above, input only `operation=dry-run`,
created `2026-11-08T17:03:54Z`. Actual job `128799723223` failed; reviewed apply,
executor, DB baseline/postflight/idempotency and Review Queue publication were
skipped. Terminal workflow time is `17:24:08Z`: **20m14s** overall; the fresh
source step ran `17:04:35Z` to `17:24:03Z`, **19m28s**, including state reads,
inline parsing, normalization and internal retry/backoff. Separate pure capture,
parsing and classification timings are not available. No second dispatch,
Actions rerun or alternate full-catalogue invocation was performed.

### Actual blocker and the internal retry gap

The first failure was logged at `17:08:55.6176776Z`:
`SOURCE_IDENTITY_DRIFT: Live commercial identity drift for 3989`.
External parent **3980**, approved variation IDs **3989, 3992, 3995, 5962, 5963,
3988, 3994, 3991**. Mapping 2213 / canonical variant 940 is the first rejected
binding. The failure occurs in `liveSourceFor`, after the complete source-read
loop, before classifier, local plan validation, artifact creation or SQL
validation. The same failure recurs at `17:12:18.0210234Z`, `17:16:30.7090341Z`,
`17:20:27.8046340Z` and `17:24:03.9798748Z`.

Thus **one dispatch contained five internal full 279-product traversals**.
This follows from the merged control flow and the five post-loop failures;
**1,395 product-reader invocations** are inferred, not an HTTP-attempt counter.
The exact count of HTTP 200 parsed pages, transport attempts/redirects and total
source variants is not retained. Each loop completed with parsed products or
existing qualified isolation, but their actual counts and dispositions cannot
be reconstructed from the uploaded evidence. They must not be invented.

A separate bounded single-page diagnosis at `17:26:31.004Z`, using the existing
reader/parser with one attempt, preserved complete HTTP 200 HTML and provenance
for parent 3980. This is later evidence, not the original workflow's HTML. The
live title is `7Nutrition Whey Isolate 90 1000g`; the immutable approved mapping
name is `7Nutrition Whey Isolate 90 1kg`. `liveIdentityDrift` compares literal
tokens `1kg` and `1000g` and reproduces the failure for all eight approved
bindings. All eight IDs are present among nine later live variants; the ninth
is unapproved and remains outside scope. Diagnostic HTML SHA256:
`c1c128c4ce35c2fe7449705ddc0dcb279a962c844e01cd46524a1a9324e37aba`.
This is a generic unit-equivalence false positive, not evidence of a different
commercial size or authority to alter mappings. Existing
`feed-variant-guards.parseSize` normalizes both tokens to mass / 1000 / g.

The reader's typed permanent errors stop retry correctly, but this post-capture
identity failure is a plain `Error`. CLI `isPermanentSourceError` accepts only
`WooCommerceSourceError`, so this failure exits 1 and triggers all five existing
wrapper attempts. Therefore permanent-error retry stopping is **not verified
end to end**. Runtime and retry settings were not changed in this task.

Smallest general next-change assessment: reuse existing exact physical-unit
normalization in the existing identity token comparison, retaining independent
dose/count/multipack constraints and real mismatch rejection. Also route
permanent post-capture source failures through the existing stop/report
contract, rather than retrying the whole catalogue or adding another snapshot
system. This is a proposal only: no code, ID exception, new isolation rule or PR
was created under this release authorization.

### Classification, artifacts and production invariance

Approved manifest remains SHA256
`62f88fabc33e339d1106e597091217eabbbfaa4c5015b5625fb5257eacf0e7ff`,
**506 mappings / 279 product IDs**. **Zero executable plans and zero review rows
were produced**. Classifier, local plan validator and SQL validator were not
reached/run; the whole 506-row scope is held unclassified, rather than 506
individually invalid offers. No source fingerprint, preflight report or sealed
artifact was written. GitHub artifact count is zero; upload succeeded only as a
step with a warning that no JSON files existed. Executor scope acceptance
cannot be tested without an artifact. No apply decision package is ready.

Retained evidence: complete job log and its five error timestamps, run/jobs/
artifact metadata, strictly read-only production snapshots, plus the explicitly
later single-page diagnostic HTML/provenance. Lost/unwritten evidence: original
catalogue HTML/parsed rows, isolated failure documents/dispositions, capture
timestamps, total variants/reader attempts, source fingerprint and sealed
artifact. Failure occurred before report/artifact writers, so the fixture's
496/10 partition and live ten-row isolation cannot be claimed.

Independent verified-TLS READ ONLY after-capture at `17:27:06.814Z` matches
every column of all **506 offers and 506 mappings**, including prices, stock,
URLs and freshness. Shared business-row SHA256:
`561cd5d9fe96e79ae71031e82e6e85b1e390d6d187a591d835191d6fb0c06d87`.
All **7 Warrior + 3 Angel** offers and mapping bindings are unchanged; no new
commercial/freshness proposal was produced. All control row counts/hashes match:
parents/children/apply runs/batch approvals zero; Review Queue 709; approved
import plans 49,115. History remains **539 / latest ID 10247**. Ledger remains
261 with the same CURRENT fingerprint, no active parent or write-role session.
Together with skipped mutation jobs, this verifies **business writes 0,
control writes 0, approvals 0, price_history writes 0**. No new production block
was created. Final GitHub readback confirms unchanged merge/main/tree and no
active Six Pack workflow. Natural schedules and other retailers remain untouched.

Local evidence: `tmp/506-main-dryrun-20261108/merge-receipt.json`,
`pr-premerge.json`, `main-ci-summary.json`, `before.json`, `current-binding.json`,
`dispatch-state.json`, `dispatch-response.txt`, `source-watch.log`,
`source-job.log`, `run.json`, `jobs.json`, `artifacts.json`, `after.json`,
`postrun-verification.json`, `diagnostic-3980.html`, `diagnostic-3980.json`,
`analysis.json` and `final-readback.json`.
This ledger update is local outside the merged #506 tree; no new code or PR is
created in this release task.

## 8 November 2026 generic unbuyable-parent isolation (code complete)

Base/main `3253699f605ac8b25adc4bc668d66e355f20f8d9`, merged #505 and terminal
run `42496198266` / attempt 1 were reverified before code work. Latest production
evidence is the preceding zero-write readback at `15:47:49.877Z`, ledger 261 /
CURRENT fingerprint unchanged. This task performs no new production/source
request: evidence is replayed offline. Branch:
`fix/six-pack-unbuyable-parent-isolation`.

### Class and retained safety boundary

The preserved full 213,605-byte HTTP 200 capture, SHA-256
`d88b55cfa2f9eabb07872b847413fcfe4f412265e4b4af95f1a15ddbda6a1829`,
and reduced fixture both qualify as a complete current-theme variable-parent
page with exact canonical/body/container identity, heading and ItemPage /
BreadcrumbList identity, a scoped unavailable-online notice and no variant
commerce payload or Product/Offer schema. Parent price/stock display and Twitter
metadata must agree internally; neither becomes a child commercial fact.
Unknown/changed structure, malformed or alternative data, purchase controls,
conflicting commercial evidence and incomplete documents remain retailer BLOCK.
The existing approved state must additionally match the parent heading exactly
through every child's external_name and canonical URL, with every immutable
offer/mapping/product/variant binding closed over the current manifest. The
manifest supplies review scope only, never current child price or availability.

One new typed reason, `UNBUYABLE_PARENT_VARIANTS_UNRESOLVED`, passes through the
existing approvedSourceFailureDisposition / isolatedSourceFailures mechanism.
Common transport/document integrity and cause-chain checks are reused; #504's
wildcard-specific qualification remains unchanged. Exact source timestamp,
HTTP 200 completeness, approved request/final origin, SHA/byte count and offline
reproduction are required. Current manifest content, approved children and
parent identity are rechecked. No product ID exception or alternate runtime is
introduced. Shared reader, classifier, executor, approval and schedules are
unchanged. The existing Review Queue profile preserves the distinct reason on
manual source-missing cards with no proposed price/stock/freshness.

### Offline proof and corpus limits

Focused contracts pass **219/219**, including negative source/provenance/name/
manifest cases, generic qualification of a different existing parent, retained
2769/6582/4705/6303 behavior, normal 404, transport and retry contracts. The
original 499+7 scenario remains independently tested. The new hypothetical
complete fixture scenario proves **506 = 496 potential plans + 10 review rows**:
seven Warrior and three Angel Dust, no omissions/overlap or executable reviewed
offer, no proposed commercial facts, unchanged fixture state, valid sealed
artifact/executor scope, review-preserving postflight and idempotency, and
distinct correct Review Queue cards. It is not live source coverage.

The local corpus search found one preserved full unavailable-parent page, 28570;
no second real parent of that shape was found. Existing raw source corpus is six
captures for five products, with 274 of 279 approved products lacking replayable
HTML. The prior 51 pages outside the report's 228 usable-page count are not
declared erroneous. No new crawl or full source run was performed.

### Evidence retention is an existing limitation, not a new snapshot system

Qualified isolated evidence already retains raw HTML, SHA, bytes, request/final
URL, HTTP status, current capture timestamp and manifest child binding in the
existing report's source_failures; compact review rows omit duplicated HTML.
The new class uses that same artifact path. However, the current global
writeSourceFailureReport keeps only sanitized fatal diagnostics: unknown fatal
HTML and earlier partial captures/isolations are lost if a later source fails.
Existing *.json artifact upload therefore cannot make those absent bytes
available offline. **Separate architecture/retention decision required:** how
to retain bounded failed-page and partial evidence in the existing artifacts.
No snapshot system or additional evidence writer is implemented here.

Local focused/quick/inventory and full-HTML replay evidence is under
`tmp/unbuyable-parent-isolation/`. Final local quick passes **1020 PASS / zero
FAIL / three existing SKIP**; final local full passes **3636 PASS / zero FAIL /
three existing SKIP**, including lint, TypeScript, baseline validation,
production build and Guardian. PR CI and actual isolated PostgreSQL integration
on the exact PR head are recorded in its checks/description; a skipped job is
not integration evidence. Existing test filenames and the sealed 355-file inventory are unchanged
(295 safe / 56 isolated integration / four artifact-bound); new cases use the
existing test file. No production commercial/control/history writes, source
dispatch, migration, merge or other retailer operation occurred.

## 8 November 2026 PR #505 merge and one complete read-only Six Pack attempt

Exact approved head `531b1093b12d6ac6652ec96a866fc9308184dd46`, unchanged base
`e150183feef05f4071d55eac1a428ac541a83473`, ordinary PR checks and actual isolated
PostgreSQL integration were reverified. PR full CI `42491679217` passed 3596 /
zero FAIL / three existing SKIP. Integration `42491684489`, attempt 2, passed
149 / zero SKIP; attempt 1's unchanged local PostgreSQL startup failure remains
documented in PR #505. A skipped integration job was not used as evidence.

Standard squash merge, matched to exact approved head, completed at
`2026-11-08T15:36:59Z` without bypass or force push. Merge/main:
`3253699f605ac8b25adc4bc668d66e355f20f8d9`. Approved and merged tree are identical:
`a53dc6316a850d374649aef5477aa60cc59a2f54`. Main full CI `42495714669`, actual job
`128777497199`, passed 3596 / zero FAIL / three existing SKIP; main Guardian
`42495714672` passed before dispatch.

The existing ordinary manual dry-run path was inspected on that merged tree:
source/state reads and local artifact/report generation only. Executor,
approver/validator role sessions, business/history writes, control registration,
Review Queue bind/publication and special reviewed apply are skipped. The source
CLI and four source-only workflow loops retain #505's permanent-error stop;
transient retry limits and schedules are unchanged. The workflow has no separate
phase timing instrumentation: actual job/source timestamps will be reported,
and absent parsing/classification/validation timings will not be estimated.

READ ONLY baseline at `2026-11-08T15:38:55.304Z` preserves all 506 offers and
mappings, all columns of the seven Warrior rows, history count 539 / latest ID
10247, 709 scoped Review Queue rows and 49,115 approved_import_plans rows with
full-row hashes. Scoped parent/child/apply-run/batch-approval tables are empty,
with no active write-role session. A second READ ONLY check at 15:41:47.320Z
asserted production identity and the exact 261 canonical ledger identifiers:
CURRENT/live fingerprint
`755319fa4f9636e50cf8606e7a0b143945aa8bdd92c2183681e5285aecb4660a`.
No active potentially colliding workflow was present before dispatch.

Exactly one create-only local dispatch receipt records run `42496198266`,
attempt 1, `workflow_dispatch`, ref main, exact merge SHA above, input only
`operation=dry-run`, created `2026-11-08T15:42:52Z`, terminal failure at
`2026-11-08T15:46:26Z`. Actual refresh job `128778974371` failed at Fresh
live-source dry-run. No reviewed selector, owner confirmation, apply mode,
additional dispatch or replay was submitted. Executor, DB baseline/postflight,
fresh idempotency and Review Queue bind steps were skipped; special reviewed
apply and publication job `128779864664` were skipped too. Those skipped paths
are not reported as successful execution.

### Actual result and scope

**BLOCK / SOURCE_READ_FAILED / SOURCE_SCHEMA_MISMATCH**, first fatal product
**28570**, Skull Labs Angel Dust PUMP Pre-Workout. Exact final parser message:
`Expected one matching Product JSON-LD block, found 0`. The report records
**228 successfully parsed usable product pages**, **506 approved mappings**,
**zero executable plans**, **zero executed plans**, **zero produced review rows**
and **506 blocked rows**. Source scope remains 279 products. Canonical manifest
ordering puts 28570 at position 235: six earlier product-scoped isolations are
inferred from 234 processed predecessors minus 228 usable pages, and 44 later
products were not visited. Their identities/reasons were not retained in this
failure report and are not invented. A raw total of parsed source variations
was not retained; full source/variant identity coverage is not established.
Classification, local plan validation and database validator were not reached.
No source snapshot fingerprint or sealed apply artifact was produced. The
previous 6582 fatal error did not recur, but no 499/7 live success is claimed.

Artifact `13623616512` contains only the 907-byte failure report. Downloaded ZIP
SHA-256 matches its provider digest:
`0824153b3c4692eef813559f135de826d6fe2d0e724fb4d8af275b550ac645ba`.
Report SHA-256:
`cb5b158eb5d2a2f2aec7ef8cbebec93707da2f3c2b55a2ceedd05d570a7ffb56`.
Failure-report integrity is verified; absent executable artifacts are not
treated as valid sealed plans. No future apply scope can be approved from this
incomplete source attempt.

### Measured duration and retry behavior

Workflow create-to-terminal time: **214 seconds (3m34s)**. Actual refresh job:
**210 seconds (3m30s)**. Fresh source step: **148 seconds (2m28s)**. Recorded
source_captured_at `15:43:56.633Z` to fatal log timestamp
`15:46:23.8258493Z` is **147.192 seconds**, combining source reads and parsing.
Separate parsing duration is not instrumented. Classification/plan validation
were not run; no invented phase durations or parsing benchmark is supplied.
The original source log contains exactly one fatal schema line, last_attempt=1,
timeout=false, network_code=null and exactly one workflow exit 2. There was
one whole-source pass: #505's permanent-error stop worked in both the reader
and the workflow. Existing transient retry limits were not modified.

### Zero-write independent readback

READ ONLY after-capture at `2026-11-08T15:47:49.877Z` matches every column of all
506 offer and mapping rows. Shared before/after business hash:
`561cd5d9fe96e79ae71031e82e6e85b1e390d6d187a591d835191d6fb0c06d87`.
All seven Warrior mappings/offers, including prices, stock and last_checked_at,
are identical. No proposed Warrior facts or executable plans were produced;
their commercial review requirement remains unresolved. This failure produced
zero new review rows, not seven published cards. History remains 539 rows /
latest ID 10247. Full-row control hashes match: zero scoped parent/child/apply/
batch-approval rows, all 709 Review Queue rows and all 49,115 approved plans.
After CURRENT fingerprint remains
`755319fa4f9636e50cf8606e7a0b143945aa8bdd92c2183681e5285aecb4660a` / 261 entries.
No active parent or write-role session exists in the after-snapshot. Combined
with the inspected read-only code and skipped mutation paths, this verifies
**business writes=0, control writes=0, approvals=0, price_history writes=0**.
There is no new database plan or lock from this attempt; source data is the
blocker.

### One real cause and smallest general next step (no patch/PR)

The original workflow retained no raw HTML. One later successful single-page
diagnostic through the existing reader at `/?p=28570`, maximumAttempts=1,
captured complete HTTP 200 at `2026-11-08T15:48:46.945Z`, 213,605 bytes, SHA-256
`d88b55cfa2f9eabb07872b847413fcfe4f412265e4b4af95f1a15ddbda6a1829`.
Canonical URL, body product ID 28570 and heading agree with the approved parent.
The same parser error reproduces offline. The page explicitly says `Out of
stock` and `Not available to buy online`; it has no buy box, theme variation
payload, legacy variation form, Product/ProductGroup JSON-LD or any of the
three approved variant IDs **29091 / 29094 / 29097** (mappings 2613/2614/2615).
Only Organization/Store/WebSite/ItemPage/BreadcrumbList JSON-LD exists. This is
missing variant-level commercial evidence on an unavailable-parent page,
not an omitted dropdown option. The parent stock label cannot safely establish
price or stock for those three variants.

The first local diagnostic stopped at certificate trust before receiving HTML;
using the workflow's existing system-CA option completed the bounded page
read, without disabling TLS checks. Both diagnostic outcomes are preserved.
Neither was another workflow dispatch or full catalogue run; their durations
are excluded from actual workflow timing.

Preferred source repair is restoring exact public variant-level data upstream.
If review-only continuation is separately authorized, the smallest adapter
scope is a generic strict qualifier inside existing
approvedSourceFailureDisposition/product isolation for this unavailable-page
shape: complete approved-origin HTTP 200, exact parent ID/canonical/heading,
explicit scoped unavailability marker, absent purchasable controls and absent
or noncontradictory commercial data, bound to the exact current manifest.
Route every mapping of that qualified parent through existing
SOURCE_VARIANT_MISSING review with proposed_offer=null and no freshness change.
Retain collapse/aggregate checks and retailer-wide BLOCK for all other unknown
schema/identity errors. Do not infer per-variant OOS or prices from the parent,
add a product-ID exception or create a new executor/importer. This proposal
needs owner-approved policy and regression review before implementation;
no code, new PR, migration, apply or additional retailer run was made here.
No RESTORED status or production apply proposal is ready.

Local evidence: `tmp/505-main-dryrun-20261108/merge-receipt.json`,
`main-ci-summary.json`, `before.json`, `current-binding.json`,
`dispatch-state.json`, `dispatch-response.txt`, `source-watch.log`, `run.json`,
`jobs.json`, `source-job.log`, `artifact-integrity.json`, `after.json`,
`postrun-verification.json`, `timing-and-retry.json`, `28570-source.html`,
`28570-capture.json`, `28570-structure.json` and `28570-analysis.json`.
This closeout update is local to the worktree, outside the merged #505 tree;
no additional PR or code change is created.

## 8 November 2026 generic omitted-variation contract repair (code complete)

Base/main `e150183feef05f4071d55eac1a428ac541a83473` and merged PR #504 were
reverified on GitHub before work. Branch: `fix/six-pack-generic-variation-contract`.
The preserved full 6582 HTML reproduces the exact previous schema error before
the change; no source request was made for this task. The existing parser's
selected-default-only fallback was the general defect: complete nondefault
variants can also be absent from the theme's dropdown. Same-page JSON-LD is
source consistency evidence, not an independent external identity authority.

The existing corroborateVariant now requires both a valid unique selection and
a complete unique explicit variant combination, then exact ProductGroup and
Product membership/ID/SKU, parent binding, same-origin canonical/variant/offer
URLs, exact URL attributes, GBP price and matching availability. A second
Product with the same variation SKU but a conflicting ID is rejected too. No
product ID exception, new parser, new source path or identity inference exists.
Wildcard qualification/isolation from #504 and all approved bindings are intact.

Offline corpus audit found five unique full captures covering four products:
6303 (complete declared variants), 4705 (selected 4708 omitted), 6582 (complete
nondefault omissions), and two captures of 2769 (wildcard Any size). Six unique
reduced fixture versions were compared too. Main/new parser replay agrees on
6303/4705 and 2769; only 6582 changes from schema BLOCK to five exact parsed
rows. All 2769 captures still require WILDCARD_COMMERCIAL_UNIT_UNRESOLVED.
Historical native CSV snapshot contains 576 normalized records (July); it and
saved plans/reports do not establish current HTML shape. The local JSON audit
inspected 1,435 candidate files / 749 unique contents without finding another
embedded theme HTML capture. Of the 279 approved products, only four have
preserved page identity coverage in this audit: 275 lack replayable page HTML.
The prior 222 parsed pages are workflow evidence, not 222 replayable fixtures;
the 57 remaining pages in that failed attempt are not assumed defective.
An additional content search across all local worktrees/tmp/fixtures found 27
variation-document paths and no new pre-existing capture after SHA deduplication.
Eighteen saved archives (101 entries) and one text job log named .zip were
inspected too; none contains another theme HTML document.

Run 42485457991 logged five whole-source attempts, each reporting last_attempt=5
for the same final permanent schema failure: 25 bounded read attempts for the
failed product, with four whole-source workflow retries. Intermediate reader
failure codes were not individually logged, so this is not proof of 25 identical
schema failures. Offline replay of the old reader with preserved full HTML
reproduces five schema-failing reads and four sleeps for that deterministic
document; the new permanent-failure regression stops after one read/no sleep.
The existing bounded reader now stops recognized typed schema, identity,
duplicate, redirect, content-type, size and configuration failures immediately,
preserving the original cause/code and actual attempt count. HTTP/transport
retry limits, delays and source policy remain unchanged. Only the Six Pack
source CLI maps those permanent errors to exit 2; all four existing source-only
workflow loops stop that exit instead of restarting the source pass. Executor,
approval, writes, unknown write outcomes and schedules gain no retry path.

Regression fixture 6582 is reduced from the full capture, preserving the exact
heading/buy-box/payload and ProductGroup; full/reduced parser rows match. Tests
cover all five rows, arbitrary renamed IDs, omitted-variant identity/JSON-LD/
URL/price/stock negatives, selected-default compatibility, wildcard isolation,
actual Bash loop outcomes and reader terminal/transient behavior. The complete
offline scope test also combines captured 6582 rows with Warrior isolation,
classifier, sealed artifact and executor scope checks: 506 = 499 plans + seven
review rows, database_writes=0 and unchanged fixture state. This is test evidence,
not live source coverage or an offer refresh. Focused contracts pass **179/179**.
Local quick gate passes **1020 PASS / zero FAIL / three existing SKIP**; local
full passes **3596 PASS / zero FAIL / three existing SKIP**, including Guardian,
TypeScript, ESLint, baseline migration validation and production build. A
targeted lint rerun covers the final test additions; diff whitespace checks
pass. PR CI and isolated PostgreSQL integration evidence belong to the PR head
and are attached to its checks/description; the skipped integration job in
ordinary PR CI is not counted as real integration. Existing test filenames are
unchanged; the sealed 355-file
inventory hash is unchanged and verified (295 safe / 56 integration / four
artifact-bound). No test file was added, removed or renamed.

Local audit evidence: `tmp/generic-variation-repair/html-corpus-comparison.json`,
`json-corpus-index.json`, fixture/full comparison and focused/quick logs;
archival inventory is in the original workspace `tmp/six-pack-archive-audit.json`.
No Fit House, Jon's or Whey operation, production credentials, production write,
merge or new retailer workflow dispatch was used by this repair.
Next release boundary: owner review and a separately authorized merge, followed
only with owner authorization by exactly one new complete ordinary read-only
Six Pack dry-run on then-current main. Recheck 506 mappings / 279 products,
source fingerprint/classification/validator/sealed artifact and all seven
Warrior review rows from that fresh run. No apply scope or RESTORED status is
claimed from this offline repair.

## 8 November 2026 PR #504 merge and one complete read-only Six Pack attempt

The owner approved exact head `3c407e7d853db0fc97dcd0dadfafa68e9f0706de`,
standard squash merge and one `six-pack-offer-refresh.yml` dispatch on main
with only `operation=dry-run`. PR preflight found that exact head, unchanged
base `e5fcaed6722cd6e36c1389c52da934ce7607b932`, clean/mergeable state and all
ordinary checks passing. Full CI `42481865110` had 3564 PASS / three existing
SKIP; the separate actual PostgreSQL integration job `42481860243` had 149 PASS /
zero SKIP. The skipped integration job in ordinary full CI is not evidence.

Standard squash merge completed at `2026-11-08T13:28:06Z`, without admin bypass,
force push or reopening a PR. Merge/main SHA:
`e150183feef05f4071d55eac1a428ac541a83473`. Approved and merged tree SHA are
identical: `79f725bfcd52c3f9cf6fa3b681d496526f85c646`. Main push full CI
`42485098977` (actual full job `128745146108`: 3564 PASS / zero FAIL / three
existing SKIP) and Guardian `42485098909` both passed before dispatch. Final
GitHub API readback still has that exact main SHA.

Workflow/code inspection confirms ordinary manual dry-run only reads production
state and source, builds local plans/reports and uploads evidence. It skips DB
baseline/postflight steps belonging to apply, Review Queue bind/publication,
executor, approvals and special reviewed apply. Source code performs SELECTs;
artifact contract binding is local metadata, not a remote seal/write. The
existing source-step shell loop permits up to five internal read attempts on
failure; it was not changed. This authorization results in one workflow dispatch,
not a manual retry or replay. No apply-mode input or special selector was passed.

The `2026-11-08T13:31:43.784Z` verified-TLS REPEATABLE READ READ ONLY snapshot
preserves all 506 offers/mappings, full row hashes, all seven Warrior rows and
history count 539 / latest history ID 10247. Ledger 261 / production identity
were asserted. Scoped parent/child/apply-run/batch-approval tables have zero
rows; Review Queue has 709 scoped rows, hashed. No active write-role session was
found. A supplementary READ ONLY audit at 13:37:36.544Z while the source job
was still running records 49,115 existing `approved_import_plans` rows, a full
row hash and **zero** approvals created since dispatch. This supplementary
capture is not mislabeled as a pre-dispatch snapshot.

Exactly one dispatch was submitted and recorded locally with create-only
semantics: run `42485457991`, attempt 1, `workflow_dispatch`, main SHA
`e150183feef05f4071d55eac1a428ac541a83473`, created
`2026-11-08T13:32:37Z`, completed with failure at `2026-11-08T14:03:40Z`.
Actual source job `128746215837` failed in Fresh live-source dry-run. All five
built-in shell read attempts reached product `6582` and failed with
`SOURCE_SCHEMA_MISMATCH / Undeclared 6 Pack option is not a unique explicit
selection`; the first logged failure was `2026-11-08T13:43:40.8248471Z`.
The final reader error has last_attempt=5, timeout=false and no network code.
These were existing internal read retries, not another dispatch or workflow
replay. GitHub readback confirms run_attempt=1 and no later manual run.

The final report is **BLOCK / SOURCE_READ_FAILED**. Scope remains **506 approved
mappings / 279 expected products**, with **222 successfully parsed product
pages in the final attempt**, **zero executable plans**, **zero executed plans**,
**zero produced review rows** and **506 blocked rows**. This does not establish
full source coverage or a total live variation count. Classification and the
database validator were not reached; no source snapshot fingerprint or sealed
apply artifact exists. Zero review rows is not a successful 499/7 result:
source parsing stopped before classification. No safe confirmation, price/stock
delta or future apply scope can be asserted from this incomplete attempt.

Artifact `13620660080` contains only the 905-byte preflight report. Downloaded
ZIP SHA-256 matches the provider digest exactly:
`8850aa38d5e5b9738f2ad7e3b0a46f6bb4bcb9ed620361cd26df17a85b83f2bf`.
Report SHA-256:
`e6f2051f194e88f40a12ed4db0c40dcec90f0ef2cf28465cc4c667747e43ca70`.
Integrity of that failure report is verified; no sealed executable artifact
was produced. Apply baseline, Review Queue bind, executor, DB postflight and
fresh idempotency steps were skipped, as were special reviewed apply and the
Review Queue publication job. They are not reported as passed.

Independent READ ONLY after-snapshot at `2026-11-08T14:06:52.173Z` matches every
column of all 506 offer rows and 506 mapping rows. Before/after business hash:
`561cd5d9fe96e79ae71031e82e6e85b1e390d6d187a591d835191d6fb0c06d87`.
All seven Warrior mappings/offers, including price, stock and last_checked_at,
are unchanged; no proposed commercial values or executable plans were produced
for them. Their existing commercial review requirement remains unresolved;
no new Review Queue rows were published. History remains 539 rows / latest ID
10247. Scoped parent/child/apply-run/batch-approval tables remain empty; all 709
Review Queue rows have the same full-row hash. All 49,115 approved_import_plans
rows retain the supplementary snapshot hash
`afdce10c65f6b672ef737843acb36f72d4c194a43ebaf054d6ba0623ca1ed0d0`.
Together with zero approvals since dispatch at the supplementary capture and
the inspected read-only path/skipped mutation jobs, this verifies business
writes=0, price history writes=0, approvals=0 and control writes=0. Ledger
remains 261, with no active parent or write-role session in the after-snapshot.
There is no new database plan/block from this attempt; the source blocker
prevents the next refresh.

### First blocker diagnosis and precise next step (not implemented)

One bounded single-product diagnostic GET, using the existing page reader at
`/?p=6582` with maxAttempts=1, captured HTTP 200 at
`2026-11-08T14:06:16.297Z`. This was not another full dry-run. Canonical source:
`https://6pack-supplements.co.uk/product/cream-of-rice-2kg-nxt/`.
Complete HTML is 333,593 bytes, SHA-256
`db27f0a3e07e72f2c8dbb667bd44b28cad5012eec79e1852ffc8573b6be698bb`.
The current merged parser reproduces the same schema error offline.

The payload has five complete, nonempty, unique flavour combinations:
6583 chocolate coconut, 6584 apple pie, 6585 cinnamon cereal, 6586 gingerbread,
6587 strawberry cheesecake. Dropdown options contain only apple pie and
strawberry cheesecake; selected default is chocolate coconut. All five have
exact same-page ProductGroup/Product JSON-LD corroboration for variant ID/SKU,
parent membership, flavour URL parameters, GBP 15.99 and matching stock
(6583/6584 in stock, others out of stock). JSON-LD names and heading identify
Cream of rice 2kg - NXT. The selected-only fallback admits 6583; the first
unsupported complete unselected row is 6585, followed by 6586. This is a
dropdown omission compatibility gap, distinct from Warrior's wildcard
commercial-unit ambiguity. The diagnostic corroborates this captured page;
it does not prove later unvisited products are error-free.

Smallest proposed code scope: extend the existing corroborateVariant fallback
to complete, unique attribute combinations omitted from dropdowns even when
they are not the selected default, while retaining exact same-page parent,
variant/SKU, URL, currency, price and stock corroboration. Preserve duplicate,
missing, contradictory and wildcard guards; no product-6582 exception or new
isolation category. Use this captured fixture for regression of all five rows,
with negative cases for ambiguous combinations, wrong parent/SKU/URL, missing
JSON-LD, currency/price/stock disagreement and incomplete attributes; retain
existing selected-default and Warrior isolation regressions. This task only
prepares the evidence and proposal: no code change or new PR was made. A
bounded implementation/review and any fresh full source dispatch require new
owner authorization; no apply proposal is ready.

Local evidence: `tmp/504-main-dryrun-20261108/before.json`,
`dispatch-state.json`, `dispatch-response.txt`, `approval-schema.json` and
`approval-baseline.json`, `after.json`, `postrun-verification.json`,
`source-errors.json`, `artifact-integrity.json`, the downloaded failure report,
`6582-source.html`, `6582-diagnostic.json` and `6582-analysis.json`.
No Fit House/Jon's/Whey operation was performed. This closeout ledger update
is local; it is not part of the already-merged PR #504 tree.

## 8 November 2026 owner-confirmed Warrior identity and bounded product isolation (merged assessment)

### Exact owner decision; identity only

Owner authority: the 8 November instruction titled `6 PACK WARRIOR CRUNCH.
OWNER-APPROVED PRODUCT IDENTITY AND SAFE WILDCARD SUPPORT`, source text SHA-256
`b1ecf61cab3ae532a832854a54c94e6e23116277e096a23b3d8a14f02a9d9895`.
All existing identifiers and mappings below remain unchanged. Every canonical
variant represents one box of **12 x 64g = 768g**; existing per-bar size and
pack_count semantics are preserved, without changing product net_weight_g.

| External product / variation | Flavour | Offer / mapping | Canonical product / variant |
|---|---|---|---|
| 2769 / 3290 | Milk Chocolate Coconut | 2306 / 2492 | 1074 / 2286 |
| 2769 / 3291 | Dark Chocolate Peanut | 2307 / 2493 | 1074 / 2287 |
| 2769 / 3292 | Raspberry Lemon Cheesecake | 2308 / 2494 | 1074 / 2288 |
| 2769 / 3293 | Salted Caramel | 2309 / 2495 | 1074 / 2289 |
| 2769 / 3294 | White Chocolate | 2310 / 2496 | 1074 / 2290 |
| 2769 / 3295 | Banoffee Pie | 2311 / 2497 | 1074 / 2291 |
| 2769 / 3297 | Key Lime Pie | 2312 / 2498 | 1074 / 2292 |

This records owner fact review in the existing ledger. No runtime owner
override or unused approval manifest is introduced: the commercial block is
retained, and the current commercial reviewed-batch contract does not authorize
wildcard-to-fixed-unit inference. Any later use of reviewed evidence must use
a supported exact contract, source binding and independent commercial guards.
The decision does not authorize GBP 19.99 for arbitrary units, current stock,
new mappings, rebind, production apply or weaker source identity validation.

### Five independent findings

1. **Flavour:** the seven exact current payload IDs carry the seven exact names
   above and agree with the existing approved manifest.
2. **Canonical physical identity:** the owner confirms the boxes; the READ ONLY
   production capture at `2026-11-08T11:34:31.586Z` already has Pack=12,
   per-bar size 64g and these same canonical bindings. Ledger 261 was verified.
3. **WooCommerce identity:** current page capture at
   `2026-11-08T11:28:29.586Z`, HTML SHA
   `abce1b8bf315507c211b944cfc8cc9d4517caaff50c8caf9f37dc3f2cfe1030f`,
   has empty `attribute_size`. Actual storefront matching accepts empty values
   as Any attributes; 14/14 offline flavour x size selections resolve uniquely
   to the same variation ID for both 1pcs and 12pcs. Official
   [WooCommerce Any-attribute documentation](https://woocommerce.com/document/variable-product/#defining-variations-with-any-attributes)
   supports this interpretation; it does not establish a merchant sales unit.
4. **Live price unit:** the capture reports GBP 19.99 and a 12 x 64g label for
   each variation, but both selector sizes reach that same row. Neither equal
   prices, images, page defaults nor owner canonical identity establish which
   selection the merchant contract prices as a fixed box. This remains unresolved.
5. **Live stock unit:** the same source rows report false for both size
   selections. Box-specific availability remains unresolved; owner identity
   confirmation is not live stock evidence. No cart, checkout or order was used.

Original native WooCommerce CSV SHA
`6b9d131c658077b7f3982ebf94c80f34b6ae31ae4b158750d041adb73e6b1190`
also has blank per-variation sizes; it is historical identity context, never
current price/stock evidence. Latest retained natural full refresh
`42470470122`, artifact `13613319233`, source timestamp
`2026-11-08T10:27:34.758Z`, blocks on 2769 after 134 pages with zero executions
or writes. No new full dry-run is justified merely by owner unit confirmation.

### Existing product isolation extended to one fully proved failure class

The owner explicitly authorizes this narrow assessment and a compatible change
on PR #504; source instruction SHA
`3b2f923e1bc1ae27a0e803772687693f19b181792a99dc2fdb6e9d627d56d2bc`.
The original BLOCK was reproduced first (31 existing adapter tests PASS), then
the new 499/7 test failed on the original wildcard block before implementation.

The parser still returns no priced/stocked wildcard offer. For a completely
consumed HTTP 200 HTML body, the existing reader additionally supplies generic
document provenance to its parser callback: request/response URL, content type,
completion, byte count and SHA. Failed reads never receive completion proof.
Redirect/origin checks now run before HTTP error interpretation; a separately
reproduced regression showed that a foreign 404 could otherwise be mistaken
for product absence. Unchanged legitimate same-origin terminal 404 handling is
retained. No retailer condition is added to the shared reader or its disposition.

The Six Pack adapter refines the existing disposition only when all of these
conditions hold: typed `WILDCARD_COMMERCIAL_UNIT_UNRESOLVED`, the expected product,
clean bounded-reader transport context, complete HTML document, same approved
origin/product URL, exact current capture timestamp, recomputed document SHA
and byte count, and only the recognized `attribute_size` wildcard. Every source
variation must be in the approved manifest and every approved variation of the
product must be present and unresolved; extra, missing or unknown IDs fail
retailer-wide. The manifest SHA is fixed to the existing configured authority.
Cross-product shared canonical-variant dependencies cannot be split. Re-parsing
the retained document must reproduce the entire typed issue exactly. Existing
same-page JSON-LD checks additionally corroborate every wildcard ID/SKU, parent,
heading, URL, currency and reported commercial value; they do not accept that
value as the box's offer. No product or variation number is a runtime condition.

Only then, with ordinary `isolateUnsafe=true` and no special reviewed execution
mode, the same `isolatedSourceFailures` map excludes that product from trusted
commercial source rows. The same classifier produces existing
`SOURCE_VARIANT_MISSING` quarantine rows because no usable commercial variant
exists in the normalized source. This does not claim the raw product vanished:
the failure disposition and Review Queue evidence reason retain the exact
wildcard-unit cause. Existing manual identity/source-review cards have no source
price, KEEP_UNCHANGED state and no executable action. The publisher checks the
product, manifest, variation and document-hash linkage before displaying that
reason; no new approval/reason-code class is introduced.

Full raw HTML and transport/manifest evidence remain once in the existing
report's `source_failures`, covered by the existing report file hash and overall
snapshot fingerprint. Per-row evidence retains its linkage without duplicating
the HTML. Review Queue publication stores the existing bounded references,
not raw HTML or an invented commercial fact. The seven rows have no plan or
proposed offer and cannot advance last_checked_at. The approved 506 mappings
remain intact; successful source rows plus explicitly isolated rows must still
account for all 506. Source-collapse counts remain conservative and thresholds
are unchanged; broad 404/wildcard failures still block the retailer.

No product/variation ID condition, fixed unit, default-size expansion, owner
override, price conversion or stock inference is added to runtime code.
Shared executor, classifier, validator, locks, approvals, fingerprint algorithms,
thresholds, production manifests and schedules are unchanged. Generic reader
provenance and stronger redirect checks do not weaken source safety. The seven
rows remain excluded from commercial execution while independently safe rows
can reach the unchanged planner/validator/approval/executor/postflight paths.

Smallest missing proof: an authoritative current, exact variation/configuration
binding that establishes the unit to which both price and availability apply,
and resolves the 1pcs/12pcs ambiguity. A future adapter acceptance rule must
verify that proof against the unchanged approved box identity and reject
unit-dependent price/stock conflicts; owner identity approval cannot replace it.
No further owner approval alone can turn today's source into an executable box
offer. Once this PR is reviewed, its checks pass and deployment is separately
authorized, one ordinary full read-only preflight of all 506 mappings is a
justified next validation. It must freshly prove the whole source and may find
other review/blockers; 499 is not a live promise. The seven can leave review
only after authoritative commercial-unit proof. Production apply remains a
separate exact-plan decision. No new approval system or executor is proposed.

### Validation and handoff

Focused adapter/reader/publisher/executor tests: **105 PASS, 0 FAIL, 0 SKIP**.
The complete isolated fixture accounts for 279 products and all 506 mappings:
499 safe plans, seven unchanged source-review rows, zero omissions or dry-run
writes. Shared executor scope validation accepts only the 499 plans. Existing
postflight passes the modeled 499-only freshness advance, and rejects a price,
stock or freshness change to a review row. A second isolated source run gives
499 VERIFY_NO_CHANGE plus the same seven review IDs. Publisher guards produce
seven non-executable manual identity cards with null source price and the exact
wildcard reason. These are simulations, not production apply/postflight evidence.

Adversarial cases cover corrupted hashes/bytes/timestamps, wrong manifest/IDs,
unapproved source variants, unknown wildcard attributes, invalid SKU/JSON-LD,
duplicate IDs, partial documents, incomplete HTTP bodies, foreign/invalid
redirects including HTTP 404 and changed ports, missing scope, size-specific
price/stock variants, isolation disabled and source collapse. All remain
retailer-wide BLOCK with no artifact/plans/writes. Existing 6303, 4705/4708,
ordinary complete attributes and legitimate 404 isolation regressions pass.
The retained actual 11:28 single-product HTML also qualifies during an explicit
offline historical replay, with all seven exact IDs and the same document SHA;
this is not a new live fetch or proof of the other 278 products.
Inventory reviewed: unchanged 355
files and seal `7c2d270f8b1bc713d3921bf108f34611a4d4c941bd53e461d18824fe2c6037c4`.
The earlier diagnostic-only iteration's local/CI full gate (3558 PASS, three
existing SKIP) and integration 42477938614 (149 PASS, zero SKIP) are historical
evidence only, not validation of this isolation change. Current local quick:
**469 PASS**; current local full: **3564 PASS / 0 FAIL / 3 existing SKIP**, including
lint, TypeScript, production build and baseline migration checks. Guardian
passed before and after this ledger edit; `git diff --check` passes. Fresh
isolated PostgreSQL integration and exact-head full CI are required before
handoff, with final run links/results recorded in
[existing PR #504](https://github.com/SupplementScout/supplementscout/pull/504).
No additional retailer HTTP request, deployment, merge or production refresh
is performed. Full current-head validation is recorded in the existing PR #504.

Fit House's four unresolved cases remain untouched; no request follows its
11:28 HTTP 429. Whey/Jon's completed 8 November refreshes and all schedules
remain untouched. This task adds no recovery, importer, worker, scheduler,
executor or parallel approval path and preserves RA-001.

## 8 November 2026 approved migration deployment and canonical closeout (historical)

Authority: the owner's `SUPPLEMENTSCOUT. ZATWIERDZONE WDROZENIE #502 ORAZ
DIAGNOZA FIT HOUSE` instruction explicitly approves squash merge #502, exactly
one canonical production migration and its receipt-based technical PR/merge.
It does not approve a control close or business execution.

PR #502 merged at `2026-11-08T06:53:24Z` as
`10996f9d51fd6d8a6908c2132a2d565cf06f965a`, tree
`09a05018141872f8d6f2a12bdab56d8c97bae8de`, identical to the reviewed candidate.
Approved full CI `42455171799`, actual PostgreSQL integration `42455170019`
and Guardian `42455171743` were green for that unchanged tree; no bypass was
used. Pre-deployment Guardian also passed.

Read-only repeatable-read metadata at `2026-11-08T06:57:11.081Z` attested
production project `aftboxmrdgyhizicfsfu`, the canonical database identity,
owner `postgres`, `read_only=on`, ledger 260 / `17a00891...`, no row for
migration `20261107190000`, no active colliding database session and the exact
reviewed original procedure/security metadata. The actual file SHA was
`0c6a7ef27021c0ba2dc5ef38eea3289b8238e4dc3220ede03de6210336263ddf`;
real `unwrapTransaction` passed, and canonical pending contained only that file.

Exactly one `apply-selected-migrations.js --environment=PRODUCTION
--project-ref=aftboxmrdgyhizicfsfu --mode=apply --confirm=e681f06f0409b160`
returned `PASS / committed:true`. No rehearsal, retry, alternate SQL writer,
`db push` or other migration was used. Its committed readback recorded ledger
**261**, fingerprint
`755319fa4f9636e50cf8606e7a0b143945aa8bdd92c2183681e5285aecb4660a`,
and exactly one applied identifier. Products 1399, variants 4070, mappings 4361,
offers 4361 and price_history 48525 were unchanged before, within and after apply.

The applicator generated the actual
[`selected-migration-repository-closeout-v1` receipt](evidence/PLANNED-CONTROL-MIGRATION-CLOSEOUT-2026-11-08.json),
normalized SHA-256 `6955cde7ae114d348d61ab66f60e60955958c2f84e3619b23e19394ed85d478d`.
The existing verifier returned `POST_APPLY_VERIFIED / CLOSEOUT_REQUIRED`.
Only the receipt's three repository transitions are implemented: production
pending becomes empty and the production selector count/fingerprint becomes
its `post_state`. Shared runtime bindings derive from that same inventory.
Staging exclusions/pending/identity are unchanged; no applied-exclusion or
secondary runtime state is added. The SQL and all application/recovery/runtime
logic remain byte-identical to merged #502.

Independent read-only metadata at `2026-11-08T07:00:36.652Z` found one migration
row and the exact PostgreSQL procedure definitions and security metadata from
the reviewed integration artifact. Compiled internal body SHA-256 is
`35977d1adeb271929097dae9056ac15106a10fdf9512cf713959b11f51cb7914`;
the entire public wrapper remains unchanged at
`053dfa3f55a92cf6de8835fa880600d75656f40f536b240e32ee1d4452c84efb`.
Both remain owned by `postgres`; internal is DEFINER, wrapper INVOKER;
`search_path=pg_catalog, public, pg_temp`; EXECUTE belongs only to postgres
and the dedicated production approver, without grant option. Counts and complete
row-content digests for all five business/history relations and seven
control/apply/approval/recovery relations were identical before and after.
No plan was closed, approved, replayed or reset.

Closeout regression tests retain historical 259/260 and prerequisite 256/257
fingerprints while checking current 261 and empty pending; the real applicator
compatibility regression remains. Focused tests: **173 PASS, 0 FAIL, 0 SKIP**.
The unchanged 355-path test inventory needs no reseal. Project Guardian passed
before this evidence update. Final local quick/full, PR checks, independent
receipt/diff review and the canonical `CURRENT / ALREADY_CLOSED` verification
after standard closeout merge are required before proceeding to Jon's
read-only discovery/preflight. That preflight and the official Whey diagnostic
are evidence only; any exact control close requires a new owner decision.

## 8 November 2026 two-blocker repair evidence

This is preparation for review, not a claim of production restoration.

**Migration compatibility.** At `2026-11-08T06:25:49.937Z` / `06:25:50.211Z`,
explicit READ ONLY repeatable-read transactions through the existing verified-TLS
PostgreSQL client and canonical `databaseState` confirmed the migration version
`20261107190000` absent from production and staging. Targets were the canonical
project refs/identities, both sessions reported `read_only=on`. Production remains
ledger **260**, fingerprint
`17a00891dff4e0a4f53050a018594fd505aa0aabc02b5281580b42895d7fd61e`;
staging remains **120**,
`31dc3e6e90dab56dd00843bef441cfba400e1d9480d2940f41b46cfff6e32277`.
No future ledger binding is recorded as current.

The real `unwrapTransaction` reproduced the pre-connection failure on the
original file. Only its two leading comments moved after `begin;`, matching the
existing migration convention. Executed SQL, recovery logic, owners, ACLs and
security clauses are byte-identical. The applicator itself is unchanged.
Old file SHA-256 (historical preparation evidence retained below):
`f6d0bf7724ae6fe2e2f1e4e3df2bcdb89c50a4edf765dc4858f65741915eb69d`.
Current pending SHA-256:
`0c6a7ef27021c0ba2dc5ef38eea3289b8238e4dc3220ede03de6210336263ddf`.
Only the canonical production pending pin, staging exclusion and matching selector
test pin changed. Deterministic production confirmation is now
`e681f06f0409b160`; it is not execution authorization. The existing applicator
regression reconstructs and hashes the original rejected file, accepts the actual
new file and verifies identical transaction body and one outer wrapper. The
existing disposable PostgreSQL harness now prepares all three migration probes
through the real exported `unwrapTransaction`, including incompatible input,
success and replay. Actual final-SHA PostgreSQL execution is required below.

**6 Pack source evidence and decision.** Run `42414877241` stopped at source
product 2769 after 134 of 279 pages. Its 506 blocked rows mean interrupted source
coverage, not 506 invalid offers. No complete source fingerprint or sealed apply
artifact was produced. The existing main-only full-source workflow is preserved;
a feature-branch full live run is not authorized by bypassing that gate.

The read-only corpus audit enumerated all available workspace paths, inspected
HTML, source/snapshot JSON, embedded-source formats and 363 ZIP candidates
(17,880 entries; two candidates were actually text logs). Before the new capture,
the retained 6 Pack HTML comprised two full captures and two reduced fixture
contents (6303 and 4705); duplicate worktree copies and LF/CRLF copies are not
additional source samples. One retained normalized CSV snapshot contains 576
records, SHA-256
`ea5afeaf582a48980b6b471d0fda098481b0b30eb6812dd4be559c2fdf31a34f`;
it contains flavour-only 2769 records but no original theme DOM or size binding.
No retained raw HTML for 2769 existed.

One bounded public GET through the existing reader, `maximumAttempts=1`, captured
2769 at `2026-11-08T06:26:57.434Z` and reproduced the exact schema failure. No
403/429, alternative fetcher, retry loop or database access was involved. Raw
HTML: 345,770 bytes, SHA-256
`a87fb7f7715da3c4ece654cfc09fb0ef6a7efb17a79de11ac66d1acffda31f1d`.
The reduced fixture retains exact attribute declarations, selected values, row
identity/commercial data, price description and same-page JSON-LD. It does not
fill missing values.

| Source structure | Evidence and current outcome |
|---|---|
| Legacy WooCommerce variation form / simple Product | Existing shared-reader and adapter regressions retained; supported without runtime changes. |
| Complete theme row attributes | 6303: five exact flavour variants, options complete; the full capture selects Watermelon within the dropdown, while the reduced fixture uses an empty selection; both supported. |
| Complete explicit selection omitted from dropdown | 4705: six exact variants; selected 4708 requires the existing exact same-page group/variant ID, SKU, option URL, GBP price and availability corroboration; supported. |
| Blank per-row attribute with multiple declared choices | 2769: all seven rows have `attribute_size:''`; dropdown offers `1pcs` and `12pcs`; selected `1pcs` is only a page default. JSON-LD Product/Offer URLs and properties identify flavour only; price HTML says `12 x 64g bars`. Correctly blocked as `SOURCE_SCHEMA_MISMATCH`. |
| Missing keys, invalid identity, duplicates, conflicting selected JSON-LD or missing commercial evidence | Existing typed schema/identity/duplicate guards and regressions retained. |

For 2769 all seven IDs/SKUs agree, prices round to GBP 19.99, stock is explicitly
false and maximum quantity is 20. These facts cannot establish the absent size.
Independent review reached the same conclusion: accepting or filling size would
require guessing. **No parser runtime change is justified by this evidence.**
The new regression preserves the block for blank/missing/null/whitespace row
attributes, even with a default or a single remaining dropdown choice. Its real
reader-to-run downstream case proves no classification actions, executable plan,
Review Queue rows, sealed apply artifact or database writes. Offline replay also accepts both full retained captures (five/six variants) and
reproduces the exact schema block on the full 2769 capture. The shared reader,
other adapters, classifier, approval and executor are unchanged.

Focused local validation: migration/applicator/selector/close contracts **95 PASS,
0 FAIL, 0 SKIP**; 6 Pack plus shared page-reader **41 PASS, 0 FAIL, 0 SKIP**.
Test inventory was reviewed: the existing 355 test paths and seal remain intact;
only cases and one source fixture were added. Project Guardian passed before
this ledger update. Final quick/full gates, actual integration CI and independent
final-SHA review must be recorded in the PR before handoff. Historical skipped
artifact tests must not be reported as executed integration passes.

Architecture remains the approved RA-001 direction with current production
routes preserved: no scheduler, queue, importer, executor, recovery framework,
product allowlist, retry expansion, approval change or new source of truth.
No production/shared-staging writes were performed. The single next release
sequence, after separate approval, remains: review/merge; one full 6 Pack dry-run
(which may correctly remain source-blocked); exact canonical migration and
receipt-based closeout; fresh Jon's preflight; separately approved exact control
close; Jon's and Whey Okay verification. No source or recovery blocker is waived.

## 7 November 2026 final review and deployment decision package

Authority: review, minimal in-scope corrections, safe CI, disposable PostgreSQL,
existing branches/PR updates and deployment preparation only. No merge to main,
shared database migration, control close, approval/apply, schedule/ACL/credential
change or writing automation dispatch is authorized. This entry is one package
for both existing PRs. Final readiness is gated by their final SHA-bound checks,
the compiled-procedure artifact and the isolated combination readback recorded
in the PRs; this documentation is not execution approval.

Architecture review retains one execution path. PR500 changes only the 6 Pack
adapter and its regressions: no product/variant ID exception, source guessing,
shared reader change or second JSON-LD library. The existing generic Product
extractor strips variant query/hash and flattens group relationships, so the
small local traversal is needed for this storefront representation. The same-page
JSON-LD is a consistency check, not an independent external source. Schema,
identity and duplicate errors remain typed through the bounded reader; the
existing systemic run regression now proves all of them BLOCK the whole source
before classification, planning, artifact creation or writes. An exact HTTP404
retains its separate existing product-isolation policy.

PR501 keeps the same public RPC, internal implementation and coordinator. No
runtime correction was found necessary in this final review. The existing
PostgreSQL harness now retains actual complete pg_get_functiondef/prosrc before
and after, their exact diff and owner/ACL/security settings. It proves one
insertion point, unchanged full public wrapper, unchanged legacy internal body
apart from the inserted branch, rejected incompatible source and rejected rerun.
The pinned original normalized internal source SHA-256 is
`84bb206a0e769067f3af4992bfd30875d5812c9a56179fa9a100b0814dc6f8f2`.
The final migration file remains
`20261107190000_extend_never_approved_planned_control_close.sql`, SHA-256
`f6d0bf7724ae6fe2e2f1e4e3df2bcdb89c50a4edf765dc4858f65741915eb69d`.
Hash-gated text edits follow existing migration practice, including
`20261027150000_extend_sequential_parent_approval_to_gladiator.sql`;
this proposal adds no maintained second copy of the procedure. Generated SQL
is a test artifact only. The existing Quality Gate uploads that bounded artifact.

The internal function remains postgres-owned, VOLATILE, SECURITY DEFINER with
search_path pg_catalog,public,pg_temp. The public wrapper remains SECURITY
INVOKER and checks the dedicated production approver. Owner and approver retain
the existing EXECUTE ACL; PUBLIC, anon/authenticated/service_role and executor/
validator receive no new privilege. Actual artifact metadata is authoritative.
The PLANNED case requires null approval/rollback fields and zero dependent
records, an elapsed original deadline, matching target/ledger and a full-state
rehash under execution/retailer and row locks. Statement-level test triggers
abort any INSERT, UPDATE or DELETE on all six business/history tables, including
in-place value changes that unchanged counts alone would miss. Existing expired
and partial-prefix cases are executed in the same disposable harness.

### Fresh bounded control evidence (not close authorization)

At2026-11-07T20:35:03.664Z the existing official read-only preflight, using its
previously authorized owner connection, found Jon's retailer10 parent
`e6cdaae2-108e-47a2-9f0f-88ce51a85ed5`, fingerprint
`313c1fdda3f61264388ac7cddaea86be8c634156089ee48eaf9d798dddc267af`,
10 PLANNED children/491 rows, all approval fields null and all six dependent
counters zero. Original deadline2026-11-06T12:46:49.416Z elapsed. The current
SQL control-state fingerprint is
`5bdae9a53cfcacafb37b4a6e2810735f54571aefd2c8fb440ecb105805ac8fd3`.
The production ledger is still260 /
`17a00891dff4e0a4f53050a018594fd505aa0aabc02b5281580b42895d7fd61e`.
The generated READY_TO_CLOSE classification is preparation only; the new RPC
branch is not deployed and this state is not an owner-approved execution seal.

Official Whey control-diagnostic run
[42411850637](https://github.com/SupplementScout/supplementscout/actions/runs/42411850637)
at20:37:21-26UTC used the existing validator read RPCs. Whey is retailer3.
It returned BLOCKED_CONTROL, exactly that Jon's parent, 10 PLANNED children,
zero active apply runs, import/offer approvals and conflicting sessions. It
started no source capture and reported zero attempted/completed business or
control writes; every writing job was skipped. A subsequent official READ ONLY
discovery for retailer3 returned zero own active parents. The initial incidental
discovery of retailer14 is retained separately and is not Whey evidence. These
are as-of reads; they do not reserve the database state for future execution.

The registered parent proves registration committed. The prior child-approver
client timeout has no matching committed approval/apply evidence; the current
tree is wholly unapproved/unexecuted. Its underlying latency/root cause remains
unknown. Recovery clears an abandoned control tree; it does not fix that timeout
or justify changing timeouts/retries. Fresh Jon's and Whey runs plus postflight
and absence of the same blocker in those observed runs are later acceptance
conditions; one successful run cannot prove permanent stability.

### One decision package; separate operation authorities

| Operation requiring owner authority | Entry conditions and exact scope | Expected effect and stop condition | Confirmation |
| --- | --- | --- | --- |
| Merge500 then501 | Final SHA-bound checks green; reviewed combined tree preserves both ledger entries and separate code scopes | Publish reviewed code only; stop on changed HEAD/base or failed required review/check | Read merge SHA and tree against reviewed candidate; no production dry-run in this preparation phase |
| Deploy the one pending production migration | Fresh target/ledger260 match, exact file SHA above, reviewed compiled procedure/security and explicit migration approval | Existing apply-selected-migrations only, canonical pending confirmation c2ca9299b4ca719a; schema plus one ledger record260-to261, no control close/business DML; stop on any source/ACL/ledger drift | Existing post-commit readback and generated selected-migration-repository-closeout-v1 receipt |
| Canonical repository closeout | Only after committed migration and exact readback | Consume the pending entry and update PRODUCTION ledgerCount/fingerprint from the existing generated closeout, not an ad hoc pasted hash; stop on missing/unknown commit result or drift | Expected derivation261 /755319fa4f9636e50cf8606e7a0b143945aa8bdd92c2183681e5285aecb4660a; verify runtime binding/selector and required checks |
| Exact control close | After schema deployment AND canonical binding closeout: one fresh preflight of current exact parent/tree/ledger, terminal origin workflow/no writer, owner reviews its exact state fingerprint | Existing manual recovery only, explicit OWNER_APPROVED_PLANNED_CONTROL_CLOSE plus owner-supplied state hash; supersede only parent+10 children (11 control writes), no approval/business/history write; stop on state change, activity, guard mismatch or unknown result; no automatic retry | Existing independent read-only postflight checks terminal identities/audit, zero approvals/apply/recovery records, preserved history and zero business deltas |
| Fresh authorized refresh | Close postflight valid, fresh source and fresh plan in existing immutable scopes; no replay of old manifest or review rows | Existing schedules/workflows and guarded approval/executor only; ordinary price/stock/freshness writes may resume; stop on source, identity, anomaly, approval or postflight failure | Complete source classification, actual execution/postflight and idempotency under existing contract; Jon's and Whey specifically rechecked for recurrent block |

The one missing step for a concrete future close decision is a fresh preflight
AFTER migration deployment and canonical binding closeout. The historical or
current pre-deployment hash is not substituted for that later owner decision.
No apparently executable close command is supplied now. Push/merge cannot apply
the SQL automatically: no workflow calls the migration applicator or db push;
the relevant automatic jobs only validate/build/preview. The proposal remains
production-pending and staging-excluded. No dependencies are installed on shared
staging for this test.

Closing the common parent can allow the already enabled Jon's (04:47UTC) and
Whey (02:17UTC) schedules to reach their existing write path again. Other enabled
shared refreshes can also cease encountering that global guard, but retain their
own source/scope guards. This is not a read-only operational consequence; normal
scheduled business writes remain possible. No scheduler is paused or activated
here, GYM HIGH is not reconfigured and Predators stays unactivated.

The two PRs deliberately keep separate code changes. Their common ledger header
and selected-default subsection are reconciled identically before final tests;
501 retains the full prior restoration evidence plus this decision package.
The isolated combination uses500 then501, without a merge to main or a new PR.
Its exact parent SHAs/tree and validation belong in the existing PR evidence.

## 7 November 2026 approved follow-up preparation ? code review only

The owner explicitly approved (A) the selected-default4708/parser-error fix with
regressions and a review PR, and (B) the never-approved PLANNED recovery extension,
isolated tests and a forward-only migration proposal. Both scopes remain within
this one incident task. No merge, schema deployment, close, approval or production
refresh is authorized by these decisions. No live source or database operation
was performed during this preparation. The readback below is retained historical
evidence from the authorized restoration phase, not a fresh production preflight.

### 6 Pack review candidate

PR [#500](https://github.com/SupplementScout/supplementscout/pull/500), head
`0eca6936481722f29a6155d4e0e01795f8c0d34e`, extends only the existing adapter.
A unique complete explicit selected map must agree with exact JSON-LD parent,
variant, SKU, attribute URLs, GBP price and stock. All other unknown options
remain blocked. Typed source errors preserve schema/identity/duplicate codes.
The reduced4705 fixture retains all six source variants. RED reproduced both
failures; focused24/24, local quick/full, independent39/39 and PR full
[42405617340](https://github.com/SupplementScout/supplementscout/actions/runs/42405617340)
pass. Integration evidence belongs to the PR. No merge or live rerun followed.
Status: `CODE_READY_FOR_REVIEW / LIVE_DRY_RUN_BLOCKED / SCHEDULED_APPLY_NOT_YET_VERIFIED`.

### Existing recovery extension review candidate

The same `retailer-control-plan-recovery.js` and
`close_expired_retailer_offer_sync_approval` RPC handle a new explicit v2 kind,
`NEVER_APPROVED_PLANNED_SEQUENTIAL_PLAN`. All parent/child approval fields must
be null, all children PLANNED and six dependent approval/apply/recovery counters
zero. The original registered plan deadline must have elapsed; no expiry or
approval is invented. Current SQL hashes the full parent and ordered child rows
in UTC during read-only preflight and recomputes that hash under the existing
global/retailer locks and row locks immediately before closing. Existing v1
expired/unexecuted and partial-prefix behavior stays byte-for-byte intact.

The forward-only proposal
`20261107190000_extend_never_approved_planned_control_close.sql` verifies the
existing function source SHA-256, owner, security and ACL before adding the new
branch. It changes no grants, adds no RPC/table and closes no plan on deployment.
It is SHA-pinned pending only for production and SHA-pinned excluded from staging, which does not have the prerequisite production RPC. Runtime ledger bindings
stay production260 / staging120. Derived post-deployment261 (production) /122 (existing staging pending set) fingerprints
are proposals, not evidence of deployment. Existing migration-apply confirmation
changes with the pending set; deployment requires its own exact owner approval.

A future planned close requires `OWNER_APPROVED_PLANNED_CONTROL_CLOSE` and a
separately supplied exact `planned_control_fingerprint` from the owner's
reviewed preflight. A generated READY_TO_CLOSE artifact is not owner approval.
The existing manual workflow forwards that exact input; neither schedule nor
default refresh modes invoke close. Fresh readback must still match, the
originating workflow must be terminal and no active writer may be present.
The old Jon's readback/fingerprint alone cannot authorize execution.

Terminal status is SUPERSEDED for the parent and every child; expected control
writes are N+1 (11 for the retained Jon's10-child tree), zero business/history
writes and no approval row. Existing audit logs bind the exact request/state and
result. Exact replay returns zero-write already_closed; the coordinator never
retries, including after failed postflight. Postflight checks all identities,
terminal statuses, audit, zero approvals/dependent records and unchanged ledger
and business counts. Partial APPLIED prefixes retain the prior contract.

Regression coverage uses existing test files: strict never-approved validation,
full mocked CLI/readback/RPC/postflight, wrong owner state, state drift, rollback
and count mismatch. The existing disposable PostgreSQL harness applies the new
migration, checks no state changes and replay rejection, reruns old expired and
partial scenarios and executes a10-child/491-row planned scenario including
valid-shaped wrong state hash, metadata/evidence guards and injected atomic
rollback. Local quick/full and actual isolated CI are required; final results
and exact candidate SHA are attached to the review PR. No Docker is required on
the owner's laptop; CI uses a disposable PostgreSQL container without production
credentials. The reviewed test inventory remains355 paths with unchanged seal
`7c2d270f8b1bc713d3921bf108f34611a4d4c941bd53e461d18824fe2c6037c4`.

Status: `REVIEW_CANDIDATE / MIGRATION_NOT_APPLIED / CONTROL_CLOSE_NOT_EXECUTED`.
Jon's and Whey are not restored. Fit House, Review Queue and other retailer
readbacks below are historical as-of evidence; no repeated full audit or natural
schedule monitoring was performed in this code-preparation scope. Homepage and
issue#497 remain outside scope.

## 7 November 2026 authorized restoration â€” merged, read back, blocked safely

This entry supersedes the earlier incident's no-merge/no-dispatch boundary only
as expressly authorized by the owner's next instruction: standard merge #499,
one full read-only 6 Pack dry-run on merged main, existing natural 6 Pack
automation, and current Jon's/Whey readback/recovery preparation. It does not
authorize additional application logic, migration, fabricated exact approval,
arbitrary owner/service-role fallback or replay. No new runtime was created.

### 6 Pack â€” PARSER_DEPLOYED / LIVE_DRY_RUN_BLOCKED

PR [#499](https://github.com/SupplementScout/supplementscout/pull/499) merged
normally at18:40:42UTC as **b253a5c5b54b3bef84777d4862cbb9f2c5ed136f**.
Candidate **d15dc617a83aa122669da2ca87eeb5a77a15223d**, base7d9defd and required
checks remained unchanged; branch protection/rules/review readback imposed no
additional reviewer requirement. No admin bypass. Candidate and merge trees
are equal. Existing full3542 PASS/3 existing SKIP and actual integration148
PASS/0SKIP still apply; automatic main full42402468766 and Guardian42402468771
also passed. No duplicate CI dispatch was made in this restoration phase.

Before dispatch, the current workflow and called source code were rechecked:
manual `operation=dry-run` skips approve/apply, plan registration, source binding,
Review Queue publication, postflight and idempotency. No natural 6 Pack run was
active. Exactly one workflow was dispatched:
[42402480456](https://github.com/SupplementScout/supplementscout/actions/runs/42402480456).
It **FAILED/BLOCKED**, with **0 database writes**. The existing workflow's own
bounded retry policy ran unchanged; no second workflow or manual apply followed.

Artifact **13586546086**, `six-pack-offer-refresh-42402480456-1`, ZIP digest
**1aa2e604fc288e885571dd8a38decf6ba37b532d4058a2d5bc40d66e5c581a0c**:
approved scope506 mappings /279 distinct product IDs; fetched25 pages before
product4705 failed. The report's506 blocked rows denote incomplete source
capture/classification, not506 proven invalid offers. Review/executable counts
are not a completed partition. No complete source fingerprint or sealed apply
artifact was produced. It is not `LIVE_DRY_RUN_PASS`.

One bounded existing-reader GET of product4705 at18:49:57UTC returned200 and
334693bytes, final product `7nutrition-bodybuilder-mass-gainer-7kg`. Offline
replay of that unchanged capture reproduces `SOURCE_SCHEMA_MISMATCH / 6 Pack
variation attributes do not match their declared options`. Variant4708,
`Chocolate caramel hazelnut`, is present in the buy-box variations, explicit
`selected` value, visible selected label and matching JSON-LD Product node, but
absent from the five declared dropdown options. It is approved mapping2255 /
offer2069 /canonical product129 /variant2004. PriceÂ£59.99 and in-stock state
are source observations, not approved writes. The existing reader catches the
adapter's plain Error and relabels it `SOURCE_UNAVAILABLE`, hiding the parser
reason. This is not demonstrated network failure.

Smallest proposed further scope, **not implemented**: recognize only a fully
bound, unambiguous explicit selected-default variant with exact parent/variant
and retained JSON-LD price/stock consistency; all other unknown options remain
blocked. Use the existing `WooCommerceSourceError` contract at the adapter edge
to preserve typed failures, without a permissive shared-code allowlist. Add the
retained4705 regression and negative mutations. This is additional logic beyond
#499 and requires owner authorization. **SCHEDULED_APPLY_NOT_YET_VERIFIED**;
do not wait indefinitely for a future schedule or claim production recovery.

### Jon's and Whey â€” actual blocker identified, no close executed

The approved validator diagnostic
[42402555453](https://github.com/SupplementScout/supplementscout/actions/runs/42402555453)
passed its read-only operation and reported `BLOCKED_CONTROL`: one global
parent,0 active runs/conflicting sessions. It used the existing approved-state
and active-parent-inventory RPCs, with no source fetch or write. Its result
identifies **Jon's retailer10**, not a Whey-owned parent.

Official read-only discovery
[42402605454](https://github.com/SupplementScout/supplementscout/actions/runs/42402605454)
returned exactly one Jon's parent:

- parent: **e6cdaae2-108e-47a2-9f0f-88ce51a85ed5**;
- parent fingerprint: **313c1fdda3f61264388ac7cddaea86be8c634156089ee48eaf9d798dddc267af**;
- created2026-11-06T12:32:50.300928Z, status **PLANNED**;
- 10 children all **PLANNED**,0 APPROVED/APPLYING/APPLIED,0 apply runs;
- production ledger260 /17a00891... matches the existing canonical repository
  binding; no pending/ledger correction was needed.

Official preflight
[42402896836](https://github.com/SupplementScout/supplementscout/actions/runs/42402896836)
correctly **FAILED** at `expected exactly one active batch approval`. It does
not create an approved recovery package. To retain the detailed read results
which this failed CLI does not export, the unchanged official preflight was
run locally with a SELECT-results-only logging preload and its already
configured recovery credential. No SQL/results/validation were changed.
Production identity, **READ ONLY** and **ROLLBACK** were confirmed. Two local
setup attempts before the proper CLI invocation made no database connection;
their diagnostic failure is not production evidence.

Current detailed readback confirms491 rows, null parent approval/expiry/consumed
fields, no batch approvals and zero apply runs, row approvals, recovery
manifests, recovery approvals or recovery audit. Thus the durable current
state after the earlier approval timeout is established; its original latency
cause remains unproved. The10 current children, in batch order, are:

| Index | Child ID | Rows | Status |
|---:|---|---:|---|
|0|76598329-5321-434c-a85c-1638389313af|50|PLANNED|
|1|194658c5-3ebe-4f58-a5c2-7617b88eccb5|50|PLANNED|
|2|16bc89a9-c099-478a-bf63-7ea5882c29f8|49|PLANNED|
|3|aeccde1e-dbeb-4e93-a5ab-4bb154c803f2|49|PLANNED|
|4|034101c9-bf20-4a92-b4c6-cddc1ef41cab|49|PLANNED|
|5|182b9631-790f-48b7-a7f6-a3f7e58c7a57|49|PLANNED|
|6|a13732f3-87ef-4f92-ae38-49d813fc7a3e|49|PLANNED|
|7|1050c797-fd7c-4ed0-b258-c0fa28ee16eb|49|PLANNED|
|8|65db6137-1650-4215-8f2b-ac1ddbb72e88|49|PLANNED|
|9|61e9610f-1b9c-47df-b281-f166a1c6fc8f|48|PLANNED|

Every child approval ID/expiry/consumed field is null; every row/batch approval,
successful/other apply-run and recovery-manifest count is0. Full child
fingerprints are retained in `tmp/incident-evidence/recovery/jons-control-read-capture.json`
and the PR closeout. They were read, not regenerated.

Whey's separate official discovery
[42402899322](https://github.com/SupplementScout/supplementscout/actions/runs/42402899322)
is **CLEAR**, retailer3 with0 own blocking parents. Its current blocker is the
same global Jon's tree. **No Whey close is justified.** Neither retailer had a
fresh business refresh, postflight or idempotency run in this session because
the unresolved parent correctly blocks execution.

The existing recovery admits only an expired APPROVED boundary or an applied
prefix plus expired APPROVED boundary. SQL has the same requirement. Resume,
recalculation and old hardcoded supersede migrations are not valid substitutes
for terminating this never-approved PLANNED tree. **Close calls0; control
writes0; business/history writes0.** No artificial approval was created.

Smallest proposed further scope, **not implemented**: extend this existing
recovery contract/RPC with a separately authorized never-approved PLANNED
case, exact parent/child fingerprints,10-child491-row scope, all approvals and
execution/recovery evidence absent, no active writer, existing locks and atomic
terminal transition, with zero business/history-write postflight. Preparing
that change requires separate code and forward-only migration authority;
applying it and closing the exact current tree require later fresh readback
and explicit execution approval. No new recovery framework is proposed.

### 42501 and the correct existing read interfaces

Metadata-only validator read at18:52:39UTC confirms session
`supplementscout_production_validator_login`, role
`retailer_catalogue_production_validator`, READ ONLY. That role lacks EXECUTE
on `public.retailer_catalogue_actual_database_target()` (the first operation
of the previous failed probe) and lacks `supabase_migrations` schema usage.
Both approved-state/inventory RPCs are executable and the approved diagnostic
worked. The original probe saved only42501, not its server object message;
current ACL proves its first call is unauthorized, not a blanket application
SELECT outage. That denied operation was not repeated. No GRANT, credential,
RLS/TLS change, arbitrary owner/service-role fallback or RA-004 activation.
The owner credential used for richer recovery reads was confined to the
already-configured, previously authorized official recovery preflight.

### Fit House, schedule and unchanged retailers

At18:47:16UTC the existing reader obtained a complete HTTP200 Shopify snapshot:
231 products /326 variants,1 request, source-health PASS, fingerprint
83d16c2713c34230f458686d9f4525806d93f41e83351c947e17f005add77fca.
Existing validator `readState` confirmed the286 approved mappings. The same
four mapped variants remain absent:49744981426416,49764030906608,
49791610257648,49791610290416 (offers698,1856,1858,1859). Their mapping updates
remain July dates, not a newly changed binding. The three exact product JSON
URLs returned404 at18:51:51UTC, without retry. This supports current source
absence, not network/collapse failure; it is not authority to infer permanent
deletion, OOS or replacement identity. No allowlist or stock write.

Latest natural Review Queue run
[42399023517](https://github.com/SupplementScout/supplementscout/actions/runs/42399023517)
was created17:59:53UTC on7d9defd and passed: processed0, database writes0,
active execution count0. At19:00:29UTC it was still newest, aged60.60min:
**DELAYED** under the unchanged30/60/120-minute policy, not the earlier BROKEN
snapshot and not proof of stable half-hour delivery. No scheduler or watcher
was added; no synthetic worker run. Earlier nine10 Reps decisions were not
replayed. Existing same-day execution/postflight evidence for Discount, KIOR,
Dolphin, Simply, eBay,10 Reps, Gladiator and GYM HIGH is retained; none was
manually rerun for this report. Predators remains unactivated.

### Prior restoration handoff (superseded by preparation approval below)

The prior handoff requested two independent, reviewable preparation decisions: (A) the narrow6 Pack selected-default/error-class compatibility fix
with tests; (B) an extension of the existing Jon's/Whey recovery for the exact
never-approved parent above, including a forward-only migration proposal and
isolated tests. Preparing either is outside the current no-new-logic boundary.
Neither decision is a close/apply approval, and no `READY_TO_CLOSE` seal was
manufactured. Fresh exact production execution approval remains a later gate.

This restoration phase merged#499 and dispatched five workflows: one6 Pack
dry-run, one Whey read-only diagnostic, Jon's/Whey discovery and one Jon's
read-only preflight. All business/control/price-history writes and all close
calls by this session are0. Other natural processes can still write; their
changes are not attributed to this session. No application/config/workflow/SQL
file changed after#499. Existing ledger is updated locally for review and PR
description carries the remote closeout; no new implementation PR or result-only
commit was created. Pre/post Project Guardian PASS. No global ALL_PASS or
restored-retailer claim; local raw evidence remains ignored.

## 7 November 2026 existing-path incident â€” diagnosis and bounded parser fix

### Selected-default follow-up â€” prepared for review, not deployed

PR #499 merged as `b253a5c5b54b3bef84777d4862cbb9f2c5ed136f`.
The authorized complete dry-run `42402480456` safely stopped on product4705
after 25 source pages: no complete 279-product/506-mapping source snapshot or
sealed apply artifact was produced. Its 506 blocked rows reflect incomplete
classification, not proof of 506 bad offers. No business/control writes were
performed by that dry-run.

Retained public HTML (2026-11-07T18:49:57.608Z, SHA-256
`24c923fc8b35d6721b535125a4644d10c18a6b73805af8c0d8f019050b2e5a1f`)
reproduces an explicit selected variant4708 omitted from dropdown options.
The adapter now requires a unique complete selected map and matching exact
ProductGroup/variant URL, parent, SKU, GBP price and availability before accepting
that row. Other unknown options still fail closed. Adapter exceptions use the
existing typed source error so schema, identity and duplicate codes survive the
bounded reader. Shared readers, executors and approval contracts are unchanged.

The owner separately approved code, regression tests and a review PR, excluding
merge and production runs. RED reproduced the parser failure and error-code
loss; GREEN is 24/24 focused tests. Local `verify:quick`, `verify:full` (including
lint, TypeScript and production build) and independent offline verification
pass. The reduced fixture preserves all six variants from the retained capture.
An additional RED/GREEN malformed-sibling regression keeps a missing attribute
map from escaping as an untyped canonicalization exception during selection.
The invalid row still fails closed with the existing source-schema error.
No test path was added/removed/renamed: the reviewed quality-gate inventory seal
remains 355 files, `7c2d270f8b1bc713d3921bf108f34611a4d4c941bd53e461d18824fe2c6037c4`.
The final review extends the existing whole-run failure regression over all four
source-error codes; each must stop before classification with zero plans and
no apply artifact. JSON-LD corroborates consistency of this page only.
Production remains `LIVE_DRY_RUN_BLOCKED / SCHEDULED_APPLY_NOT_YET_VERIFIED`;
this follow-up is `CODE_FIX_VERIFIED_LOCAL / REVIEW_PENDING`.

**DIAGNOSIS_CONFIRMED / CODE_FIX_VERIFIED locally /
PRODUCTION_RECOVERY_PENDING_APPROVAL.** Owner instruction: repair the existing
automation without a second queue, scheduler, worker, importer, adapter registry
or approval path. Starting main and branch baseline:
`7d9defdac4c8bb80b55beba429f6205bf212b053`; isolated branch
`fix/retailer-automation-incident-20261107`. No related open repair PR existed at
preflight. Homepage and issue #497 are outside this scope. Earlier dated entries
below are historical checkpoints, not claims that their acceptance gates are
still outstanding.

### Existing flow retained

- Schedule/manual inputs remain in the current `.github/workflows/*offer-refresh.yml`.
  Discount, Dolphin, KIOR, Fit House, Simply and Gladiator use the existing
  shared `fit-house-offer-refresh.js` engine and configured source profiles;
  10 Reps uses its CSV profile. `executeRefresh()`, `validate()`, `register()`
  and `approveAndExecute()` retain the shared classifier/plans, canonical
  `environment-migrations.js#migrationBinding`, sealed artifacts and split-role
  offer-sync RPCs. Whey and Jon's retain their supported wrappers and the same
  guarded RPC/control mechanisms; no cutover is implied.
- 6 Pack keeps `six-pack-offer-refresh.js#run` -> bounded Woo page reader ->
  exact approved manifest -> `classifyExistingOffers()` / existing atomic plans
  -> `six-pack-offer-refresh-executor.js#validatePlansReadOnly` /
  `executeApprovedPlansWithCheckpoint` / `executeEntry`. eBay and GYM HIGH keep
  their existing artifact-bound import executors. No new execution path exists.
- Review publication uses `automation-review-source-binding.js`, reconciliation
  and `automation-review-publisher.js#validateRow` / `publishReviewManifestViaRpc`.
  Reasons come from `config/automation-review-reason-codes.json`. The one
  `automation-review-execution-adapters.json` registry is consumed by both
  `app/lib/automationReviewAdapters.ts` and the script adapter registry.
  Owner-approved requests use `automation-review-queue-worker.js#run`, existing
  coordinator/workers and the durable execution-request/event ledger.
- Existing freshness, source-collapse, anomaly, fingerprint, owner approval,
  idempotency and postflight contracts are unchanged. The seven workflows using
  `retailer-offer-production-write` still serialize writes with `queue: max`.
  Existing dedicated concurrency groups are retained. Database evidence remains
  `retailer-offer-refresh-postflight.js#capture` / `verifyPostflight`; reporting
  remains the current watchdog and workflow summaries.

### Bounded current evidence

Read-only Actions inventory covers 4â€“7 November, 309 runs at capture. All latest
retailer refreshes below are genuine `schedule` events on
`9eeddc65c5c5c1385f441b8877287a305505e749`, before the homepage merge. Thus these
failures do not originate in the homepage release. A successful workflow is
counted only for the relevant job and retained execution/postflight evidence.

| Path | Latest relevant run | Actual stage/outcome and remaining boundary |
|---|---:|---|
| 6 Pack | `42361990356` | First failure: source parsing product6303, `SOURCE_SCHEMA_MISMATCH`, expected one Product JSON-LD block, found5. Apply never reached. Last complete run `42205190703`:464 executed/42 review, postflight PASS. Adapter fix below; production proof pending. |
| Whey Okay | `42357164216` | Preflight blocked by active approval/workflow/conflicting session; no apply. Last good `42195176800`:579/589 executed,10 review,12 children/postflight PASS. `EXPECTED_SAFETY_BLOCK`; exact current control inventory unavailable. |
| Jon's | `42367839015` | Read-only validator PASS, then registration `P0001 / RSBI_REPLAY_BLOCKED`: equivalent control plan active. Approver/executor not run. Last complete `41830579130`:491 rows/10 children. Prior `42218194836` timed out at first-child **APPROVER**, not a proven executor failure:0 completed children,1 recorded control write. Its transactional outcome is not established by timeout; no replay or unlock. |
| Fit House | `42358908309` | Source preflight rejects an unallowlisted absent mapped variant; apply skipped. Last complete correlated job `41810359630`. `EXPECTED_SAFETY_BLOCK`; no source-absence policy widening. |
| 10 Reps | `42358908309` | Relevant job applied812,138 review, postflight PASS despite the other retailer failing in the same workflow. Review backlog alarm is separate. |
| Discount | `42377535941` |109 executed, postflight PASS; today's watchdog had an earlier evidence-fetch error, not proof of a failed refresh. |
| KIOR | `42380959600` |11 executed, postflight PASS. |
| Dolphin | `42369718466` |1 executed, postflight PASS;2 legacy stale offers remain outside automatic scope. |
| Simply | `42369160583` |118 executed/2 review, postflight PASS; backlog growth is separate from execution health. |
| eBay | `42370239655` |161 executed/76 review, postflight PASS; do not replay historical failures. |
| GYM HIGH | `42366250125` | Dedicated catalogue job succeeded with retained execution/variant-postflight artifacts; no route, identity or adapter activation in this task. |
| Gladiator | `42383749419` | Later natural job:603 executed/31 children, postflight/idempotency PASS. Older watchdog history could not resolve a complete relevant profile attempt. Historical preparation-only header must not be used to infer today's activation authority; no activation/configuration write performed here. |
| Predators | no active scheduled refresh | Existing manual/source-gated path,47 stale offers in watchdog. No claim of a broken enabled scheduler; no activation authorized. |

Read-only watchdog `42374361371`, artifact `13575610731`, generated
`2026-11-07T12:55:38Z`:13 retailers,8 failures, global
`MONITORING_INFRASTRUCTURE_ERROR` (Discount evidence fetch failed), plus genuine
failed attempts, backlog growth and Gladiator profile-history truncation.
This is not one common write-engine outage. Its bounded database snapshot has
48h-stale counts: GYM1, Whey291, Discount47, Dolphin2, Simply2, KIOR0, Fit286,
Jon's506, 6 Pack42, eBay73, Predators47, 10 Reps136, Gladiator0. These are
timestamped observations, not fresh current counts or automatic scope sizes.
Later independent schedules advanced some rows; none are attributed to this
repair. A further bounded read using the existing production validator account,
verified TLS and `withPostgresRoleSession(readOnly:true)` stopped on PostgreSQL
`42501`. No owner-role fallback, new credential or privilege change was used.
Complete present parent/child/approval and ledger readback therefore remains an
explicit permission/evidence gap.

### Previous repairs reused

- PR #492 is merged (`2279144e...`). Current canonical repository binding is
  PRODUCTION260 / `17a00891dff4e0a4f53050a018594fd505aa0aabc02b5281580b42895d7fd61e`,
  pending0. Its deterministic closeout lifecycle already exists. Latest KIOR,
  Discount and Gladiator validator/apply/postflight evidence passes. Do not
  recreate lifecycle code or copy a live fingerprint into configuration.
- PRs #491 and #493, plus the existing stagger correction, are present. Actual
  cron is `8,38 * * * *`; liveness is healthy through60min, warning through120,
  broken above120. Watchdog observed genuine scheduled worker `42374411325`
  at12:52:48UTC as healthy; worker processed0 because no eligible queued request
  was selected. This proves an ordinary event, not a30min delivery SLA.
- PR #495 (`8d03526d...`) preserves native pending workflow runs; #496
  (`9eeddc65...`) supplies the already-existing cancelled-dispatch closeout.
  Owner audit artifact of `42374411325` at12:53:54UTC proves original reviews
  3747â€“3753 EXECUTED,3745/3746 EXPIRED with FAILED requests, and active execution
  count0. New decisions3963/3964 for those latter two offers already executed
  in others' runs `42363813299` / `42363823538`, each one stock update plus19
  freshness confirmations, postflight/idempotency PASS. No recovery of those
  historical nine is outstanding on this evidence; none was dispatched here.
- Jon's current registration blocker and prior first-child approval timeout
  are separate from cancellation, scheduler delivery and the already-corrected
  November migration mismatch. `jons-offer-refresh.js` is unchanged between the
  last good and current run; the workflow only gained `queue:max`. Current
  evidence does not prove a code defect warranting a timeout increase.
- Canonical reason registry and existing publisher/adapter/SQL contracts are
  retained. No new reason list or permissive exception was introduced.

### Proven 6 Pack cause and minimal correction

Last good run `42205190703` used `b3f9af89a7da408444da0c25a7b2c5f2fd1d235b`;
first observed failing daily run `42361990356` used `9eeddc65...`. Their
`woocommerce-product-page-reader.js`, `six-pack-offer-refresh.js` and 6 Pack
workflow have **no diff**. At16:03:19UTC one bounded existing-reader GET of
`https://6pack-supplements.co.uk/?p=6303` returned200,329744bytes and reproduced
the exact five-Product failure. The site now supplies a buy-box-bound
`application/json#product-variations` block and a heading without the old
`product_title` class; no legacy `data-product_variations` exists. Five
variant-specific JSON-LD Product nodes are not one simple product offer.
No precise retailer deployment time or earlier failure between daily runs is
known. The retained source proves format incompatibility, not a repo merge
regression.

`six-pack-offer-refresh.js#parseSixPackProductPage` reads this format only in
the existing refresh adapter. It requires exact body and buy-box product IDs,
one matching heading, unique variant IDs/options, declared attribute values,
finite positive GBP-source prices, explicit stock booleans and cart quantity
limits. It preserves actual variant IDs and the original HTML hash; missing or
ambiguous values fail closed. Legacy source still uses
`parseWooCommerceProductPage`. The shared reader gains only a parser callback
after existing HTTP/content-type/host/path/size guards; its default parser and
all other retailers remain unchanged. No executor or approval behavior changes.

The reduced public-source fixture
`scripts/test-fixtures/six-pack-theme-product-6303.html` reproduces the same
`SOURCE_SCHEMA_MISMATCH` before the fix and passes after. The untouched retained
capture also passes offline after: variants6305â€“6309 allÂ£24.99, Pineapple OOS,
the other four in stock. No second external source request was made. Source
SHA256: `c6b6d1d106a7dd7c0bd8e56ee99b0f14d8fb1cd97f58ea67852e75d0f1f994f3`.
Negative cases keep malformed/duplicate/unknown/mismatched data blocked; existing
executor tests retain owner/fingerprint/stale-package/idempotency/timeout
guards. GYM HIGH, Predators mapped capture, 6 Pack legacy and catalogue adapter
tests provide representative unaffected-source coverage.

Focused107 PASS/0SKIP/0FAIL; independent credential-free verification53 PASS.
Quick1020 PASS/3 existing SKIP, full3542 PASS/3 existing SKIP/0FAIL including
lint, TypeScript, baseline and isolated production build. Final SHA CI remains
required before code closeout. Test inventory reviewed:355 file paths and
existing quick/integration/artifact classifications unchanged; tests were added
within existing files, so the path-based manifest seal remains unchanged.
Pre-update Guardian PASS; post-update Guardian and final checks recorded in PR.
Large logs and retained source stay ignored under `tmp/incident-evidence/`;
only the reduced public fixture and this existing ledger are committed.

### Exact subsequent production boundary â€” not executed

After review and separate owner merge/recovery authorization: merge the exact
verified fix, then authorize one existing `six-pack-offer-refresh.yml`
`workflow_dispatch` with `operation=dry-run` on merged `main`. Its existing
conditions skip baseline/source binding, offer apply, postflight, idempotency
and downstream queue publication: it makes zero business/control writes.
The source binder at workflow line116 and queue job at line188 admit only
`schedule` or `operation=apply`. No workflow dispatch is authorized in this
session, even for this read-only mode; prepare it for the owner's next step.
It fetches the full approved source scope, so one local product replay does not
replace it. Stop for any source/identity/price/stock/fingerprint/guard failure.
Inspect the sealed classification and exact selected variant/offer identities
before any further bounded apply authorization; no old artifact or historical
run is replayable. Existing executor, global/dedicated locks, immutable
checkpoints, postflight and fresh no-op capture remain the recovery path. At an
unknown transaction outcome, inspect existing ledger and actual rows before
deciding; never auto-retry. Source rollback is a reviewed code revert; never
reset business/control tables or seals. A real natural scheduled run and its
postflight later establish scheduled operation, without adding a monitor.

Jon's/Whey require a separately resolved current control-state read permission
gap, then exact parent/child/approval/apply inventory through existing
`retailer-control-plan-recovery.js` discover/preflight. Only a subsequent exact
owner approval may authorize its bounded close; no generic lock release or
batch replay. Fit House requires fresh source/mapping evidence and existing
review policy, not an allowlist bypass. Monitoring fetch/history issues and
review backlog remain distinct; no threshold widening is proposed. This session
performed **zero production business/control writes, zero production workflow dispatches,
zero approvals, zero migration/configuration changes and no merge**. CI-only
dispatches, if performed, are isolated and recorded separately in the PR.

**6 November shared production-write pending-run preservation incident â€”
`CODE_COMPLETE`:** eleven owner-approved 10 Reps Review Queue decisions each
created the intended exact `workflow_dispatch` run. Two completed, while nine
were cancelled before worker execution because GitHub's default concurrency
behavior retains only one pending run per group and replaces the older pending
run when another arrives. The running workflow remained protected by
`cancel-in-progress: false`; the loss occurred only among waiting runs. The
nine execution-request ledger rows remain `QUEUED`, so no owner approval or
commercial write was lost or falsely marked complete.

The bounded correction keeps the existing global
`retailer-offer-production-write` group and adds GitHub's native `queue: max`
policy to all seven workflows that share it: the Review Queue worker,
publication retry, eBay, Fit House, Jon's, Simply Supplements and Whey Okay.
At most one production-writing workflow still runs at a time, while up to 100
waiting runs are preserved instead of replacing one another. One regression
test enumerates the exact seven-workflow set and requires the same group,
`cancel-in-progress: false` and `queue: max` contract everywhere; focused
workflow and Review Queue tests pass `104/104`.

This changes no worker, scheduler, queue, execution-request ledger, adapter,
retailer logic, approval, revalidation, postflight, idempotency, database or
migration. It creates no execution request or workflow dispatch and does not
replay the nine queued decisions. Their recovery remains separately owner
gated after merge and fresh revalidation. Scheduled Jon's run `42218194836`
started normally and failed independently in its apply step with a PostgreSQL
client timeout; it was not cancelled or replaced by this concurrency incident,
and no retry is part of this change. Pre/post Project Guardian, focused tests
and the local quick and full Quality Gates pass. PR CI, merge and fresh
production evidence remain acceptance gates.

**6 November RA-LEDGER-03 deterministic migration repository closeout â€”
`CODE_COMPLETE`:** the existing selected-migration lifecycle now derives one
exact post-apply binding from the same shared migration inventory, exclusions,
applied exclusions, ordered pending list and canonical fingerprint algorithm as
the existing pre-apply binding. Pending entries must be uniquely and
deterministically ordered, present, filename-valid and byte-for-byte SHA-bound.
The historical production state deterministically reproduces ledger `259` /
`d21a4044...` plus the exact pending refresh migration as ledger `260` /
`17a00891...`; current STAGING independently derives `120` /
`31dc3e6e...` plus two pending migrations as `122` /
`df0638a3...`. Current PRODUCTION remains closed at `260` / `17a00891...`
with zero pending migrations.

The existing apply path freezes this derivation after preflight and before any
mutation. Rehearsal still rolls back and produces no closeout. A successful
apply still executes every migration body and its `schema_migrations` row in
one existing transaction, then requires exact post-commit count, ordered
identities and fingerprint equality. Only after that equality and the existing
schema/catalogue postflight pass does it write ephemeral
`selected-migration-repository-closeout-v1` evidence under
`tmp/selected-migrations/`. The evidence reports `CLOSEOUT_REQUIRED` and names
only the existing repository transitions: consume the environment pending
list, advance `CONTRACTS.<ENV>.ledgerCount`, and advance
`CONTRACTS.<ENV>.ledgerFingerprint`. It contains no SQL body or credential and
does not edit tracked files, call Git, create a branch/PR, or become runtime
configuration. The existing read-only verifier uses the same derivation and
admits exactly `POST_APPLY_VERIFIED / CLOSEOUT_REQUIRED` or
`CURRENT / ALREADY_CLOSED`.

The lifecycle is therefore:

`PRE-APPLY frozen baseline + pending -> atomic apply -> exact post-commit
readback -> CLOSEOUT_REQUIRED evidence -> repository-only closeout PR -> merge
-> CURRENT / ALREADY_CLOSED`.

Ordinary retailer packages and `validateSelection()` retain one repository
binding and remain fail-closed during the short closeout window; no second
runtime state is accepted. No ledger, registry, selector, table, source of
truth, retailer exception, worker path, Review Queue behavior, workflow or
production/staging data changed. Focused lifecycle, selector, canonical
fingerprint and shared-binding tests pass `122/122`; pre-documentation Project
Guardian passes. This code/test/docs task applied no migration and made zero
database or workflow writes. Final local gates, PR CI and merge evidence are
the remaining acceptance gates.

**6 November owner-authorized Review Queue fallback cadence reduction and
stagger correction â€” `CODE_COMPLETE`:** after the existing server-side
immediate dispatcher was enabled, the owner explicitly selected a 30-minute
fallback because a five-minute recovery window is not operationally required.
The first implementation changed the one existing
`automation-review-queue-worker.yml` schedule from `*/5` to `*/30`. Neither
the `10:30` nor `11:00` UTC target produced a run by `11:22` UTC after merge.
Read-only history also showed that the earlier five-minute schedule was
delivered only intermittently and that ordinary daily workflows can be created
hours after their cron target; for example, 6 Pack run `42205190703` was
created at `10:46` UTC for its `03:17` UTC schedule. GitHub documents scheduled
events as delayable and droppable under load and recommends a different time
of the hour.

The owner therefore authorized the smallest bounded correction: keep exactly
the same 30-minute cadence but stagger it to `8,38 * * * *`. This avoids the
high-contention `:00` and `:30` targets and does not claim a GitHub delivery
SLA. Exact `workflow_dispatch` by `execution_request_id`, the shared worker,
execution-request ledger, adapter registry, revalidation, postflight,
idempotency and concurrency group are unchanged. No second scheduler, worker
or queue is introduced.

The existing read-only watchdog policy now declares the real 30-minute
cadence. A newest scheduled run aged at most 60 minutes is `HEALTHY`, more than
60 through 120 minutes is warning-only `DELAYED`, and more than 120 minutes is
`BROKEN`. Manual dispatches still cannot establish scheduler health. This
prevents the new normal cadence from producing false delay warnings while still
detecting four missed fallback windows. Focused workflow/hash and exact
30/60/61/120/121-minute liveness tests pass `16/16`; pre-change Project
Guardian passes. This repository-only change creates no execution request,
workflow dispatch, Review Queue or database write. Local quick/full Quality
Gates and the production build pass. PR CI, merge and the first ordinary
staggered 30-minute scheduled run remain acceptance evidence; no synthetic
worker dispatch is authorized.

**5 November RA-SCHED-01 Review Queue worker scheduler liveness â€”
`READY_FOR_NATURAL_VERIFICATION`:** the existing shared Automation Reliability
Watchdog now has one declarative global platform check for
`automation-review-queue-worker.yml`. It queries only the newest GitHub Actions
run whose event is `schedule`; manual `workflow_dispatch` runs never establish
scheduler health. The five-minute cadence is `HEALTHY` through 20 minutes,
`DELAYED` after 20 through 60 minutes and `BROKEN` after 60 minutes or when no
scheduled run/workflow can be resolved. `DELAYED` is warning-only. `BROKEN`
adds global `REVIEW_QUEUE_WORKER_SCHEDULE_BROKEN` and derives the existing
`FAILED_SYSTEM` monitor status without changing any retailer result. GitHub API
or monitoring-infrastructure errors remain separately fail-closed as
`MONITORING_INFRASTRUCTURE_ERROR` and are not relabelled as scheduler failures.
The report and workflow summary expose status, last scheduled run and age.
Focused watchdog tests pass `64/64`, including exact 5/20/21/60/61-minute
boundaries, manual-run exclusion, unavailable workflow, API failure, retailer
isolation and zero-write evidence. Pre/post Project Guardian, TypeScript,
ESLint, the quick and full Quality Gates and the isolated production build all
pass. This bounded incident change adds no
scheduler, worker, queue, service, request path, production credential or
database write and does not alter the active Gladiator adoption scope. Final
acceptance is the first ordinary watchdog schedule after merge; a manual
watchdog dispatch is explicitly excluded.

**5 November shared production migration-ledger regression â€” repository
correction ready for verification:** production readback proves ledger `260`
with fingerprint
`17a00891dff4e0a4f53050a018594fd505aa0aabc02b5281580b42895d7fd61e`,
including both November Review Queue migrations. Main still treated
`20261105100000_refresh_pending_review_execution_binding.sql` as production
pending and therefore sealed a 259-entry binding into the unrelated KIOR,
Discount Supplements and Gladiator packages. Their retained diagnostics all
failed closed at the shared validator with `RSBI_SOURCE_HASH_MISMATCH` and zero
writes. The bounded correction removes only that stale PRODUCTION pending
state, updates the frozen production count/fingerprint and preserves both
migrations as pending in STAGING. It adds no SQL, retailer exception or
validation bypass. Focused selector, fingerprint and three-retailer tests pass;
live readback now has zero identifier drift. Local retailer dry-runs stopped at
source HTTP `429` before validation and made zero writes, so final-main hosted
dry-runs remain the acceptance canaries. The separate Review Queue scheduler
audit found no repository regression; missing scheduled run records and the
manual HTTP `500` remain an external GitHub scheduling/API incident. Evidence:
[`production-migration-ledger-retailer-automation-regression-2026-11-05.md`](../rollouts/production-migration-ledger-retailer-automation-regression-2026-11-05.md).

**4 November Review Queue hard-price contract incident â€” repository correction
prepared, production migration pending:** audit PR `#476` confirmed that the
eBay producer and protected worker supported `HARD_PRICE_ANOMALY`, while the
JavaScript publisher, SQL publication function and eBay adapter omitted it.
The bounded correction adds one canonical reason registry, aligns the publisher,
restricts the reason to eBay's existing `UPDATE_PRICE` adapter path and prepares
the hash-bound forward migration
`20261104120000_allow_automation_review_hard_price_anomaly.sql`. Worker hard-price
identity, state, threshold and protected price-history checks remain unchanged.
The exact failed-batch-shaped fixture and JS/SQL drift regressions pass with zero
writes. The migration is pending for both environments and has not been applied;
run `41836635201` and its historical 85 rows were not replayed. This incident
does not change the sole active Gladiator preparation task, reopen RA-004 or
authorize a retailer run. Evidence:
[`automation-review-hard-price-contract-fix-2026-11-04.md`](../rollouts/automation-review-hard-price-contract-fix-2026-11-04.md).

RA-004 is now `BLOCKED`. It may reopen only as artifact-first recorded replay:
the same immutable snapshot must be evaluated by the current and candidate
classifiers with zero network, control or business writes. Another staging
credential, migration activation, live control-state export, canary, shadow
run, cutover or retry is not authorized by this reset.

See
[`evidence/RA-STABILIZATION-RESET-2026-09-29.md`](evidence/RA-STABILIZATION-RESET-2026-09-29.md).

**26 October Gladiator shared-pipeline adoption preparation â€” local evidence
ready for Draft PR:** the fresh read-only production scope contains exactly
`603` existing mappings and `603` offers for retailer `15`; the deterministic
approved manifest SHA-256 is
`f07122185a4d601e9e4172378d2fcf6636e5ab1833c33c749f69bccd3fcd8078`.
The prepared profile reuses the current Shopify reader, classifier, mixed-batch
executor, atomic importer, Review Queue, postflight and watchdog. It adds no
catalogue identity and excludes all `249` unmapped source variants. The only
shared behavior correction is in the existing Review Queue publication profile:
a correctly quarantined `UPDATE_PRICE_AND_STOCK` row is now normalized by the
same generic commercial-row contract while independent safe siblings remain
executable. The exact 10 Reps mismatch is a regression fixture. The thin
registration migration is pending once from STAGING ledger `118` and PRODUCTION
ledger `253`; local PostgreSQL forward/rollback rehearsal preserves the source
function, exact security properties and zero business writes. The workflow
exposes Gladiator only as manual `dry-run` shadow; schedule/apply remains
disabled. Next gate after review is a separately authorized STAGING migration
and shadow proof. Branch: `automation/gladiator-shared-pipeline-adoption`.

**15 October post-closeout mixed-partition incident â€” verified complete:**
ordinary shared run `38532219108` captured a healthy 10 Reps source and produced
`917` executable rows plus `33` review rows across the unchanged `950`-offer
scope. The review scope contained `22` source-missing identities isolated before
classification and `11` `MASS_OOS` stock transitions isolated by the classifier.
The existing source binder failed closed before apply because it supported only
classifier coverage of the executable scope or the complete approved scope, not
this exact mixed boundary. Fit House completed normally in the same workflow.
The correction adds the missing common mixed-partition contract, reuses the
existing identity and stock review-card contracts, and removes the unused
`maximumReviewCount` profile fields. It adds no importer, publisher, executor,
retailer branch in shared core, database write or guardrail exception. The exact
retained production artifact now binds locally as `917 + 33`, with zero
catalogue writes. PR `#336` merged as `e30b8859731d81662ba15336d78bc2dbf1968cf7`;
its PR and main full quality gates passed. The next natural scheduled run
`38700695612` on merge commit `94c7f2e12971f292037a49f1b7fd6f0c167eeb01`
then passed the complete 10 Reps path: `917` guarded executions, the exact `22`
`SOURCE_VARIANT_MISSING` plus `11` `MASS_OOS` review partition, zero blocked
rows, green DB postflight, green zero-write idempotency and successful Review
Queue publication. The apply made three bounded stock updates and `917`
freshness updates, with zero price, shipping or URL changes. The queue created
`33` current cards, superseded `22` stale cards and made zero catalogue writes.
Following scheduled watchdog `38726464998` correlated that exact run, returned
10 Reps as `PASS_WITH_REVIEW` with a passing scope partition and no failures,
and made zero database writes. Its aggregate failure is solely the separately
classified Simply Supplements source-feed omission (`REVIEW_SCOPE_DRIFT`). No
manual dispatch, retry, baseline widening, direct database write or new runtime
was used. RA-STAB-02 is `VERIFIED_COMPLETE`.
Evidence:
[`evidence/RA-STAB-02-ORDINARY-CLOSEOUT-2026-10-15.json`](evidence/RA-STAB-02-ORDINARY-CLOSEOUT-2026-10-15.json).

**13 October ordinary observation closeout â€” verified complete:** the affected
Whey Okay and shared Fit House/10 Reps guarded paths completed three consecutive
ordinary scheduled intervals on 11, 12 and 13 October. Their six source runs
passed capture/dry-run, Review Queue source binding, guarded apply, database
postflight, fresh idempotency capture and queue publication. The three following
scheduled watchdogs inspected all 12 retailers, reported zero failed systems
and made zero database writes. The final result is `PASS_WITH_REVIEW`: current
review work and classified monitored backlog remain visible and do not need to
be cleared to satisfy stabilization. No manual run, retry, replay, baseline
widening, manually initiated production write or runtime change was counted. RA-STAB-01 is
`VERIFIED_COMPLETE` at `3/3`; RA-004 remains `BLOCKED` and is not reopened by
this closeout. Evidence: [three-interval closeout](evidence/RA-STAB-01-THREE-ORDINARY-INTERVAL-CLOSEOUT-2026-10-13.json).

**10 October shared execution/review partition incident â€” correction prepared:**
ordinary shared run `38039918378` captured a healthy Fit House source and
correctly produced `275` executable confirmations plus `11` isolated review
rows across the immutable `286`-offer scope. It failed closed before apply at
the Review Queue source-binding step because that shared publisher expected the
isolated rows inside the executable classifier's changed-row evidence even
though the previously corrected shared partition had intentionally removed
them. The correction establishes one complete isolated-review report contract
between those existing components and validates identity, baseline price,
unchanged price and the exact stock transition before publication. It contains
no retailer branch in shared core, new path, limit change or database write.
The exact incident and canonical review-row regressions pass in the `103`-test
focused suite; `verify:quick` and the pre-change Project Guardian also pass.
Merge, CI and one fresh guarded live proof remain required. That proof will not
rewrite the failed scheduled interval or advance the `0/3` ordinary counter.
Evidence:
[`evidence/RA-STAB-01-SHARED-REVIEW-SOURCE-PARTITION-CONTRACT-PREPARATION-2026-10-10.json`](evidence/RA-STAB-01-SHARED-REVIEW-SOURCE-PARTITION-CONTRACT-PREPARATION-2026-10-10.json).

**10 October shared partition live proof â€” complete; ordinary observation
pending:** PRs `#331` and `#332` merged the common contract correction. Fresh
attempt `38049959238` failed closed before apply and proved that the current
review partition contains ten owner-deferred stock rows plus one independently
isolated `MASS_OOS` row. The second correction validates that distinction and
requires `MASS_OOS` to remain an exact available-to-unavailable stock-only
transition. Run `38050504732` then completed Fit House capture, source binding,
`275` safe executions, DB postflight, fresh idempotency capture and publication
of all `11` review cards. No price, stock, URL or business price-history value
changed; `249` daily confirmation rows record freshness only. Queue publication
created `11`, superseded `7` stale approved cards and made zero catalogue
writes. Fresh KIOR run `38051144358` completed all `11` confirmations with
green postflight, zero commercial changes and zero-write idempotency. Watchdog
`38050909298` was read-only and correlated the current Fit House success, while
correctly preserving the failed scheduled attempt and review-backlog growth; it
preceded the KIOR proof. Manual success is live acceptance, not an ordinary
schedule interval. RA-STAB-01 remains `IN_PROGRESS` at `0/3`. Evidence:
[`evidence/RA-STAB-01-SHARED-REVIEW-PARTITION-LIVE-PROOF-2026-10-10.json`](evidence/RA-STAB-01-SHARED-REVIEW-PARTITION-LIVE-PROOF-2026-10-10.json).

**Allowed statuses:** `NOT_STARTED`, `IN_PROGRESS`, `BLOCKED`,
`READY_FOR_VERIFICATION`, `READY_FOR_REVERIFICATION`, `VERIFIED_COMPLETE`

Only one RA task may be active. Task numbering for retailer migrations is an
inventory key, not an approved execution sequence. No task may become
`VERIFIED_COMPLETE` without the listed local and live evidence.

## Common evidence fields

Every task records:

- commit SHA:
- PR:
- GitHub run ID(s):
- artifact ID(s), digest(s) and retained path(s):
- local verification:
- production readback:
- owner approval reference:
- rollback result:

## RA-STAB-02 â€” 10 Reps mixed Review Queue partition incident

**Status:** `VERIFIED_COMPLETE`

**Goal:** restore the existing common Review Queue source binding when one
ordinary run contains both pre-classifier source-missing rows and
classifier-isolated policy rows, without changing the approved execution scope
or adding a second mechanism.

**Scope:** common publication-profile validation, the existing shared source
binder, an exact incident regression, ordinary scheduled verification and the
following watchdog correlation.

**Out of scope:** manual retailer retry, manual apply, baseline widening,
identity decisions, new approval/publisher/executor paths, RA-004 replay,
migration activation and direct database writes.

**Completion evidence:** natural scheduled run `38700695612` completed source
binding, `917` guarded executions, read-only DB postflight, fresh zero-write
idempotency and Review Queue publication for the exact `917 + 22 + 11`
partition. Artifact `11956278531`, digest
`sha256:19e63d55a9ef7ad3d0f415e5f3b8da2d87c24a6eb6e5c39bbd2b90d0f7fc3305`,
records zero blocked rows, three stock updates, `917` freshness updates and no
price, shipping or URL changes. Queue artifact `11957005590`, digest
`sha256:03bb26438088e240eb66e48102a2507a93a5011507fe6c2d53aa3c01c08fb074`,
records `33` created cards, `22` superseded cards and zero catalogue writes.
Following scheduled watchdog `38726464998`, artifact `11968533175`, correlated
the exact run with a passing full-scope partition and no 10 Reps failures. Its
only failed retailer is Simply Supplements for the already classified exact
source-feed omission. The closeout used no manual run, retry, baseline widening,
direct database write or new mechanism. Full evidence:
[`evidence/RA-STAB-02-ORDINARY-CLOSEOUT-2026-10-15.json`](evidence/RA-STAB-02-ORDINARY-CLOSEOUT-2026-10-15.json).

**Next bounded step:** do not reopen RA-STAB-02 for expected review-backed
backlog warnings. RA-004 remains blocked and no retailer-consolidation task is
active. Return to the Operating Plan sequence: prepare the separately
owner-approved GYM HIGH participation in SEO-15 through the existing bounded
source-release mechanism and its own guarded evidence.

## RA-STAB-01 â€” Existing-path production stabilization

**13 December 2026 unchanged Review Queue evidence — local qualification.**
Natural Discount run [49171665730](https://github.com/SupplementScout/supplementscout/actions/runs/49171665730)
superseded and recreated 17 pending cards whose proposals were unchanged.
The shared publisher can refresh those same card IDs when only source provenance
changes and the replacement capture is newer. The archived replay produces 17
refreshes instead of 34 create/supersede operations. The existing atomic RPC checks
the locked prior state and keeps each refresh in the existing review audit trail.
Disposable PostgreSQL verified exact refresh, tamper rejection, protected owner
decisions, replay without writes and rollback. Approved decisions retain their
original bindings. The SQL proposal stays outside the migration inventory and
the runtime requires a matching applied ledger entry before enabling the change.

**Status:** `VERIFIED_COMPLETE`

**Owner decision:** explicit instruction on 29 September 2026 to stop further
RA-004 live retries, preserve completed evidence, stabilize the existing
production paths without retailer-specific patches, and resume consolidation
only through recorded replay.

**Goal:** establish one current, evidence-backed production state; recover
existing paths through their current guarded mechanisms; and prove ordinary
operation without adding a retailer branch, parallel pipeline or new writer.

**Scope:** the current watchdog inventory and existing workflows; read-only run
and artifact evidence; active-plan/session classification; source-health,
fingerprint and evidence-correlation incidents; already-approved recovery
mechanisms; shared regression fixes only when a repeated incident proves a
general contract defect.

**Out of scope:** another RA-004 activation, staging or production migration,
new credential or role, live shadow, Model B activation, cutover, retailer
migration, catalogue identity decision, commercial approval, baseline widening,
new importer/executor and direct database write.

**Execution order:**

1. Capture one fresh read-only watchdog and the latest ordinary workflow
   artifacts. Record the observation time because later successful runs may
   supersede an earlier watchdog.
2. Classify every non-green retailer as `SOURCE`, `CONTROL_LIFECYCLE`,
   `FINGERPRINT_OR_IDENTITY`, `EVIDENCE_CORRELATION`, `MONITORED_DEBT` or genuine
   `FAILED_SYSTEM`. Do not infer OOS, identity or price from a failure.
3. Resolve one dependency class at a time using an existing recovery mechanism.
   A production/control write, approval or migration requires a separate exact
   owner authorization and is not implied by this task.
4. If code is necessary, first add the incident as a common-harness regression.
   The fix must be retailer-neutral, preserve every guard and avoid a new entry
   point. A retailer-specific condition stops the task for design review.
5. Require three consecutive ordinary schedule intervals with no unexplained
   result, plus event coverage or recorded replay for every affected class.
6. Close with a fresh watchdog, correlated evidence, exact remaining monitored
   debt and zero-unrelated-change proof. Only then decide whether artifact-first
   RA-004 may reopen.

**First checkpoint â€” complete:** documentation reset and current-state read-only
capture. Watchdog run `36564343116`, generated
`2026-09-29T11:51:54.990Z`, inspected all 12 configured retailers, reported six
failures and made zero database writes. The classified inventory and retained
artifact digest are recorded in
[`evidence/RA-STAB-01-CURRENT-STATE-2026-09-29.md`](evidence/RA-STAB-01-CURRENT-STATE-2026-09-29.md).

**Current bounded step:** observe the recovered ordinary paths; no retailer
refresh, retriever retry, business write or RA-004 replay is authorized. The
shared ambiguous-registration diagnostic fix is verified. The 10 Reps
failure is reproduced: run `36400487268` registered a control plan and then
timed out during parent approval; the next run correctly blocked the duplicate.
The shared engine now retains exact registered parent/child identity before the
next boundary and reports an unknown parent-approval outcome explicitly. Its
focused 39-test suite, repository quick gate and full gate pass. The separately
authorized production readback at `2026-09-29T12:54:55.079Z` proved that one
expired 10 Reps parent is the sole global parent blocker: parent `APPROVED`, one
child `APPROVED`, 18 children `PLANNED`, one expired unconsumed batch approval,
zero apply runs and zero business writes. Whey Okay has no active parent of its
own; its legacy RPC is blocked by that global parent count. The existing expired
approval close RPC was not safe for this multi-child state because it closed only
the approved child and parent, leaving 18 planned children. A retailer-neutral
forward migration now extends that same RPC and approver role to atomically
expire the entire wholly unexecuted sequential tree. It is SHA-bound and
excluded from both normal selectors. Its isolated PostgreSQL regression passes
for 19 children, replay, sibling-state rejection and zero business writes. No
deployment, ledger mutation, approval, replay or expiry is authorized.

Fresh production readback at `2026-09-29T14:15:21.462Z` also resolved a stale
repository selector baseline: the already-applied Fit House parent-approval
migration is ledger row 222. Production reports canonical fingerprint
`c08b5f2e704072a0e4b2590688998e07a781f8699546279b6e81acd9c975c0fe`,
which exactly matches the fingerprint stored by the interrupted 10 Reps
approval. The repository selector is aligned to that readback with no ordinary
pending production migration; the sequential-close migration remains excluded.
A separate activation preparation is `NOT_AUTHORIZED`. A thin operational
coordinator now prepares, but does not grant, the two recovery phases. It
reuses the existing selected-migration helpers and existing
`close_expired_retailer_offer_sync_approval(jsonb)` RPC; it contains no
retailer-specific condition and no business-table writer. `schema-deploy` and
`control-close` each require their own exact, short-lived owner-authorization
artifact and confirmation. There is no combined mode, automatic retry or
automatic transition between phases. Read-only `schema-verify` and
`control-verify` remain independently repeatable. The current preparation
cannot execute either write phase, and no credential is read until the
phase-specific authorization has passed locally.

**Prepared command boundary â€” not execution authority:**

- `node scripts/ra-stab-01-production-recovery.js --phase=status` validates the
  tracked preparation and migration SHA locally and reports `NOT_AUTHORIZED`;
- a later separately approved schema phase may apply only the exact excluded
  migration against ledger row 222 and must commit ledger row 223 with zero
  business-count delta, followed by an independent read-only verification;
- only after that evidence and another separate owner decision may the control
  phase call the existing approver RPC for the exact 10 Reps parent, 19-child
  manifest and expired unconsumed approval;
- no command here authorizes a retriever retry, retailer refresh, offer apply,
  price-history write, identity change, RA-004 replay or next phase.

**Schema phase â€” complete:** after PR `#146`
merged as `1e635a6da8565bfeba300b3f5b0d96d30320fb59`, the owner separately
authorized only `SCHEMA_DEPLOYMENT`. The one-shot coordinator applied excluded
migration `20260929133000_extend_expired_sequential_plan_close.sql` at SHA-256
`b0a4cac2d9c30989f00570bf1c63036daf190fffbcc7b08b17c616761bc6a380`.
The transaction moved the production ledger from 222 / `c08b5f2e...c0fe` to
223 / `c891240d...c7b0`. Its committed postflight and a separate read-only
`schema-verify` both passed; products `1337`, variants `3632`, mappings `3758`,
offers `3758` and price history `24583` were unchanged. The deployed ledger
statement bytes match the reviewed migration and the existing close RPC is
present. No control plan, approval, product, variant, mapping, offer or price
history row was changed. The schema authorization is consumed and cannot grant
another phase. Evidence:
[`evidence/RA-STAB-01-PRODUCTION-SCHEMA-DEPLOYMENT.json`](evidence/RA-STAB-01-PRODUCTION-SCHEMA-DEPLOYMENT.json).

**Control recovery â€” complete; observation pending:** after independent schema
verification, the owner separately authorized exactly one `CONTROL_RECOVERY`
attempt for the bound 10 Reps parent, 19-child manifest and expired unconsumed
approval. The existing close RPC completed at `2026-09-29T15:38:23.742118Z`.
It expired the approval, parent and all 19 children: 21 control writes, zero
business writes, zero price-history writes, zero apply runs, zero row approvals
and zero recovery records. A separate read-only `control-verify` passed with all
19 children `EXPIRED`. Products `1337`, variants `3632`, mappings `3758`, offers
`3758` and price history `24583` remain unchanged. The authorization is consumed
and grants no retailer refresh, retriever retry or RA-004 replay. Evidence:
[`evidence/RA-STAB-01-PRODUCTION-CONTROL-RECOVERY.json`](evidence/RA-STAB-01-PRODUCTION-CONTROL-RECOVERY.json).

The sole global active-parent blocker is therefore closed. RA-STAB-01 remains
`IN_PROGRESS`: next capture a fresh read-only watchdog, then require three
ordinary schedule intervals and correlated evidence before closeout. Do not
manufacture those intervals by manually retrying a retailer.

**Immediate post-recovery watchdog â€” baseline recorded:** run `36592696720`
executed from `main` commit `07fea3e9bf38a67a1457ef65dfbaf2c8f9277455`
through the existing `production-readonly` workflow. It inspected all 12
retailers at `2026-09-29T15:46:28.977Z`, made zero database writes and reported
no global failure. Its overall result remains `FAIL`: six retailer results are
still based on stale, backlog-growth or unrelated execution evidence that
predates the control close. The run is the honest post-recovery observation
baseline, not proof of three ordinary intervals and not evidence that the close
regressed. No retailer was manually retried and no monitored baseline was
widened. Evidence:
[`evidence/RA-STAB-01-POST-RECOVERY-WATCHDOG-2026-09-29.json`](evidence/RA-STAB-01-POST-RECOVERY-WATCHDOG-2026-09-29.json).

The next bounded step is observation only: correlate the next ordinary daily
retailer schedules and the six-hour watchdog. Count an interval only when its
own capture, apply and postflight artifacts satisfy the existing contract. Do
not count this immediate watchdog as an ordinary retailer interval and do not
substitute a manual dispatch for missing ordinary evidence.

For the affected paths, the three cron targets are Whey Okay at `02:17` UTC and
shared refresh / 10 Reps at `02:47` UTC on 30 September, 1 October and 2 October
2026. These are schedule targets, not assumed start times: on 29 September
GitHub delivered the corresponding runs only at `08:35` and `09:03` UTC. For
each date, correlate the pair with the first ordinary six-hour watchdog that is
generated after both workflows have reached a terminal state. A watchdog that
precedes either delayed workflow does not count. If an ordinary run again
reports an active-plan or control-lifecycle block, stop and classify it as a
regression; otherwise retain its exact run, artifact, postflight and idempotency
evidence.

**Evidence-preservation audit â€” complete, replay bundle incomplete:** while the
ordinary schedules are pending, a read-only repository audit sealed the current
RA-000â€“004 evidence inventory. RA-000â€“003 decisions and local deterministic
fixtures are reconstructable. The terminal RA-004 closeout, selector closure,
two credential revocations, five allowed source-observation evidence writes and
zero business/control-canary mutations are tracked. Four private artifacts are
preserved only by SHA-256 without a retrievable locator, however, and there is
no current immutable 10 Reps raw snapshot, paired legacy/canonical output or
950-row parity bundle. They are explicitly `DIGEST_ONLY_NOT_RETRIEVABLE` or
`MISSING_REQUIRED_FOR_REPLAY`, not claimed as preserved replay inputs. This
audit neither reopens RA-004 nor authorizes a capture. Evidence:
[`evidence/RA-STAB-01-EVIDENCE-PRESERVATION-AUDIT.json`](evidence/RA-STAB-01-EVIDENCE-PRESERVATION-AUDIT.json).

**First ordinary observation - failed safe; shared ledger correction in
progress:** the 30 September scheduled Whey Okay run `36690863083` and shared
refresh run `36693313942` both stopped before apply, postflight and idempotency.
They made zero database writes, zero control writes and created or consumed zero
approvals. The previous active-plan/control-lifecycle blocker did not recur.
Because the required capture/apply/postflight contract was not satisfied, this
observation does not count: RA-STAB-01 remains at `0/3` consecutive ordinary
intervals.

The observation exposed one bounded shared defect caused by the completed
recovery: production correctly contains the verified 223-row ledger, while the
ordinary production selector still expected the pre-recovery 222-row ledger.
The 10 Reps validator therefore stopped with `RSBI_SOURCE_HASH_MISMATCH`. The
central correction binds the selector to the verified row 223 fingerprint and
records the recovery migration as applied but still excluded; ordinary pending
migrations remain empty. It adds no retailer condition, entry point or writer
and weakens no guard. The simultaneous `MASS_OOS` result remains authoritative
and must be evaluated independently after this validator mismatch is removed.

Whey Okay separately stopped on its existing mapped-fingerprint-row invariant,
and Fit House stopped on its six-offer fingerprint invariant. The first
watchdog after both workflows, run `36714749305`, made zero writes and still
selected older successful evidence rather than these failed diagnostics. Those
fingerprint and evidence-correlation classes are preserved as separate debt;
they are not folded into the ledger fix. Evidence:
[`evidence/RA-STAB-01-ORDINARY-INTERVAL-01-2026-09-30.json`](evidence/RA-STAB-01-ORDINARY-INTERVAL-01-2026-09-30.json).

The three-interval sequence restarts only after the shared correction is merged
and an ordinary scheduled run executes that commit. Do not use a manual dispatch
to manufacture an interval and do not weaken `MASS_OOS` or either fingerprint
invariant to make a run green.

**Fingerprint/identity audit - bounded causes separated:** the Whey Okay source
snapshot from run `36690863083` is healthy and was reproduced read-only with the
same semantic fingerprint. Exactly 10 of 589 approved identities are absent,
all from the old PER4M 2 kg family. The source now exposes a rebuilt 2.01 kg
family under 29 new variant IDs without GTIN evidence, so no automatic rebind is
allowed. Missing-row isolation was already correct; the adapter interaction was
not. When `MASS_OOS` requested a second capture, it fingerprinted all 589 records
and converted the 10 review-only absences into `INTERNAL_ERROR`. The bounded
correction fingerprints the 579 matched records and independently requires the
same exact 10-key missing scope in both captures. Any commercial or scope change
fails closed as `SOURCE_SCOPE_DRIFT`. It changes no threshold, mapping, shared
classifier or write path and has a regression for stable and changing scope.

Fit House is a different identity decision, not the same code defect. Its source
fingerprint has been stable at `8074eefe...e991` since 24 September. Protected
variant `46969725714672`, offer `759` (7Nutrition Vegan Berberine Stack at
`GBP 11.99`), has genuinely returned available with consistent identity; the
other six protected identities remain absent. The prior absence authorization
cannot decide a return to stock. On 1 October the owner authorized exactly offer
`759` to return from OOS to in stock, with price `GBP 11.99`, mapping `873`,
canonical product/variant `740/3021`, source product/variant
`9168824172784/46969725714672` and URL unchanged; the other six protected offers
must remain OOS and any other change must stop before registration. The bounded
edge-coordinator correction records that decision in one immutable SHA-bound
manifest and generalizes the existing protected-stock selector from a hardcoded
OOS direction to the exact authorized transition. It adds no workflow, shared
classifier branch, threshold, mapping, approval path or writer. Local focused,
quick and full gates pass. Production remains unchanged until the change is on
`main` and a fresh protected preflight agrees. Evidence:
[`evidence/RA-STAB-01-FIT-HOUSE-759-RETURN-2026-10-01.json`](evidence/RA-STAB-01-FIT-HOUSE-759-RETURN-2026-10-01.json).

The merged implementation passed CI and reached `main` as `e1178542`. The fresh
production dry-run `36829215331` then failed closed before registration with
`FIT_HOUSE_SIX_SCOPE_MISMATCH`: source health passed at 242 products / 338
variants and the stable fingerprint `8074eefe...e991`; offer `759` matched the
authorized return exactly, but the full 286-offer classification contained 14
additional stock changes outside that authority. Artifact `11146044349`, digest
`sha256:48a7a9c59b860e74e03af1aaf6da40243b16bcbbee2e53146ebd0bc7a87fa962`,
records zero control/business writes and zero approvals. Apply, postflight and
idempotency did not run. No retry or isolation patch is authorized: executing
only `759` while placing the other 14 rows into review is a new owner-scope
decision. This manual preflight does not count toward the `0/3` ordinary
interval requirement.

The owner then explicitly authorized the isolated form: execute only offer
`759`, include 19 commercially unchanged freshness confirmations, leave the
exact 14 observed stock differences without writes and expose them as review.
The decision is byte-bound in
`config/retailers/fit-house-owner-approved-return-isolation-2026-10-01.json`
with SHA-256 `b696f4b0...2153`. The existing edge selector now consumes the raw
`MASS_OOS` only when all 14 offer/mapping/source identities, prices and stock
directions match that manifest. It quarantines those rows as
`OWNER_DEFERRED_STOCK_REVIEW`, proves none entered the execution artifact, and
selects only `759` plus 19 unchanged confirmations. Any extra/missing row,
direction, price, URL, identity or protected-offer drift stops before
registration. Replay after `759` is in stock produces zero artifacts while
retaining the 14 review rows. The shared classifier, thresholds, workflow,
registration, validator, approver and executor are unchanged; focused, quick
and full local gates pass. Production remains unchanged pending merge, CI and a
fresh main-only preflight.

That main-only preflight ran as `36833083890` on commit `5c761327`. The
isolation contract itself passed exactly: the classifier reached
`DRY_RUN_READY_WITH_REVIEW`, selected only offer `759` plus 19 freshness-only
confirmations, and retained precisely the 14 authorized deferred offer IDs.
The read-only database validator then rejected the artifact before registration
with `RSBI_SOURCE_HASH_MISMATCH`; there were zero approvals and zero control or
business writes. Root cause was central contract drift left by the prior ledger
repair: the selector correctly expected production ledger `223` / `c891240d...`,
while runtime artifacts still excluded the already-applied sequential-close
recovery and emitted ledger `222` / `c08b5f2e...`. The correction moves
applied-excluded and pending migration state into one shared policy consumed by
both runtime and selector, with exact production and staging parity regressions.
It adds no Fit House condition, SQL migration, approval path or writer. No
further production retry is allowed until that central correction passes all
gates and reaches `main`.

The central correction passed local full/project gates and CI and reached
`main` as `8d40cd3` in PR `#161`. Fresh dry-run `36835231701` then passed the
read-only validator with the exact 20-row execution scope and 14-row review
scope, making zero writes. The separately authorized apply `36835371096`
completed with `PASS_WITH_REVIEW`: offer `759` alone changed stock from false to
true, 19 other offers changed only `last_checked_at`, and the exact 14 deferred
offers received no writes. Price, shipping, delivered total, offer URL, mapping
URL and mapping timestamp deltas were zero; products, variants, mappings and
offers stayed at `1337/3632/286/286`. Postflight passed with one stock change,
20 freshness confirmations, zero commercial price-history delta and 20 daily
confirmation rows. A fresh-source idempotency pass produced no artifact or
write for `759` and retained only the same 14 review rows. Evidence artifact
`11149245887` has digest `sha256:84baa9cb...f646d`. This owner-authorized manual
operation is closed but does not count toward the ordinary `0/3` interval
requirement. The next implementation is the central read-only watchdog
correlation correction already identified below.

The same audit confirmed that the watchdog currently reports only successful
stage evidence and may combine ordinary stages from older different runs. Direct
failed-run artifacts remain authoritative, but the watchdog cannot be the final
RA-STAB closeout proof until `latest_attempt` is separated from
`last_complete_success` and ordinary cross-run stitching is forbidden. That is
the next shared read-only implementation after the fingerprint class. Evidence:
[`evidence/RA-STAB-01-FINGERPRINT-IDENTITY-AUDIT-2026-10-01.json`](evidence/RA-STAB-01-FINGERPRINT-IDENTITY-AUDIT-2026-10-01.json).

**Watchdog correlation correction - live verified; ordinary debt exposed:**
the shared watchdog now builds one retailer attempt from one exact job and one
workflow run instead of selecting successful steps independently. It reports
`latest_attempt`, `last_complete_success`, `latest_ordinary_attempt` and
`last_complete_ordinary_success`; a newer failure therefore remains visible
while an older complete success remains historical evidence only. Configured
idempotency is part of the same-run success contract. Manual dry-runs remain
visible as read-only completions but cannot become ordinary intervals or replace
the last completed apply. The Fit House and 10 Reps jobs are isolated inside
their shared workflow by exact step and job identity. Generic cross-run
stitching is rejected; only the existing exact eBay `split-run-v1` attestation
remains available. Workflow history now reads up to 100 completed runs and
emits `WORKFLOW_HISTORY_TRUNCATED` rather than silently accepting an incomplete
window. Focused 36/36 tests, quick gate, full gate, Project Guardian and the
production build pass. No workflow, importer, approval path, writer, monitored
baseline or retailer condition was added. The next gate is merge and one fresh
read-only watchdog from `main`; it may expose real historical failures and must
not be made green by widening baselines or manually retrying retailers.
Evidence:
[`evidence/RA-STAB-01-WATCHDOG-CORRELATION-2026-10-01.json`](evidence/RA-STAB-01-WATCHDOG-CORRELATION-2026-10-01.json).

PR `#163` passed CI and merged as `e170977`. The first read-only production
watchdog on that commit, run `36838647202`, made zero database writes, reported
no global infrastructure failure and correctly failed rather than absorbing the
new latest-attempt/idempotency reasons into monitored backlog. Artifact
`11150815207`, digest `sha256:1408e00e...f0a80`, reports 10 failed retailers.
It also exposed one remaining freshness gap in its own GitHub evidence reader:
Fit House resolved `35725377626` instead of the known successful apply
`36835371096`, while 10 Reps resolved ordinary run `35702168708` instead of
known failed scheduled run `36693313942`. Direct readback confirms both newer
runs contain the exact configured profile steps. The result is therefore a
fail-closed diagnostic, not final RA-STAB evidence and not authority for a
retailer retry.

The shared follow-up forces GitHub API cache revalidation, records the newest
listed workflow and scheduled runs, a bounded list of unmatched jobs and the
total scanned run count. If the newest listed schedule does not resolve to the
newest retailer profile attempt, the watchdog now emits
`LATEST_ORDINARY_PROFILE_ATTEMPT_UNRESOLVED` instead of silently using an older
attempt. Focused regressions pass 38/38. This remains read-only and adds no
retailer branch, baseline exception, workflow or writer. Quick/full gates,
merge and a second read-only production watchdog are the next gates; the
ordinary counter remains `0/3`.

PR `#164` merged the freshness diagnostics as `34dff001`. The second read-only
watchdog, run `36840586622`, again made zero writes and had no global failure.
Artifact `11151312806`, digest `sha256:814612f1...a84e2`, proved the transport
issue precisely. The first fetch of the shared workflow resolved Fit House to
latest apply `36835371096` and ordinary run `36693313942`. The later independent
fetch for 10 Reps returned an older listing headed by `35702168708`. Both
profiles were therefore internally consistent with different API snapshots,
which is not acceptable evidence.

The central correction now fetches each workflow history page and its jobs once
per watchdog run, binds every request to the same `GITHUB_RUN_ID` snapshot key
to defeat intermediary stale caches, and reuses the exact immutable page promise
for every profile sharing that workflow. A local read-only replay over that one
snapshot resolves Fit House to latest `36835371096` / ordinary `36693313942`
and 10 Reps to latest and ordinary `36693313942`; both report the same listed
workflow heads and scan 50 identical runs. The shared cache regression and all
39 focused tests pass. No retailer logic, business threshold, baseline or write
path changes. Quick/full gates passed before merge; `0/3` remained unchanged.

PR `#165` merged the immutable shared-history correction as `597a5a26`. The
third read-only watchdog, run `36842276685`, artifact `11152160197`, digest
`sha256:1ffba83e...b4e85`, made zero database writes and reported no global
failure. It returned `FAIL` for 9 retailers and monitored 3, but the correlation
contract itself passed live. Fit House resolved latest/manual complete run
`36835371096` and latest ordinary run `36693313942`; 10 Reps resolved latest and
ordinary run `36693313942` and retained `35466782708` as its last complete
success. Both profiles used the same current 50-run snapshot, listed latest
workflow run `36835371096` and listed ordinary run `36693313942`. The earlier
cross-profile cache drift is therefore closed. Whey Okay independently resolved
new complete ordinary run `36839858227` and is now
`PASS_WITH_MONITORED_BACKLOG`, which further confirms that newer ordinary
evidence is no longer hidden.

The overall red result is now actionable evidence rather than a correlation
defect. The first bounded classification is Fit House's
`APPROVED_SCOPE_PARTITION_MISMATCH`: its successful isolation artifact records
the full 286-row approved manifest, while `20` executable and `14` review rows
describe the selected 34-row changed partition. The owner operation remains
live verified and closed; the 14 rows remain unchanged. The next task is to
define and verify this distinction in the central evidence contract before
touching watchdog logic. Counts must not be rewritten merely to satisfy
`20 + 14 = 286`, no retailer-specific exception is permitted, and no manual
retailer retry or monitored-baseline widening is authorized. After this
contract classification, process the remaining latest-ordinary failures by
shared incident class. The ordinary interval counter remains `0/3`.

The central scope contract is now locally corrected and fully verified. It
retains the complete approved-scope partition and adds a bounded operation
model. The bounded model passes only when a canonical-hash-verified full
database baseline from the same artifact is linked by postflight, every
execution/review offer ID belongs to that baseline, the ID sets are exact,
unique and disjoint, and execution has zero blocked rows plus a successful
same-run/same-commit database postflight. A
read-only replay of the untouched Fit House artifact from run `36835371096`
now classifies `286` approved rows as a `34`-row bounded operation (`20`
executed, `14` review, `252` unselected/no-write) under
`BOUNDED_OPERATION_SCOPE_V1`. The same generic contract accepts the historical
Discount Supplements `109/95/0/14` shape and retains the complete-scope model;
negative regressions cover count, ID, scope and correlation drift. Focused,
quick and full gates pass.

PR `#167` merged the correction as `31469faf`. The main-branch read-only
watchdog run `36849669742`, artifact `11155420859`, digest
`sha256:32305924...fa516`, live verified `BOUNDED_OPERATION_SCOPE_V1` as
`PASS`: `286` approved, `20` executed, `14` review and `252` unselected/no-write.
`APPROVED_SCOPE_PARTITION_MISMATCH` is gone. The run made zero database writes
and reported no global failure. Fit House remains correctly red because a newer
ordinary run `36842642858` is unsuccessful, offers remain stale and monitored
backlog grew; this interval therefore earns no credit. The next bounded task is
read-only classification of that latest shared Fit House/10 Reps ordinary run,
not a retailer retry. No monitored-baseline change or RA-004 retry is
authorized, and the ordinary counter remains `0/3`.

Read-only classification of ordinary shared run `36842642858` separated two
facts. The 10 Reps job was terminally successful: artifact `11153320825`,
digest `sha256:8a58626a...52dbd`, records `950` approved, `934` executed, `16`
review, zero blocked, 43 stock updates, 891 freshness confirmations, passing
postflight and passing zero-write idempotency. Fit House's business path also
passed with zero writes: artifact `11152410704`, digest
`sha256:c33331ff...f42b0`, records `286` approved, zero executable/executed and
the exact 14 owner-deferred review rows. Its job failed only afterward because
the Markdown summary dereferenced absent `discovery` in the legal zero-action
report. The shared run failure then contaminated 10 Reps because the watchdog
used `run.conclusion` instead of the matched `job.conclusion`.

The local central correction gives zero-action reports the same producer
context as executable reports, accepts zero-execution contracts only when
`mode=apply`, and evaluates each shared-workflow retailer from its exact job
conclusion while retaining the run conclusion as context. The untouched Fit
House artifact now replays as a bounded `PASS` with `0` executable, `14`
review and `272` unselected/no-write. Focused tests pass `81/81`; quick and
full gates pass, and independent review found no regression. Merge followed by
one read-only watchdog may verify job-level attribution; producer behavior must
then be observed on the next ordinary schedule, never by a manual retailer
retry. The interval still earns no credit because the historical Fit job is
terminally red and genuine Fit House/10 Reps backlog growth remains. Counter:
`0/3`.

PR `#169` passed all required checks and merged as `bc74bac`. The main-branch
read-only watchdog run `36852261994`, artifact `11156515153`, digest
`sha256:33edc534...b0a63`, made zero database writes and reported no global
failure. It live verified the consumer correction: 10 Reps now resolves its
exact successful job from shared ordinary run `36842642858` as
`COMPLETE_SUCCESS`, with `950` approved, `934` executed, `16` review and zero
blocked. Its false `LATEST_ATTEMPT_NOT_SUCCESSFUL` and
`LATEST_ORDINARY_ATTEMPT_INCOMPLETE` failures are gone; only genuine monitored
backlog growth remains. Fit House correctly retains the terminal failure of its
own summary job, while its bounded scope remains `PASS` at
`286/34/20/14/252`. The completed owner scope is unchanged: only offer `759`
received the approved stock restoration, 19 other offers received freshness-only
confirmation, and the exact 14 deferred offers received no writes and remain in
review. The producer correction must now prove itself on the next natural
ordinary schedule. No manual retailer refresh is authorized and the counter
remains `0/3`.

The successful 10 Reps job also improves, but does not complete, future replay
preservation. Artifact `11153320825` is retrievable until 15 October 2026 and
its archive and seven constituent files are now digest-indexed. It proves an
exact, disjoint `934` execution + `16` review partition over all `950` database
baseline rows, passing postflight and zero-write idempotency. It does not contain
the raw source response bytes, paired legacy/canonical row outputs, six-class
parity or offline repeat-replay evidence, and its expiring GitHub locator is not
durable storage. No production data was copied into Git and RA-004 remains
closed. The preserved index narrows the future artifact-first gap without
authorizing a capture, replay or retailer run. Evidence:
[`evidence/RA-STAB-01-EVIDENCE-PRESERVATION-AUDIT.json`](evidence/RA-STAB-01-EVIDENCE-PRESERVATION-AUDIT.json).

**Current 12-path classification â€” complete; observation continues:** the
timestamped read-only classification of watchdog `36852261994` assigns every
current result to the RA-STAB vocabulary with no unclassified failure. Two
older ordinary failures (Discount Supplements and KIOR Health) remain in the
pre-recovery ledger-selector class. Natural Jon's run `36853819770`, Simply
Supplements run `36856171813` and Dolphin Fitness run `36856895922`
independently live verified that shared correction on current `main`. Simply passed every
stage with `120` approved, `119` executed, one review and zero blocked; only
offer `673` returned in stock at unchanged `GBP 14.99`, the other 118 executions
were freshness-only, postflight found zero commercial delta, and fresh-source
idempotency made zero writes. Artifact `11158233377` has digest
`sha256:13f54a67...1a9e4`. Jon's remains `506/501/5/0`; its artifact
`11157711039` has digest `sha256:b6cdc18d...e6d3f`. Dolphin passed its exact
single-offer scope as freshness-only with zero commercial delta and zero-write
idempotency; artifact `11158809227` has digest `sha256:1d760a87...1140f`.
6 Pack is separately classified `SOURCE` because exact product `4150` returned
HTTP 404 after five bounded attempts. A subsequent read-only identity audit
confirmed that both the numeric URL and registered slug still return 404 with
no redirect. The retailer's live search contains related Good Guru products,
but none carries registered GTIN `854822007309`; the manufacturer's current
same-name 30 g Pearl product uses barcode `5060571822253`. That establishes an
unresolved identity discrepancy, not continuity, replacement or identity drift,
and gives no authority to mark the offer OOS or rebind it. Mapping `2565` and
offer `2379` remain unchanged. This read-only evidence only classifies the exact
row as requiring owner identity review; production and control state are
unchanged, and no retry or code patch is justified. Evidence:
[`evidence/RA-STAB-01-SIX-PACK-4150-SOURCE-AUDIT-2026-10-01.json`](evidence/RA-STAB-01-SIX-PACK-4150-SOURCE-AUDIT-2026-10-01.json).
That conclusion excludes an identity-specific replacement or stock patch. Later
repeated natural failures and implementation review identified a separate,
retailer-neutral source-failure scoping defect; its bounded correction is
recorded below.
Forensic review of eBay artifact
`11159580892` (digest `sha256:8c60a32c...a6c4c`) proved that its
`production-dry-run.json` was synthetic output from the preceding unit test, not
a live complete capture: every row uses `continuity_tier=test_exact`, has no HTTP
metadata and inherits its price from static scope. The scheduled invocation has
one proven live value for offer `2549`, `GBP 24.99` against database `GBP 26.99`;
the artifact cannot establish its exact API-capture time and does not prove a
second live `GBP 26.99` observation or recurrence. The importer correctly found
a commercial change, but a serialized no-op mapping update caused the strict
edge validator to fail the whole run before DB baseline, approval or writes.
The bounded retailer-neutral repair isolates test output in an injected temporary
directory and rebuilds offer-only deltas with the existing shared existing-offer
plan builder. Commercial rows remain review-only and strict executable validation
is unchanged. No price execution, retry, eBay exception or baseline widening is
authorized. The focused eBay suite passes `107/107`; quick and full quality
gates, Project Guardian and the production build pass. PR `#176` merged the
correction as `5c08e7e6` after CI, security and Vercel passed. The remaining
gate is read-only observation of the next natural schedule; do not dispatch it.
Fit House is the already-fixed
summary `FAILED_SYSTEM` pending natural producer proof; 10 Reps is genuine
`MONITORED_DEBT`. No retailer-specific patch is justified. Three independently
recovered paths still do not constitute a full cross-path interval, so the
counter remains `0/3`. Evidence:
[`evidence/RA-STAB-01-CURRENT-CLASSIFICATION-2026-10-01.json`](evidence/RA-STAB-01-CURRENT-CLASSIFICATION-2026-10-01.json).

**2 October ordinary observation â€” no interval credit; one bounded contract
repair:** natural schedules on `0bf7ff42` live verified the Fit House zero-action
producer fix and the shared Discount ledger correction. Whey Okay, Jon's,
Simply and Dolphin also completed with guarded postflight/idempotency evidence.
The interval is nevertheless atomic and remains `0/3`: Fit House and 10 Reps
have genuine stale/review backlog growth, 6 Pack failed closed on the already
classified product-4150 HTTP 404, KIOR had not yet produced a 2 October natural
run, and watchdog `37006401766` could not correlate the later Discount run.
eBay run `37000578631` safely applied 150 freshness-only rows, isolated 87
review rows and passed DB postflight with zero commercial/history delta, then
failed because its scheduled post-apply dry-run requested the existing evidence
contract while the writer allowed only `workflow_dispatch`. The bounded repair
accepts `schedule` or `workflow_dispatch` only in GitHub Actions on `main`, adds
a regression proving that the scheduled contract carries no owner confirmation,
and leaves manual apply authority unchanged. No dispatch, baseline widening or
retailer-specific shared-core branch is introduced. PR `#179` merged the repair
as `9af3e7e4`; Project Guardian and the full Quality Gate passed again on merged
`main`. Only a later natural eBay schedule and watchdog correlation can provide
live closure. Evidence:
[`evidence/RA-STAB-01-ORDINARY-OBSERVATION-2026-10-02.json`](evidence/RA-STAB-01-ORDINARY-OBSERVATION-2026-10-02.json).

**2 October recurring-backlog owner decision pack â€” D1 recorded, no write authority:**
ordinary run `36987322039` confirms one bounded decision scope rather than a
new implementation defect. Fit House again produced the exact 14 deferred stock
rows at source fingerprint `8074eefe...d6e991`: five false-to-true and nine
true-to-false. 10 Reps again produced the exact 16
`SOURCE_VARIANT_MISSING` rows at fingerprint `547a60dd...e0b6`: 12 belong to
source product `8036`, and four are single variants. Fourteen 10 Reps rows are
already OOS; only offers `3388` and `3627` are still in stock. The machine-readable
pack binds the rows to run, job, artifact, file, deferred-scope manifest and
database-baseline hashes. The owner subsequently recorded one bundled D1:
accept the exact observed Fit House stock values as business intent, keep all
16 10 Reps rows unchanged for read-only identity review, and permit only
read-only preparation of the exact 30-row Review Queue changeset. A later Fit
House execution still requires a separate exact manifest, preflight and owner
write authorization. No production wiring is assumed; publication and exact
control writes require separate reviewed, hash-bound decisions. Nothing here
authorizes a catalogue/control write, manual retry, baseline widening, new path
or RA-004 action; the ordinary counter remains `0/3`.
Evidence:
[`evidence/RA-STAB-01-BACKLOG-OWNER-DECISION-PACK-2026-10-02.json`](evidence/RA-STAB-01-BACKLOG-OWNER-DECISION-PACK-2026-10-02.json).

**2 October delayed natural KIOR readback â€” path pass, no interval credit:**
scheduled run `37017432524` started without manual dispatch on `main` commit
`a6bf579f` and completed all guarded stages. The exact 11 approved mappings and
offers classified `VERIFY_NO_CHANGE`; apply made 11 freshness-only business
writes through the guarded parent/child and per-row approval path, with no
commercial or history change. The diagnostic transaction count, two registered
control rows and 11 row approvals are separate layers and are recorded as such.
Read-only DB postflight found zero price, stock, shipping, total, URL, mapping
or price-history delta and exactly 11 freshness changes. A fresh source capture
repeated fingerprint `a8de1d3b...e602`, classified the same 11 no-change rows
and made zero business/control writes. This supplies the KIOR evidence that was
still pending at the earlier observation timestamp, but it does not change the
atomic `0/3` counter because the interval had already failed on the independent
Fit House/10 Reps backlog, 6 Pack source incident, eBay contract incident and
earlier watchdog boundary. No retry or baseline change is authorized. Evidence:
[`evidence/RA-STAB-01-KIOR-NATURAL-READBACK-2026-10-02.json`](evidence/RA-STAB-01-KIOR-NATURAL-READBACK-2026-10-02.json).

**2 October 10 Reps identity classification â€” read-only, no patches:** the 16
recurring `SOURCE_VARIANT_MISSING` rows separate into five evidence classes,
not 16 implementations. Twelve CNP identities were already reviewed OOS in
existing hash-bound manifests and remain missing; RYSE offer `3384` is already
OOS and its live product form has zero active variations; AK-47 Watermelon offer
`3496` is already OOS and explicitly labelled OOS on the live page. Those 14
rows need no catalogue write. Bulk offer `3388` has an exact same-product,
Vanilla 1 kg, GBP 13.49, in-stock successor candidate at external variant
`11696` instead of `9239`, but rebind remains a separate owner identity
decision. Cellucor offer `3627` remains ambiguous: Twisted Limeade is visible in
the selector but old ID `8783` is absent from the eight active purchasable
variations, so neither OOS nor replacement is inferred. The existing shared
isolation is correct; automatic actions and writes are zero. A generic terminal
outcome for the 14 already-OOS rows is only a candidate owner disposition; no
verified shared execution mechanism exists, and implementation would require a
separately reviewed common contract, regressions and authority. The remaining
work is one exact reviewed rebind and one unresolved stock/identity decision,
with no retailer-specific shared-core branch. The public-page normalized HTML
hashes are explicitly audit-local non-retained digests, not replay evidence.
Evidence:
[`evidence/RA-STAB-01-10REPS-IDENTITY-AUDIT-2026-10-02.json`](evidence/RA-STAB-01-10REPS-IDENTITY-AUDIT-2026-10-02.json).

**2 October RA-STAB-01-D1 decision and read-only Review Queue changeset:** the
owner accepted the recorded source stock state as the business disposition for
the exact 14 Fit House rows, kept all 16 10 Reps rows unchanged for read-only
identity review, and authorized preparation only of a Review Queue changeset
for those 30 rows. One bounded builder now reuses the existing common publisher
library; it has no apply mode and its production reader exposes only selects and
counts, with no insert, update, delete, upsert or RPC call. Fresh production
readback at `2026-10-02T15:08:41.913Z` matched all 30 offer, mapping, canonical,
external identity, price, stock and URL bindings. Both retailers had zero active
Review Queue rows. The exact preview is therefore `CREATE 14` for Fit House and
`CREATE 16` for 10 Reps, with zero refresh, supersede or resolve operations.
Bundle SHA-256 is `1711e71f...c1c8bd0`; Fit House changeset fingerprint is
`523b6829...61c62d8` and 10 Reps is `e08f0052...4ecd74e`. Preparation performed
zero database and catalogue writes. Queue publication, workflow wiring, stock
execution, identity rebind, retry and every RA-004 action remain unauthorized;
the next gate is independent implementation review followed by a separate exact
owner control-write decision if publication is later wanted. This manual
preparation earns no ordinary interval credit, so the counter remains `0/3`.
Evidence:
[`evidence/RA-STAB-01-D1-REVIEW-QUEUE-CHANGESET-2026-10-02.json`](evidence/RA-STAB-01-D1-REVIEW-QUEUE-CHANGESET-2026-10-02.json).

**2 October RA-STAB-01-D1 post-merge implementation review:** an independent
read-only review of merged PR `#184` recomputed the sealed bundle hash, confirmed
the exact `14 + 16` scope and 30 unique `CREATE` previews, and found no apply
CLI, imported publication executor or production mutation/RPC call in the D1
builder. Its production surface is select/count only and the common Review Queue
lifecycle planner remains the sole changeset mechanism. The focused suite passes
`4/4`; the merged full Quality Gate, Project Guardian, GitGuardian and Vercel
checks are green. There are no blocking implementation findings. The preview is
time-bound: its source manifests expire on 9 October, so it is not evergreen
publication authority. Any later publication requires a fresh exact production
and active-queue readback plus a separate owner control-write authorization.
This review made zero database, catalogue or Review Queue writes and leaves the
ordinary counter at `0/3`. Evidence:
[`evidence/RA-STAB-01-D1-IMPLEMENTATION-REVIEW-2026-10-02.json`](evidence/RA-STAB-01-D1-IMPLEMENTATION-REVIEW-2026-10-02.json).

**3 October natural watchdog readback â€” stable red partition, no interval
credit:** scheduled watchdog runs `37070747208` and `37098906183` both ran on
merged `main` commit `7470cf4`, inspected all 12 retailers, made zero database
writes and produced the same closeout snapshot and exact five-retailer failure
partition. KIOR is `PASS`; Simply is `PASS_WITH_REVIEW`; five other retailers
remain monitored-only. Fit House's exact 14 and 10 Reps' exact 16 are the known
D1 scopes and remain outside the old baseline because publication and business
writes are not authorized. Jon's now has five exact `SOURCE_VARIANT_MISSING`
rows in two consecutive natural captures: old baseline row `1209`, plus already-
OOS offers `1197`, `1456`, `1457` and `1458`. Its ordinary guarded run isolated
those five, completed 501 freshness-only confirmations and passed DB postflight
with zero commercial/stock writes. 6 Pack again failed closed before baseline or
apply because product `4150` returned HTTP 404 after five attempts; its reported
12-row review scope is the retained last-complete 28 September evidence, adding
offer `2255` to the older 11-row baseline, not a classification produced by the
failed run. eBay still points to pre-fix run `37000578631`; no natural run on the
merged contract correction existed by `06:21Z`. No threshold/baseline change,
retry, Review Queue publication or retailer-specific fix is justified. The
atomic ordinary counter remains `0/3`; next evidence must be the post-fix natural
eBay schedule followed by a later natural watchdog. Evidence:
[`evidence/RA-STAB-01-NATURAL-WATCHDOG-READBACK-2026-10-03.json`](evidence/RA-STAB-01-NATURAL-WATCHDOG-READBACK-2026-10-03.json).

**3 October Jon's five-row identity classification â€” read-only, no rebind:**
the exact five `SOURCE_VARIANT_MISSING` rows recur across the 1 and 2 October
natural captures. Four are already OOS and stay unchanged. Offer `1197` is old
Fruit Salad; its apparent SKU successor `CNP27003` is already correctly bound by
mapping `1208` / offer `1022` to the distinct Fruit Twist canonical variant, so
it cannot be reused. Offers `1456` and `1458` belong to a removed Efectiv 2 kg
product and their flavours are absent from the current 1.8 kg product. Offer
`1457` has a same-flavour 1.8 kg candidate, but the size, source product, source
variant and price all changed, so it is not a safe rebind to the existing 2 kg
canonical variant. Offer `1209` is the sole unresolved in-stock row: the exact
CNP 2 kg product remains live, but Cherry Bakewell and the old variant ID are
absent; no same-product successor is proven. It stays unchanged pending one
separate owner stock/identity disposition. Public JSON response hashes are
audit-local evidence, not retained replay artifacts. No baseline, queue,
catalogue or control write and no new code path is authorized; the counter stays
`0/3`. Evidence:
[`evidence/RA-STAB-01-JONS-IDENTITY-AUDIT-2026-10-03.json`](evidence/RA-STAB-01-JONS-IDENTITY-AUDIT-2026-10-03.json).

**3 October WooCommerce source-failure scoping correction â€” locally verified,
awaiting review and natural evidence:** repeated product-`4150` terminal HTTP
404 evidence exposed a general contract mismatch rather than a 6 Pack identity
rule. The existing shared mapped WooCommerce reader continued after every
product-page failure, including ambiguous access and server failures, while the
6 Pack wrapper stopped all `506` offers on the first failed product. The bounded
candidate introduces one shared disposition: only a controlled terminal HTTP
404 bound to the exact requested product can be product-scoped; `403`, `429`,
`5xx`, timeout, network, schema, redirect, identity and uncontrolled failures
remain retailer-scoped and fail closed. The shared mapped reader and 6 Pack now
consume that same contract. There is no product ID, retailer ID or retailer name
in the decision function.

For an isolated product-scoped 404, all approved rows bound to that product are
omitted from the executable artifact, classified through the existing
`SOURCE_VARIANT_MISSING` review path, retain their current catalogue state and
carry structured source-failure evidence; no OOS, price or successor identity
is inferred. The source fingerprint binds both successful rows and failures.
The existing configured `0.9` minimum product-page ratio is now wired into the
6 Pack classifier, so a broad series of individually valid 404s still trips
`SOURCE_COLLAPSE`. Reviewed owner selectors continue to require full source
coverage and cannot consume the new partial-source path.

The exact incident regression proves product `4150` / offer `2379` becomes the
sole review row in an otherwise unchanged `506`-row fixture, with `505`
executable plans, zero blocked rows, no proposed offer and no plan for offer
`2379`. Separate regressions prove a network failure still blocks all `506`, a
broad 404 series trips `SOURCE_COLLAPSE`, and the shared reader refuses `403`,
`503` and identity drift. The focused contract suite passed `83/83`, and both
`npm run verify:quick` and `npm run verify:full` passed, including the production
build. No workflow, executor, approval path, database,
catalogue, Review Queue, baseline or schedule was changed. This is not live
proof and earns no interval credit: after independent review and merge, only
the next natural 6 Pack schedule may verify the production
partition. Do not dispatch it manually and do not pre-authorize a watchdog
baseline change. Evidence:
[`evidence/RA-STAB-01-WOOCOMMERCE-SOURCE-FAILURE-SCOPING-2026-10-03.json`](evidence/RA-STAB-01-WOOCOMMERCE-SOURCE-FAILURE-SCOPING-2026-10-03.json).

**3 October post-fix natural 6 Pack and eBay readback â€” both production paths
pass, central watchdog correlation correction locally verified:** natural 6 Pack
run `37111838580` on merge `be4a54f` completed the full guarded sequence. Its
fresh partition was `506 = 492 execution + 14 review`, with zero blocked rows.
Exact source product `4150` remained the sole product-scoped 404 and offer
`2379` stayed review-only as `SOURCE_VARIANT_MISSING`; the other current review
debt is the eleven old MASS_OOS rows, offer `2255` MASS_OOS and offer `2378`
HARD_PRICE_ANOMALY. Postflight proved all 492 executions were freshness-only,
with zero price, stock, shipping, total, URL or price-history delta. Fresh-source
idempotency executed zero rows and made zero writes. The shared WooCommerce
source-failure correction is therefore live verified without an inferred OOS,
replacement or rebind.

Natural eBay run `37117068397` on the same merge completed `237 = 145 execution
+ 92 review`, zero blocked. All 145 executions were freshness-only; postflight
and same-run idempotency passed with zero commercial, URL or price-history
delta. The existing reconciliation publisher then created 37 current Review
Queue rows, refreshed 55, superseded 21 and resolved two by source, with zero
catalogue writes. The 92 current review rows â€” 34 commercial, 50 identity and
eight source failures â€” are genuine decision debt and are not widened into an
automatic scope.

The later natural watchdog `37120043308` correlated the 6 Pack success but
reported the successful eBay run incomplete. Its immutable artifact proves the
cause: the eBay workflow contains two mutually exclusive legal acquisition
steps. `Fresh read-only preflight` was skipped on the scheduled apply, while
`Prepare exact approved existing-offer refresh` succeeded; the central
correlator accepted only the former exact name. The bounded correction upgrades
the closed watchdog configuration to semantic stage arrays for every retailer.
The shared resolver records exactly one non-skipped alternative and fails closed
if more than one alternative executes. There is no retailer check in shared
code and no workflow, importer, approval or executor change. The focused suite
passes `42/42`; both `verify:quick` and `verify:full` pass, including the
production build; and every configured stage name is present in its bound
workflow. Direct replay of run `37117068397` now yields `COMPLETE_SUCCESS` with
its exact capture, apply, postflight and idempotency steps. PR `#189` passed the
full Quality Gate, Project Guardian, GitGuardian and Vercel checks and merged as
`a9bc49f`. A later natural watchdog on that merge remains required. Genuine Fit
House, Jon's, 6 Pack, eBay and 10 Reps review/stale debt still prevents atomic
interval credit, so the counter remains `0/3`; do not widen the baseline or
dispatch a retailer manually.
Evidence:
[`evidence/RA-STAB-01-NATURAL-SIX-PACK-EBAY-READBACK-2026-10-03.json`](evidence/RA-STAB-01-NATURAL-SIX-PACK-EBAY-READBACK-2026-10-03.json).

**3 October five-retailer review-debt map â€” read-only grouping, no per-offer
patch programme:** the current Fit House, 10 Reps, Jon's, 6 Pack and eBay
evidence contains 141 review rows, but they reduce to four operational
workstreams: 18 terminal no-catalogue-change candidates, 61 commercial decision
rows, 54 identity decision rows and eight eBay source failures that require a
natural reobservation before any business decision. The eBay 92 split is exact:
34 commercial changes (`24` price, `7` stock and `3` price-plus-stock), 50
identity conflicts (`32` reject and `18` review), and eight source-read
failures. Ten eBay stock changes are returns to stock; none is an inferred OOS.

This classification deliberately rejects a 141-patch approach. Already-OOS
10 Reps and Jon's rows need no catalogue mutation; commercial and identity work
must remain in separate, retailer-bound decision packs using existing guarded
paths; source failures must be recaptured naturally. The audit grants no queue
publication, terminal disposition, catalogue/control write, rebind, baseline
change, manual dispatch or RA-004 action and leaves the counter at `0/3`. The
first natural watchdog on merge `a9bc49f` is still required before another
implementation starts. Evidence:
[`evidence/RA-STAB-01-REVIEW-DEBT-DECISION-MAP-2026-10-03.json`](evidence/RA-STAB-01-REVIEW-DEBT-DECISION-MAP-2026-10-03.json).

**3 October natural watchdog after the alternate-stage merge â€” eBay verified,
Discount history omission isolated, 10 Reps stopped before business writes:**
scheduled watchdog `37135856072` ran on merged `main`, made zero database writes
and reported no global infrastructure failure. It now recognizes eBay run
`37117068397` as one exact `COMPLETE_SUCCESS`; the alternate-stage correction
is therefore live verified. eBay remains red only for its genuine monitored
backlog.

Discount was a monitoring false negative, not a failed retailer run. The
watchdog's standard completed-run page omitted natural success `37121588423`
and exposed old runs instead. The authoritative run and artifact show `109/109`
executions, a passing postflight, 109 freshness changes, no price or history
delta and one observed stock change. A direct read-only correlator replay picks
that fresh run as `COMPLETE_SUCCESS`. The generic correction retains the normal
history page and adds one official `created >= freshness cutoff` anchor request;
an omitted fresh run is merged by immutable ID and reported. Malformed, multiple
or older anchors fail closed. There is no retailer condition or producer,
approval, executor, workflow or guardrail change.

The same evidence identifies one real incomplete event: the 10 Reps job in
shared natural run `37110115566` prepared `934` freshness-only rows and isolated
`16` source-variant reviews, then hit `Query read timeout` after control
registration. Approver, executor, postflight and idempotency did not run;
business writes, approvals created and approvals consumed are all zero. The
expired parent `06ae81b7-4cc1-42b5-af6a-92bfd17e6dfa` requires a fresh read-only
control-state check. No retry or close action is authorized. Focused regression
passes `44/44`; `verify:quick` and `verify:full`, including the production build,
pass. Green CI remains the merge gate. The observation counter remains `0/3`.
Evidence:
[`evidence/RA-STAB-01-NATURAL-WATCHDOG-HISTORY-ANCHOR-2026-10-03.json`](evidence/RA-STAB-01-NATURAL-WATCHDOG-HISTORY-ANCHOR-2026-10-03.json).

**3 October Review Queue usability checkpoint â€” one simpler view, not another
approval path:** the admin queue now opens on rows that require a human
decision, states the exact question to answer and keeps status, scope and
technical filters under one optional section. Approval is visibly separate
from execution: the pending-row and bulk controls only record an approval;
execution remains the existing later protected action with the same adapter,
fingerprint, expiry, source-revalidation and zero-write retry guards.

Search now operates over the complete bounded result before 50-row pagination,
so a matching offer is not missed merely because it was on a later page. The
read-only loader uses exact-count batches of 1,000 with a hard 5,000-row limit
and fails closed on count drift, duplicate IDs, truncation or overflow. It adds
no writer, route, retailer condition, capability or database change. Regression
proves a target at position 65 is found before pagination. The focused suite
passes `45/45`; TypeScript, ESLint, `verify:quick` and `verify:full` pass,
including the production build. No test file was added, removed or renamed.
PR `#192` passed Project Guardian, the full Quality Gate, GitGuardian and
Vercel, then merged as `e8590ef`; the full post-merge gate on `main` also
passed. Vercel reports the merge deployed, and an unauthenticated production
readback returns `307` to `/admin/login`, confirming the admin boundary remains
closed. An authenticated read-only UI check still requires a valid admin
session. This checkpoint made zero production decisions or writes and does not
change the stabilization counter (`0/3`). Evidence:
[`evidence/RA-STAB-01-REVIEW-QUEUE-UX-SIMPLIFICATION-2026-10-03.json`](evidence/RA-STAB-01-REVIEW-QUEUE-UX-SIMPLIFICATION-2026-10-03.json).

**4 October two natural watchdogs on the merged history correction â€” stable
read-only result, no ordinary interval credit:** scheduled runs `37154045897`
and `37180679396` both executed on merged `main` SHA `e741b01`, inspected all
12 retailers, reported no database/global infrastructure error and made zero
database writes. Their artifacts are semantically identical after removing the
generation timestamp. Discount is now correctly recognized from natural run
`37121588423` as `COMPLETE_SUCCESS` and
`PASS_WITH_MONITORED_BACKLOG`; the prior history false negative did not recur.
The fallback anchor was not exercised because the standard listing contained
the fresh run, so anchor recovery itself is not claimed as live-tested.

Five genuine red results remain unchanged: Fit House has 14 review rows and
stale scope, Jon's has five review/stale rows, 6 Pack has 14, eBay has 92 review
rows and 87 stale offers, and 10 Reps still points to incomplete run
`37110115566` with 16 review/stale rows. No new ordinary retailer run occurred
between the watchdogs, so these are two observations of one state rather than
two qualifying intervals. Counter remains `0/3`; no retry, baseline widening,
control action or RA-004 action is authorized. Next perform only the separately
bounded fresh read-only check of the expired 10 Reps parent and 19-child tree,
then await new natural retailer runs and a later natural watchdog. Evidence:
[`evidence/RA-STAB-01-NATURAL-WATCHDOGS-2026-10-04.json`](evidence/RA-STAB-01-NATURAL-WATCHDOGS-2026-10-04.json).

**4 October interrupted 10 Reps registration preservation â€” exact control
identity retained, current state still unverified:** before GitHub artifact
`11270160626` expires on 17 October, its immutable bundle was downloaded once
and hash-checked. A redacted tracked record now preserves parent
`06ae81b7-4cc1-42b5-af6a-92bfd17e6dfa`, its parent/source/manifest
fingerprints, all 19 child IDs and child fingerprints, mapping count `950`, the
`Query read timeout` classification and exact zero-business-write accounting.
No raw source, database baseline rows, commercial rows, secret or credential
was copied into Git.

This is registration-time evidence, not a current database readback. It does
not prove the present parent/child statuses and contains no approval ID because
the approver never ran. The source archive is still retention-limited and is
not a recorded-replay bundle. The next gate remains one separately authorized,
fresh read-only export of exactly this parent and 19-child tree, failing closed
if it needs a new migration or broader capability. No retry, close, approval,
capture, replay or RA-004 action is authorized. Evidence:
[`evidence/RA-STAB-01-10REPS-INTERRUPTED-CONTROL-REGISTRATION-2026-10-04.json`](evidence/RA-STAB-01-10REPS-INTERRUPTED-CONTROL-REGISTRATION-2026-10-04.json).

**4 October owner-authorized 10 Reps read-only export preflight â€” stopped
before connection:** the owner authorized exactly one current-state export with
no writes, retry, close or RA-004 replay. The fail-closed preflight found that
the existing transactional control-state RPC and provider-identity correction
remain excluded from the production selector, while the prior temporary
credentials are closed and no dedicated production exporter identity is
available. The broader owner, validator, service-role and raw-SQL paths are not
valid substitutes. The attempt therefore stopped before any production
connection or database read and made zero writes; no export artifact was
created. A later export would require separate authority for production
deployment of the already reviewed narrow interface and for one short-lived
dedicated read-only identity. Evidence:
[`evidence/RA-STAB-01-10REPS-READONLY-EXPORT-PREFLIGHT-2026-10-04.json`](evidence/RA-STAB-01-10REPS-READONLY-EXPORT-PREFLIGHT-2026-10-04.json).

**4 October bounded plan-tree readback â€” owner authorized and locally
prepared:** deeper review proved the historical RA-004 v1 interface cannot be
deployed to production as-is: it is bound to the staging ledger and requires
five evidence writes before its read. The smaller safe route reuses the already
deployed `public.get_retailer_catalogue_plan_status(uuid)` RPC. One temporary
login, valid for at most ten minutes, receives no table privileges or role
memberships and is confined by one static `REPEATABLE READ READ ONLY` call,
then disabled in its own committed transaction, terminated, revoked and
dropped. The coordinator invokes cleanup by the fixed role name after a lost
credential reply and has a separate cleanup-only mode that is not gated by the
migration ledger, Git state or implementation hashes.
The temporary plaintext password is never interpolated into SQL or written to
an artifact; PostgreSQL receives only its SCRAM verifier. The result is accepted only
if the exact parent fingerprint and all 19 child IDs/fingerprints match the
preserved registration. It reports apply/rollback runs but cannot claim the
full eleven-source RA-004 clearance or authorize close, retry or replay. The
failure paths have local regression coverage, including an isolated PostgreSQL
17 lifecycle test that proves SCRAM login, forced session termination,
committed `NOLOGIN`, revoke-before-drop and a deliberately blocked `DROP ROLE`.
The termination check is bounded to two seconds; a slower shutdown fails closed
and enters rescue cleanup. Live cleanup remains a required production
postcondition rather than a pre-execution claim. Authorization is
bound to exact implementation hashes and execution requires a
freshly fetched, clean merged `main`. The owner authorized this complete
bounded package on 4 October. Preparation:
[`evidence/RA-STAB-01-10REPS-CONTROL-PLAN-READBACK-PREPARATION-2026-10-04.json`](evidence/RA-STAB-01-10REPS-CONTROL-PLAN-READBACK-PREPARATION-2026-10-04.json).

**4 October one-shot attempt â€” consumed before database authentication:** PR
`#196` merged at `5f064c8860f7f1d97cdbf0132e89f89dc630b0fc` after green CI. The
clean-`main` execution reached the verified-TLS boundary without the private
Supabase Root 2021 CA and stopped with `self-signed certificate in certificate
chain`. It authenticated no database session, executed no SQL or RPC, created
no role and produced no export. Cleanup-only was then run with the official CA
after verifying its SHA-256 certificate fingerprint
`80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA`;
its authenticated cleanup readback found the fixed role, memberships, backends
and target grants absent, with zero RPC calls. The TLS failure before database
authentication is the separate basis for concluding that the failed execution
created no role. The authorization is consumed and no retry is
authorized. The regression requires and fingerprints the CA before an attempt
marker or credential creation. Evidence:
[`evidence/RA-STAB-01-10REPS-CONTROL-PLAN-READBACK-ATTEMPT-2026-10-04.json`](evidence/RA-STAB-01-10REPS-CONTROL-PLAN-READBACK-ATTEMPT-2026-10-04.json).

**4 October second one-shot readback authorization â€” prepared, not yet
executed:** after the first authorization was terminally consumed before
database authentication, the owner explicitly authorized one new read-only
export on the same boundaries: no business or control writes, retry, close,
retailer refresh or RA-004 replay. The new preparation preserves the exact
parent and 19-child identity, uses a distinct fixed temporary role, marker and
result path, and requires the verified Supabase Root 2021 CA before Git or
credential activity. The first attempt and its cleanup evidence remain
immutable. Execution is permitted only once from a clean, freshly fetched
merged `main`; any attempted execution consumes this new authority. Preparation:
[`evidence/RA-STAB-01-10REPS-CONTROL-PLAN-READBACK-PREPARATION-V2-2026-10-04.json`](evidence/RA-STAB-01-10REPS-CONTROL-PLAN-READBACK-PREPARATION-V2-2026-10-04.json).

**4 October second one-shot attempt â€” consumed during capability proof, cleanup
verified:** PR `#198` merged the exact preparation at `0cf8f484`. The clean
`main` execution passed the pinned CA, repository, target, ledger and deployed
RPC checks, then PostgreSQL evaluated `has_sequence_privilege` against the
unrelated index `saml_providers_pkey` before the query's relation-kind filter.
The credential-creation transaction rolled back, so the temporary role and its
grants did not become durable; the plan-status RPC was never called and no
result or digest was created. Mandatory cleanup completed, and a separate
cleanup-only readback found the role already absent with no login, membership,
backend or target grant. The authorization is consumed and must not be retried.
The common fix guards privilege functions with `CASE` by relation kind and adds
a PostgreSQL regression containing the formerly triggering primary-key index;
it changes no retailer, catalogue, approval or execution policy. Evidence:
[`evidence/RA-STAB-01-10REPS-CONTROL-PLAN-READBACK-ATTEMPT-V2-2026-10-04.json`](evidence/RA-STAB-01-10REPS-CONTROL-PLAN-READBACK-ATTEMPT-V2-2026-10-04.json).

**4 October third and final one-shot readback authorization â€” prepared, not
yet executed:** after the common relation-kind capability fix merged at
`36e4a31`, the owner explicitly authorized one final read-only export of the
same exact parent and 19 children. V3 has its own temporary role, credential
identity, write-once marker, output and digest paths. V1 and V2 remain terminal
and immutable. The unchanged boundary permits no business or control writes,
retry, close, retailer refresh or RA-004 replay; any attempted V3 execution
consumes the authorization. Execution requires the pinned Supabase Root 2021
CA and a clean, freshly fetched merged `main`. Preparation:
[`evidence/RA-STAB-01-10REPS-CONTROL-PLAN-READBACK-PREPARATION-V3-2026-10-04.json`](evidence/RA-STAB-01-10REPS-CONTROL-PLAN-READBACK-PREPARATION-V3-2026-10-04.json).

**4 October third and final one-shot attempt â€” consumed at the effective
capability boundary, cleanup verified:** PR `#200` merged the V3 preparation at
`cb93270e`. The clean-`main` execution passed the pinned CA, repository, target,
ledger, deployed RPC and corrected relation-kind checks. Before enabling the
temporary login, the fail-closed post-grant proof found at least one effective
capability broader than the dedicated status RPC contract and stopped with
`RA_STAB_EPHEMERAL_CAPABILITY_TOO_BROAD`. V3 did not persist which proof field
was true, so the ledger does not guess whether the source was an effective
PUBLIC relation privilege, another PUBLIC SECURITY DEFINER function or a
different rejected capability. The creation/grant transaction rolled back; the
plan-status RPC was never called and no result or digest was created. Mandatory
cleanup completed, and a separate cleanup-only readback found the role already
absent with no login, membership, backend or target grant. The third and final
authorization is consumed. No fourth attempt, guard bypass or privilege
widening is authorized; a future solution requires a separately reviewed
readback architecture that can prove least privilege against the real
production ACL surface before execution. Evidence:
[`evidence/RA-STAB-01-10REPS-CONTROL-PLAN-READBACK-ATTEMPT-V3-2026-10-04.json`](evidence/RA-STAB-01-10REPS-CONTROL-PLAN-READBACK-ATTEMPT-V3-2026-10-04.json).

**4 October central readback repair - live ACL cause verified, local common fix
prepared, production unchanged:** one new read-only production inventory used a
single `REPEATABLE READ READ ONLY` transaction, no retry, no plan-status call
and no write. It proved that V3 combined actual reachability with global
effective privileges. `public.rls_auto_enable()` was PUBLIC-executable through
inherited `public` schema usage even though the canonical baseline revokes that
grant. Two PUBLIC-readable extension statistics views were also counted by V3,
although the caller could not use their `extensions` schema. The prepared
common migration restores the baseline revoke, creates one private,
retailer-neutral status wrapper and one reusable caller role in `NOLOGIN`
state. It adds no table, sequence, importer, writer, retailer condition or
RA-004 path. The migration is SHA-bound and isolated as production `PENDING`,
so ordinary selection cannot deploy it. Focused tests and the isolated
PostgreSQL 17 capability test pass. Production still has no new schema, role or
function, and the 10 Reps state remains unread. Applying the migration is the
next exact owner gate. Evidence:
[`evidence/RA-STAB-01-CENTRAL-READBACK-ACL-INVENTORY-2026-10-04.json`](evidence/RA-STAB-01-CENTRAL-READBACK-ACL-INVENTORY-2026-10-04.json).

**4 October first central deployment attempt - transaction rolled back before
credential activation or read:** PR `#202` merged the reviewed package at
`209ffbe2` after green CI. Production accepted the target, ledger and migration
preflight, but its managed `postgres` owner could not `SET ROLE` to the newly
created purpose owner during `ALTER FUNCTION OWNER`. The migration transaction
rolled back. A separate read-only verification proved ledger `223`, both roles,
the private schema, wrapper, ledger entry and caller backend were all absent.
The 10 Reps RPC was never called. The forward correction removes the
unnecessary ownership transfer and extra owner role; the private wrapper stays
owned by the existing production `postgres` owner while the reusable caller
remains narrowly granted and `NOLOGIN`. The PostgreSQL 17 regression now drops
`SUPERUSER` from its migration owner before apply so it reproduces the managed
production restriction. No retry is authorized. Evidence:
[`evidence/RA-STAB-01-CENTRAL-READBACK-DEPLOYMENT-ATTEMPT-2026-10-04.json`](evidence/RA-STAB-01-CENTRAL-READBACK-DEPLOYMENT-ATTEMPT-2026-10-04.json).

**4 October central interface production closeout:** PR `#203` merged the
managed-owner correction at `a672e720`. Production now contains migration
`20261004120000` at the reviewed SHA and ledger count `224`. The authorized
caller completed exactly one read-only RPC for the exact 10 Reps parent and 19
children; the existing validator accepted the parent and every child identity
and fingerprint. The first immediate cleanup check raced with the closing
caller connection and stopped report persistence with
`CENTRAL_BACKEND_REMAINS`. Cleanup-only repeated no plan read: it committed
`NOLOGIN`, terminated the residual backend and proved backend count zero. A
separate repeatable-read postflight proved the migration SHA from the ledger,
the caller disabled with no memberships or direct source-RPC permission, and
the private wrapper as its only execute grant. There were no retries, close,
RA-004 or business/control-data writes. Because the validated read result was
held only in process memory and report persistence followed cleanup, the actual
status values and run rows are not recoverable and must not be inferred. Any
future state read is a new owner decision. Evidence:
[`evidence/RA-STAB-01-CENTRAL-READBACK-PRODUCTION-CLOSEOUT-2026-10-04.json`](evidence/RA-STAB-01-CENTRAL-READBACK-PRODUCTION-CLOSEOUT-2026-10-04.json).

**4 October owner-authorized durable readback remediation â€” prepared:** the
repository contract is reconciled to the already verified production ledger
`224`; migration `20261004120000` moves from pending to applied-excluded without
executing SQL. The new tracked central runner contains no migration/deploy path.
It validates the exact Supabase CA before marker or credential access, permits
one parameterized read-only RPC, writes an immutable validated-result artifact
before cleanup, then requires `NOLOGIN`, bounded backend termination and a
separate immutable cleanup receipt. A cleanup failure preserves the result and
can only be finalized by cleanup-only mode with zero additional RPC calls. The
owner authorized exactly one new read of the same parent plus 19 children as
part of completing all five stated next steps; retry, close, RA-004 and
business/control-data writes remain forbidden. The already deployed Review
Queue simplification is retained; this changeset only removes its hidden legacy
combined approve-and-execute action and adds deterministic complete-read order.
Preparation:
[`evidence/RA-STAB-01-10REPS-CENTRAL-READBACK-PREPARATION-V4-2026-10-04.json`](evidence/RA-STAB-01-10REPS-CENTRAL-READBACK-PREPARATION-V4-2026-10-04.json).

**4 October durable 10 Reps readback and Review Queue verification Ã¢â‚¬â€ verified
complete:** PR `#205` merged at `1248d208`. The new runner made exactly one
production status RPC and saved the validated result before cleanup. The exact
parent remains `APPROVED`; child `0` remains `APPROVED` with its approval
expired on 3 October, children `1`Ã¢â‚¬â€œ`18` remain `PLANNED`, and there are no run
rows. The bounded result is therefore `REGISTRATION_NON_TERMINAL_NO_RUNS`, not
evidence of an apply. The first cleanup proof failed after the result was
already durable; cleanup-only mode made zero status RPCs, restored `NOLOGIN`,
proved zero backends and sealed a separate receipt. Total accounting is one
read, zero retries, zero close/RA-004 calls and zero business/control-data
writes. The one-shot preparation is now consumed, so a fresh checkout cannot
replay it. Authenticated production UI readback also passed for Review Queue:
the simpler decision view, collapsed secondary filters and separate
approval/execution wording are live, while the removed combined action is
absent. Production did not have a second page of offers, so the larger
cross-page search contract remains proven by the 75-row regression fixture.
No decision or execution was submitted. The bounded 10 Reps readback subtask
is `VERIFIED_COMPLETE`; RA-STAB-01 remains `IN_PROGRESS` at ordinary interval
counter `0/3`. Evidence:
[`evidence/RA-STAB-01-10REPS-CENTRAL-READBACK-V4-CLOSEOUT-2026-10-04.json`](evidence/RA-STAB-01-10REPS-CENTRAL-READBACK-V4-CLOSEOUT-2026-10-04.json) and
[`evidence/RA-STAB-01-REVIEW-QUEUE-UX-SIMPLIFICATION-2026-10-03.json`](evidence/RA-STAB-01-REVIEW-QUEUE-UX-SIMPLIFICATION-2026-10-03.json).

**5 October first natural observation after the V4 closeout â€” no dispatch and
no interval credit:** scheduled watchdog `37235410756` ran on merged commit
`f9445779`, made zero database writes and had no database or global failure.
It still correlated retailer schedules from before that merge. Seven retailer
results were red: Whey Okay and KIOR ended incomplete; Fit House, Jon's,
6 Pack and eBay exceeded their monitored backlog contracts; and 10 Reps had an
incomplete latest attempt plus stale execution evidence and backlog growth.
The separate GYM HIGH source monitor failed closed on a bounded source HTTP
error, while the watchdog still classified the catalogue path as
`PASS_WITH_MONITORED_BACKLOG`; no retailer-specific patch follows from it.
This observation used no retry, RA-004 action, baseline widening, catalogue,
control or Review Queue write. Counter remains `0/3`. The next gate is one
complete natural retailer cycle after `f9445779` and the first later scheduled
watchdog. If that fresh cycle is red only for backlog growth, use the existing
owner-decision Review Queue path; do not change the baseline. Evidence:
[`evidence/RA-STAB-01-POST-V4-NATURAL-OBSERVATION-2026-10-05.json`](evidence/RA-STAB-01-POST-V4-NATURAL-OBSERVATION-2026-10-05.json).

**5 October shared expired-plan recovery consolidation â€” locally verified,
deployment pending:** the next natural shared refresh, run `37291179712`, read
all 950 approved 10 Reps mappings and classified 933 freshness confirmations,
one price update and 16 review rows. It then failed closed before any write with
`RSBI_REPLAY_BLOCKED` because parent
`06ae81b7-4cc1-42b5-af6a-92bfd17e6dfa` remains the exact expired,
unexecuted 1-approved/18-planned tree proved by the durable readback. The
implementation does not add a 10 Reps exception, migration, database function,
approval RPC or business writer. It replaces the store-specific Simply close
runner with one retailer-neutral coordinator in the existing shared workflow
and reuses `close_expired_retailer_offer_sync_approval(jsonb)`. The coordinator
requires a repeatable-read exact preflight, zero apply/row-approval/recovery
evidence, the live migration ledger and unchanged business counts before one
confirmed close call; postflight requires all children expired and the same
business counts. Focused tests, Project Guardian, inventory, quick/full gates
and the production build pass. Production remains unchanged. The next exact
gate is green merge followed by one bound control-only recovery dispatch and
its read-only postflight; no refresh retry or RA-004 action is bundled into the
close. Evidence:
[`evidence/RA-STAB-01-SHARED-CONTROL-RECOVERY-PREPARATION-2026-10-05.json`](evidence/RA-STAB-01-SHARED-CONTROL-RECOVERY-PREPARATION-2026-10-05.json).

**5 October shared expired-plan recovery â€” production verified:** PRs `211`,
`212` and `213` merged one retailer-neutral coordinator and two common contract
corrections. Runs `37302927313` and `37304222467` failed closed during read-only
preflight and made no close call or business write. Run `37305276770` then
performed the only close call against the existing RPC. The exact parent and
all 19 children are `EXPIRED`; the approval is closed but unconsumed; apply
runs, row approvals and recovery records remain zero. The result reports 21
control writes, zero business writes, zero price-history writes and zero
automatic retries. Postflight confirmed unchanged catalogue counts. This
control-only subtask is `VERIFIED_COMPLETE`. The next gate is one fresh ordinary
10 Reps cycle through the existing shared workflow, followed by its standard
postflight and fresh Review Queue publication; no old plan is replayed.
Evidence:
[`evidence/RA-STAB-01-SHARED-CONTROL-RECOVERY-CLOSEOUT-2026-10-05.json`](evidence/RA-STAB-01-SHARED-CONTROL-RECOVERY-CLOSEOUT-2026-10-05.json).

**5 October first fresh 10 Reps execution gate after recovery â€” blocked by the
external source:** manual ordinary-path runs `37305756452` and `37306729009`
both stopped at `SOURCE_FETCH` after the existing three bounded attempts timed
out. The owner later authorized one more immediate run to finish the check
faster. Run `37308914886` produced the same result: three bounded timeouts, zero
bytes and a stop before validation, plan creation, approval or apply. All three
runs report zero attempted/completed database writes, zero business/control
writes and zero approvals. The earlier replay blocker did not recur, so the
shared expired-plan recovery is not implicated. Do not add a retailer-specific
fallback, reuse a stale feed, raise the timeout without source evidence or
launch a fourth manual retry. The next exact gate is evidence that the protected
10 Reps feed is responding again. Only a fresh complete feed may proceed to the
normal 10 Reps execution and fresh Review Queue publication. RA-STAB-01 remains
`IN_PROGRESS`; ordinary observation credit remains `0/3`. Evidence:
[`evidence/RA-STAB-01-10REPS-SOURCE-OUTAGE-2026-10-05.json`](evidence/RA-STAB-01-10REPS-SOURCE-OUTAGE-2026-10-05.json).

**5 October shared owner-decision execution preparation â€” implementation in
PR #218, not yet production evidence:** the existing Automation Review Queue
worker now has one registry for eBay and Fit House and is the sole workflow
woken by the admin execution action. The former direct eBay Review Queue job is
removed. Fit House reuses the existing full-source classifier, read-only
validator, control-plan registration, separated approver/executor roles,
postflight and fresh idempotency capture. One approved stock decision is bound
to exactly one commercial change plus 19 deterministic `VERIFY_NO_CHANGE`
freshness confirmations; price, shipping, total, URL and identity changes remain
blocked. The fixed 14-row publication contract now shrinks only when exact
source/DB agreement resolves a row. A bounded SELECT-only owner-decision audit
was added for the final readback of every authenticated-admin decision and its
execution history. Independent code review found and the implementation fixed
a stale-baseline no-op check, dynamic count-binding gap, missing behavioural
workflow test and obsolete GitHub-input metadata. Local `verify:quick`,
`verify:full`, TypeScript, zero-warning ESLint and behavioural tests pass. This
checkpoint authorizes no Review Queue decision, catalogue write or 10 Reps
retry. Production capability and decision readback remain required after green
CI and merge; RA-STAB-01 remains `IN_PROGRESS` at `0/3` ordinary intervals.

**5 October shared Review Queue production readback â€” deployed and verified:**
PR #218 merged as `108a1cab05274dabb93c5dbcab9dc8033f308ce0`; its full
quality gate passed in run `37332898487` and the production deployment passed.
An explicit production worker probe on that exact commit passed in run
`37334575536` with zero active execution requests and zero catalogue writes.
The bounded owner-decision readback found 50 authenticated-admin decision
events across 40 retailer offers. Thirty `EXECUTED` requests have 30 downloaded
result artifacts; every request matched its run, postflight hash, executed offer,
idempotency result and write count. No executed artifact failed verification and
there is no active execution request. At latest-offer level, 28 are `EXECUTED`,
six are safely `EXPIRED` with zero writes, three are `APPROVED` without an
execution request and three have a newer `PENDING` review. Historical audit
signals remain review debt: 25 older-decision/current-evidence differences, six
approvals without a request and two request-binding differences; the latter two
are both expired with zero writes and none affects an executed request. Do not
replay or auto-resolve those rows. Fit House shared execution capability is now
live, but this readback created no owner decision or execution. 10 Reps remains
deferred behind the external-source recovery gate with no new retry. This is
production capability evidence, not an ordinary scheduled observation, so
RA-STAB-01 remains `IN_PROGRESS` at `0/3`. Evidence:
[`evidence/RA-STAB-01-REVIEW-QUEUE-PRODUCTION-READBACK-2026-10-05.json`](evidence/RA-STAB-01-REVIEW-QUEUE-PRODUCTION-READBACK-2026-10-05.json).

**5 October shared safe/review partition and watchdog meaning â€” locally
verified, deployment pending:** fresh production evidence separated two normal
conditions from a system failure. Fit House run `37318809123` completed source,
classification and publication successfully with `272` safe
`VERIFY_NO_CHANGE` rows and the same `14` owner-deferred stock rows. The old
one-time returned-offer selector then selected zero ordinary rows after its
authorized change had become idempotent, so the safe rows were not refreshed.
Whey Okay read-only run `37312941793` independently proved `579` executable
rows plus `10` missing-source review rows; its earlier scheduled run
`37288125109` stopped before writes on a control conflict that is no longer
present. Watchdog `37336271221` incorrectly promoted Fit House's expected
review-count growth to `FAIL`, although its latest retailer run was complete.

The correction introduces one retailer-neutral partition in the existing
classifier: every quarantined offer is excluded from execution and all other
classified rows remain executable. Fit House consumes that common partition
for ordinary runs while preserving the existing exact one-time `1 + 19`
authorized path when it still has a real stock change. The watchdog now reports
review-only growth as `PASS_WITH_REVIEW`; stale-scope drift, missing evidence,
unknown failure codes and all genuine system failures still return `FAIL`.
There is no new importer, executor, workflow, database function, approval path,
retailer condition in shared core, baseline widening or production write.
Focused regressions pass `119/119`; repository quick/full gates, Project
Guardian and the production build pass. The next gate is green CI/merge, then
the natural Whey Okay and shared Fit House schedule followed by a fresh
read-only watchdog. The exact 14 Fit House rows remain unchanged in Review
Queue and must not be manually forced. RA-STAB-01 remains `IN_PROGRESS` at
`0/3`. Evidence:
[`evidence/RA-STAB-01-SHARED-SAFE-REVIEW-PARTITION-PREPARATION-2026-10-05.json`](evidence/RA-STAB-01-SHARED-SAFE-REVIEW-PARTITION-PREPARATION-2026-10-05.json).

**5 October owner-requested immediate Fit House and Whey Okay execution â€” Whey
verified, Fit House report correction pending deployment:** after PR `#220`
merged as `0b93f0dbb356f907a6bec9379c553bd5a2b22872`, the owner explicitly
replaced the natural-cycle wait with sequential manual ordinary-path dispatches.
Fit House run `37344883167` fetched a healthy complete source and reproduced the
exact `272 safe + 14 review` partition. It then failed closed before baseline,
registration, approval or execution with `Fit House protected-offer report
scope mismatch`; database, business and control writes are all zero. The cause
is bounded: the consumed one-time `1 + 19` report assertion still ran after the
ordinary selector correctly chose 272 safe confirmations. The correction binds
that assertion to an actually active one-time stock authorization. It changes
no classifier, partition, threshold, writer, workflow or Review Queue scope.
Its incident regression plus the Fit House/shared suites pass `62/62`, and
quick/full gates including the production build pass.

Whey Okay run `37345068386` then used the same shared production lock and
completed successfully. It executed all `579` safe `VERIFY_NO_CHANGE` rows in
12 guarded children and kept the exact 10 missing-source rows in review.
Postflight proves 579 freshness changes and zero price, stock, shipping, total,
URL, mapping, catalogue or price-history change. Fresh-source idempotency passed
with the same `579 + 10` partition. The next gate is green merge of the bounded
Fit House report correction, followed by one fresh Fit House ordinary-path
dispatch and read-only postflight. The 14 Fit House exceptions remain
unchanged. These owner-requested manual runs do not increment the ordinary
schedule counter, which remains `0/3`. Evidence:
[`evidence/RA-STAB-01-MANUAL-FIT-WHEY-OBSERVATION-2026-10-05.json`](evidence/RA-STAB-01-MANUAL-FIT-WHEY-OBSERVATION-2026-10-05.json).

**5 October Fit House ordinary execution and Review Queue source-contract
correction:** PR `#221` merged the bounded report-scope correction as
`6d82993b1042089af1a46aab4fad3d90d1943e47`; main quality gate run
`37347029695` and the production deployment passed. Owner-requested Fit House
run `37347458788` then completed the catalogue path with
`PASS_WITH_REVIEW`: all 272 `VERIFY_NO_CHANGE` rows executed, the exact 14
`UPDATE_STOCK` rows remained deferred, DB postflight passed with 272 freshness
changes and zero price, stock, shipping, total, URL, mapping, catalogue or
price-history change, and idempotency reproduced the same `272 + 14`
partition. The workflow became red only in the subsequent Review Queue source
binding step, before queue reconciliation, because that adapter still required
the superseded zero-execution publication shape. The bounded correction keeps
the same adapter and guarded publisher, accepts either its legacy zero-execution
capture or an ordinary complete safe/review partition, requires all executable
IDs to be `VERIFY_NO_CHANGE`, requires an empty stock-execution scope, binds
every freshness/daily-confirmation count to postflight, and still rejects every
commercial or catalogue delta. The incident regression accepts the exact
`272 + 14` production shape and rejects an injected stock execution. The live
artifact itself passes the corrected contract locally. No classifier, writer,
workflow, retailer threshold or queue lifecycle is added or changed. The next
gate is green CI/merge followed by one fresh Fit House dispatch so the already
safe business path can publish the exact unresolved review subset. Manual runs
do not increment the ordinary counter; RA-STAB-01 remains `IN_PROGRESS` at
`0/3`. Evidence:
[`evidence/RA-STAB-01-FIT-HOUSE-REVIEW-BIND-PREPARATION-2026-10-05.json`](evidence/RA-STAB-01-FIT-HOUSE-REVIEW-BIND-PREPARATION-2026-10-05.json).

**5 October Fit House production closeout and owner-decision worker evidence
repair:** PR `#222` merged the source-contract correction as
`007837d70fe9c94f7742f3ff24e8a5e9bf06efe1`; main quality gate run
`37350767178` and production deployment passed. Fit House run `37351120017`
then completed end to end: 272 freshness-only confirmations executed, the exact
14 stock changes remained in review, postflight and idempotency passed with zero
commercial/catalogue change, source binding passed, and the shared publisher
applied 14 queue operations (`CREATE 3`, `REFRESH 11`) with zero catalogue
writes. This is manual evidence and does not increment the `0/3` ordinary
counter. Read-only watchdog `37351958480` correctly reports Fit House as
`PASS_WITH_REVIEW`; its global red result comes from the prior failed natural
Whey Okay interval plus the recorded Jon's, 6 Pack, eBay and 10 Reps backlog,
not from this Fit House run. The successful manual Whey Okay run
`37345068386` remains the latest complete execution but deliberately does not
replace the failed natural interval.

The owner-requested queue follow-up exposed five newly queued requests. Worker
run `37352438800` failed closed before usable per-request evidence: it emitted
only aggregate `QUEUE_WORKER_BATCH_FAILED:5`, while the uploaded files were
test fixtures left by the pre-production test step. The bounded correction
keeps the one existing worker and adapters, clears only runner-local test
evidence before production processing, persists one redacted batch report with
request/retailer/review identifiers and stable error codes, and runs the
existing SELECT-only owner-decision audit into the same evidence artifact. It
adds no execution capability, retry, approval path or catalogue writer. The
next gate is green CI/merge, followed by one worker dispatch to classify and
resolve the exact five requests from real production evidence. Evidence:
[`evidence/RA-STAB-01-FIT-WHEY-QUEUE-WORKER-AUDIT-2026-10-05.json`](evidence/RA-STAB-01-FIT-WHEY-QUEUE-WORKER-AUDIT-2026-10-05.json).

**5 October approved Review Queue evidence incident â€” shared correction
prepared:** PR `#223` merged the worker-evidence repair as
`7f5413d5e365da9c2066e8fec1737d3ad47e3161`; main quality gate run
`37353830120` and production deployment passed. Worker run `37354078264` then
produced usable evidence and failed closed with zero database writes for the two
remaining queued Fit House requests: reviews `1110` / offer `1938` and `1111` /
offer `1982`, both with `APPROVAL_AUDIT_MISSING`. The accompanying SELECT-only
audit proves both exact immutable `PENDING -> APPROVED` owner events still
exist. The cause is the shared queue publisher's `REFRESH`: it retained the
approved status but replaced the denormalized decision actor with
`automation-review-publisher`. This was a control-evidence lifecycle defect,
not a retailer-source or owner-decision failure.

The bounded correction changes the existing shared publisher to preserve an
exact matching `APPROVED` row instead of refreshing it. The existing worker now
requires the exact fingerprint-bound immutable approval event to be authored by
`authenticated-admin`; it no longer requires the mutable queue-row actor to
duplicate that event actor. A mixed pending/approved regression proves pending
evidence is still refreshed, exact approved evidence is untouched, a
non-admin approval event remains blocked, and no new workflow, adapter,
approval path, retry or writer is added. The next gate is green quick/full CI,
merge and deployment, then one worker dispatch for the two already queued
requests followed by a read-only result check. The three earlier requests that
are already terminal are not replayed. Evidence:
[`evidence/RA-STAB-01-APPROVED-REVIEW-EVIDENCE-FREEZE-2026-10-05.json`](evidence/RA-STAB-01-APPROVED-REVIEW-EVIDENCE-FREEZE-2026-10-05.json).

**Production closeout:** PR `#224` merged as
`9a09f32ffdc3743fd00f3cb8614ce3554184f14c`; main quality gate
`37355848287`, Project Guardian `37355848311` and production deployment
`6866800222` passed. The first post-deployment worker run `37356216755`
processed zero rows because the prior failed attempts had already moved the two
remaining requests to their terminal `EXPIRED` state; it made zero database
writes and did not replay them. A fresh Fit House run `37356399740` then passed
the full protected path: `286` approved mappings, `272` freshness-only
executions, `14` review rows, zero commercial/catalogue/history deltas,
postflight and idempotency `PASS`. Its queue publication created seven fresh
pending cards for offers `697`, `735`, `921`, `944`, `1904`, `1938` and `1982`
and refreshed seven already-pending cards, for `14` active review cards and zero
catalogue writes. The seven former approvals cannot be transferred to new
review IDs; those exact cards require a new owner decision. Future exact
approved cards are now preserved by the shared publisher. This owner-requested
manual run does not increment the ordinary observation counter; RA-STAB-01
remains `IN_PROGRESS` at `0/3`.

**5 October 10 Reps source recovery and guarded execution â€” production
verified:** after the owner confirmed that the external site was responding,
manual shared-workflow run `37357956664` completed in `16m22s` on merged commit
`458756faebb7f60ba43321f9ed2e412a06702455`. It read all 950 approved mappings,
executed 934 safe rows and isolated the same 16 missing-source variants as
review with zero blocked rows. Of the executable rows, 933 were freshness-only
confirmations and offer `3713` received the sole commercial change: price
`7.69 -> 3.99`, with stock unchanged. Postflight passed with 934 freshness
updates, one price-history row and zero product, variant, mapping or offer-row
count deltas. A fresh-source idempotency pass made zero database writes.

The source outage is therefore closed and the earlier expired-plan recovery did
not recur. This workflow has no 10 Reps Review Queue publication stage, so the
16 rows are preserved in the run report but this evidence does not claim that
fresh admin cards were published. The next bounded gate is to reuse the existing
shared Review Queue builder and publisher for exactly those 16 rows, without a
new importer, approval path, executor or catalogue write. Because this was a
manual run, the ordinary observation counter remains `0/3`. Evidence:
[`evidence/RA-STAB-01-10REPS-SOURCE-RECOVERY-EXECUTION-2026-10-05.json`](evidence/RA-STAB-01-10REPS-SOURCE-RECOVERY-EXECUTION-2026-10-05.json).

**5 October 10 Reps Review Queue publication â€” locally verified, deployment
pending:** commit `ec8bc1a` converts the existing Fit House source binder into
one profile-driven shared retailer adapter and replaces the Fit-only queue job
with one shared job for Fit House and 10 Reps. The implementation still uses the
existing artifact-bound source contract, read-only production baseline, common
publisher planner and single transactional publisher RPC. It adds no importer,
approval path, executor, database function or direct queue writer.

The adapter accepts the real successful run `37357956664` as exactly `950`
approved mappings, `934` executed rows, `16` missing-source review rows and zero
blocked rows. It separately binds the `933` freshness-only confirmations and
the one executed price change, so a commercial row cannot be mistaken for a
no-change row. The exact 16 review offer IDs are `2853`, `2854`, `2855`, `2856`,
`2857`, `2858`, `2859`, `2896`, `2897`, `2898`, `2913`, `2914`, `3384`, `3388`,
`3496` and `3627`. Every resulting card is `MANUAL_REVIEW_IDENTITY` with
`SOURCE_MISSING`, proposes `KEEP_UNCHANGED`, authorizes no automatic catalogue
action and preserves approved-row immutability plus stale-state guards.
Focused publisher/source tests pass `43/43`; the real production artifact
contract, quick/full gates, Project Guardian and the production build pass.
Preparation made zero production writes. The next gate is green merge followed
by one fresh guarded 10 Reps apply and verification of its queue publication
artifact and production readback. Evidence:
[`evidence/RA-STAB-01-10REPS-REVIEW-QUEUE-PUBLICATION-PREPARATION-2026-10-05.json`](evidence/RA-STAB-01-10REPS-REVIEW-QUEUE-PUBLICATION-PREPARATION-2026-10-05.json).

**5 October Review Queue/execution decoupling â€” locally verified, deployment
pending:** fresh 10 Reps run `37364486648` again produced the exact healthy
`950 = 934 safe no-change + 16 review + 0 blocked` classification, but its apply
timed out during the thirteenth of 19 protected children. Read-only production
comparison proves that the first 12 children changed freshness only for 591
offers and made zero price, stock, URL, mapping, identity, price-history or row
count change. The queue job was nevertheless skipped because publication was
incorrectly conditional on the entire unrelated safe execution completing.

The common correction now seals the fresh classification and full database
baseline before apply. Queue reconciliation may continue after a later apply
failure, but only when every executable row is `VERIFY_NO_CHANGE`, all review
rows form the exact complete partition, no row is blocked, the artifact hashes
match and current production identity and commercial state still match the
sealed baseline. A shared `review-only` operation performs only fresh dry-run,
read-only baseline, binding, reconciliation and the existing transactional
queue publication; it never registers or executes a catalogue control plan.
No importer, approval path, executor, database function, retailer condition in
shared core or direct catalogue writer was added. The focused suite passes
`22/22`, including a regression that overwrites the ordinary reports with a
later partial-execution failure while the sealed review evidence remains valid.
The real incident artifact validates as exactly 934/16/0. Preparation made zero
production writes. Next gate: green CI and merge, followed by one 10 Reps
`review-only` dispatch and read-only proof of exactly 16 queue cards with zero
catalogue/control writes. Evidence:
[`evidence/RA-STAB-01-REVIEW-PUBLICATION-EXECUTION-DECOUPLING-2026-10-05.json`](evidence/RA-STAB-01-REVIEW-PUBLICATION-EXECUTION-DECOUPLING-2026-10-05.json).

**6 October Review Queue/execution decoupling â€” live verified:** PR `#228`
merged as `7ce7242` after full CI passed. The one bounded 10 Reps
`review-only` run `37370980156` completed from that exact commit. Fresh source
classification remained `950 = 934 VERIFY_NO_CHANGE + 16 review + 0 blocked`.
Catalogue apply, control registration, postflight and idempotency were all
skipped by the reviewed workflow mode. The existing shared publisher created
exactly 16 queue cards with zero refresh, supersede, resolve or catalogue
write. Independent production readback on 6 October found those exact 16 offer
IDs, all `PENDING`, identity-review, source-missing and review-only, all bound
to run `37370980156`. It compared all 950 catalogue rows with the sealed
pre-publication baseline and found every commercial, identity, URL and
freshness field unchanged. Products, variants, mappings, offers and price
history counts remained exactly `1337/3632/3758/3758/27666` before and after.
This closes the queue-publication coupling incident. It does not close the
older partial 10 Reps control plan or advance the natural `0/3` observation
counter; those remain separate stabilization work.

**6 October partial-plan recovery â€” shared fix, live verified:** the initial
repeatable-read production preflight of parent
`f945e4f1-00d2-462e-9646-5acb878469a8` proves the exact incident state rather
than inferring it from the failed workflow. The parent is `PARTIALLY_APPLIED`;
children `0..11` are `APPLIED` with 12 successful apply runs, 591 consumed row
approvals and 12 ready recovery manifests; child `12` is one expired,
unconsumed `APPROVED` boundary; children `13..18` remain `PLANNED`. There are no
failed/started runs, recovery approvals or recovery audit rows. Catalogue counts
remain `1337/3632/3758/3758/27666`.

The common correction extends the existing
`close_expired_retailer_offer_sync_approval(jsonb)` path. It accepts only a
complete applied prefix followed by exactly one expired approved child and a
planned suffix, verifies the successful run, row-approval and ready-recovery
evidence for every preserved child, then closes the active approval and marks
only the unexecuted suffix plus parent `SUPERSEDED`. It adds no retailer name or
ID condition, importer, approval path, executor or business-table writer. The
exact `12 + 1 + 6` regression preserves all 591 row approvals and expects only
nine control writes with zero catalogue/history writes. Focused tests and both
local quality gates pass. A production-schema rehearsal selected only migration
`20261006120000`, compiled successfully against ledger 224, proved unchanged
catalogue counts and rolled back completely. The earlier ordinary run
`37357956664` already proves all 934 safe operations, so it must not be repeated
merely for evidence. PR `#230` merged as `bba6bf3`; the one common migration was
then applied successfully. The production ledger is now 225 with fingerprint
`4981529d078bc0c4dc5d0597b3a6327f44270e76f4cca1a93483abe4c950cf9f`,
all five catalogue counts remained unchanged. PR `#231` then synchronized the
repository to the exact ledger-225 contract as merge commit `8dca00b`; project,
quick, full and CI gates passed.

One guarded workflow run `37426502233` took its own fresh read-only preflight
and closed the exact suffix once, with no retry. It preserved all 12 applied
children and 591 row approvals, marked only the seven unexecuted children and
the parent `SUPERSEDED`, and reported exactly nine control writes, zero business
writes and zero price-history writes. An independent repeatable-read readback
then found exactly `12 APPLIED + 7 SUPERSEDED`, 12 apply runs, 591 row
approvals, 13 batch approvals and 12 recovery manifests. Catalogue counts were
still exactly `1337/3632/3758/3758/27666`, and the read-only transaction was
rolled back. The partial-plan blocker is therefore closed without replaying the
already-proved 934 operations. The next gate is a fresh exact Review Queue
exception inventory, followed by shared guarded Review Queue execution and
status-monitoring completion.
Evidence:
[`evidence/RA-STAB-01-PARTIAL-PLAN-RECOVERY-PREPARATION-2026-10-06.json`](evidence/RA-STAB-01-PARTIAL-PLAN-RECOVERY-PREPARATION-2026-10-06.json).

**6 October exact Review Queue inventory â€” live verified:** a fresh independent
production transaction ran at repeatable-read, read-only isolation and rolled
back. It found exactly the current 14 Fit House stock-change cards and 16
10 Reps source-missing identity cards, all `PENDING`, with no active execution
request for either set and no owner decision recorded since midnight UTC. The
Fit House offer IDs are `697, 735, 921, 944, 951, 953, 954, 963, 972, 983,
1859, 1904, 1938, 1982`. The 10 Reps offer IDs are `2853, 2854, 2855, 2856,
2857, 2858, 2859, 2896, 2897, 2898, 2913, 2914, 3384, 3388, 3496, 3627`.
The 10 Reps rows remain intentionally review-only: their source is missing, so
there is no safe commercial operation to execute. This proves the exact
publication scope; it does not authorize or simulate a decision. The next gate
is to extend the one existing guarded Review Queue execution path while keeping
identity conflicts non-executable and avoiding a retailer branch in shared
core. Evidence:
[`evidence/RA-STAB-01-CURRENT-REVIEW-QUEUE-INVENTORY-2026-10-06.json`](evidence/RA-STAB-01-CURRENT-REVIEW-QUEUE-INVENTORY-2026-10-06.json).

**6 October shared Review Queue execution registry â€” merged and live-idle
verified:** the existing app adapter, queue worker and shared retailer worker now
consume one typed configuration registry instead of maintaining separate
execution allowlists. The existing eBay and Fit House behavior remains
registered, and 10 Reps joins the same shared protected worker for
`UPDATE_STOCK` only: one exact owner-approved stock decision plus 19 unchanged
freshness confirmations. It uses the existing 10 Reps feed profile, validator,
approver, executor, postflight and atomic mixed-batch path. No runtime,
importer, approval path, executor, RPC or catalogue writer was added.

The current 16 10 Reps `MANUAL_REVIEW_IDENTITY/SOURCE_MISSING` rows remain
default-deny and cannot be executed. Price, combined price/stock and identity
operations are not enabled for 10 Reps. A queue run also executes at most one
shared retailer profile, leaving a different profile queued for the next run;
this prevents the existing process-bound engine configuration from crossing
between Fit House and 10 Reps. Focused regressions execute the same guarded
stock-decision contract for both profiles and cover mixed-profile deferral.
Admin tests, TypeScript, quick/full gates and the production build passed.
PR `#233` merged as `907fdbab`; its full Quality Gate, Project Guardian,
GitGuardian and Vercel checks were green. One ordinary guarded worker dispatch,
run `37430887924`, loaded that exact merge, passed its seven focused runtime
tests and completed with `processed=0`, `failed=0` and `database_writes=0`.
Artifact `11396254362` has SHA-256
`31210eeb840c261c3d71fe9ebf749847a6a921c316e097b4c1bd1c1ac53e55c8`.
This proves the shared registry is deployed and safely idle; it does not pretend
that a 10 Reps commercial change occurred. A live 10 Reps write must wait for a
genuine fresh owner-approved `UPDATE_STOCK` row and must not be manufactured for
proof.
Evidence:
[`evidence/RA-STAB-01-SHARED-REVIEW-EXECUTION-REGISTRY-PREPARATION-2026-10-06.json`](evidence/RA-STAB-01-SHARED-REVIEW-EXECUTION-REGISTRY-PREPARATION-2026-10-06.json).

**6 October Review Queue monitoring status â€” merged and live verified, natural
schedule readback pending:** production run `37430887924` exposed the next common monitoring
defect. The owner-decision audit correctly found 33 items needing attention and
the worker remained healthy with zero writes, but the audit used exit code `2`,
so GitHub displayed a red error annotation for a non-failure. The existing audit
and existing five-minute queue schedule now use three explicit states:
`SUCCESS`, `WAITING_FOR_DECISION` and `FAILED_SYSTEM`. Waiting/review debt exits
normally; only a defined system-integrity failure exits red and prevents the
worker from running. The same workflow publishes the counts in its GitHub
summary. No second monitor, schedule, executor or write path was added. Focused
regressions plus the quick and full Quality Gates passed. PR `#234` merged as
`b52af90b`; Quality Gate, Project Guardian, GitGuardian and Vercel were green.
Live run `37432645097` then reported `WAITING_FOR_DECISION`, 377 pending owner
decisions, 33 review-attention findings, zero system failures, zero processed
requests and zero database writes. The audit step and entire job were green,
with no false error annotation. Artifact `11397791609` has SHA-256
`9c606065f6f978efaa2e81b7673f0ec7ffa4cb3fafd4e39d48015cbc8df61c67`.
This proves the production classification and fail-closed worker handoff. A
later natural scheduled run on the merge remains the final schedule readback;
it does not block work on the next retailer. Evidence:
[`evidence/RA-STAB-01-REVIEW-MONITORING-STATUS-PREPARATION-2026-10-06.json`](evidence/RA-STAB-01-REVIEW-MONITORING-STATUS-PREPARATION-2026-10-06.json).

**6 October Whey Okay guarded Review Queue execution and shared selection
cleanup â€” merged and live-idle verified:** Whey Okay now joins the same
closed execution registry and the same shared retailer worker for
`UPDATE_STOCK` only. The worker selects the retailer engine from one validated
module path in the registry and requires one common interface; it contains no
Whey Okay, Fit House or 10 Reps name/ID branch. The existing Whey Okay reader,
589-row manifest, validator, partial control registration, approver, executor
and postflight remain authoritative. No importer, approval path, executor, RPC,
schedule or catalogue writer was added.

The formerly Fit House-local selection of one stock-only decision plus 19
unchanged in-stock freshness confirmations is now one shared module used by
both existing engines. Price, combined price/stock, identity and source-missing
Whey Okay rows remain review-only/default-deny. Fresh source, immutable review
fingerprints, exact database before-state, role separation, postflight and
idempotency remain mandatory; stale evidence stops before registration. The
focused registry/selection/worker suite passes `5/5`, and the complete admin
plus Whey Okay suites pass `80/80`. Project Guardian before and after the
documentation change, the quick gate and the full gate all pass with zero
production/control writes during preparation. PR `#236` merged as `c4c680da`
after full Quality Gate, Project Guardian, GitGuardian and Vercel passed.

One production worker dispatch, run `37435625993`, checked that exact merge,
passed all `7/7` focused runtime tests and completed green. Monitoring reported
`WAITING_FOR_DECISION`, 377 pending owner decisions, 33 review-attention items
and zero system failures. The queue processed zero requests and made zero
database writes because no fresh eligible request existed. Artifact
`11398886676` has SHA-256
`0518d42e9a216d544778f67a29956a23056ff04a3288721f01caa17b65be115d`.
This proves deployment and safe idle behavior, not a Whey Okay commercial
write. A genuine fresh owner-approved `UPDATE_STOCK` request remains required
before commercial execution can be claimed; none will be manufactured for
proof. Evidence:
[`evidence/RA-STAB-01-WHEY-OKAY-REVIEW-EXECUTION-PREPARATION-2026-10-06.json`](evidence/RA-STAB-01-WHEY-OKAY-REVIEW-EXECUTION-PREPARATION-2026-10-06.json).

**6 October Whey Okay Review Queue publication and shared-core cleanup â€” merged
and live verified:** the existing Whey Okay workflow now has the
same `review-only` publication route as the shared Fit House/10 Reps workflow.
It performs a fresh ordinary dry-run, captures the existing read-only database
baseline, seals the classification plus immutable Whey preflight and sends the
result through the existing shared reconciliation and protected publication
RPC. This mode does not register or execute a catalogue plan. The ordinary
schedule uses the same bound publication after its existing guarded apply.

This was not implemented as a third branch in shared core. Retailer source-file,
partition and review-card differences now live in one closed profile module.
The prior Fit House-versus-10 Reps branches were removed from the shared source,
and workflow identity is profile data rather than a Fit House constant. The
Whey profile requires the exact 589-row partition, currently represented by
579 executable `VERIFY_NO_CHANGE` rows plus ten
`SOURCE_VARIANT_MISSING` review rows. Those ten become read-only identity cards;
they cannot become stock, price or identity writes. A changed count above the
current ten-row boundary, an overlap, a missing artifact, hash/commit/source
drift, stale evidence or any preflight write fails before publication.

Focused Fit House, 10 Reps, Whey, router and workflow regressions pass `65/65`,
including immutable-artifact tampering and a source scan proving no retailer
key branch remains in shared core. Project Guardian before the change, the
quick gate (`544` passed, three artifact-bound skips), the full gate, production
build and `git diff --check` all pass. PR `#238` merged as `ea217795` after full
Quality Gate `37448030302`, Project Guardian `37448030593`, GitGuardian and
Vercel passed.

The exact merged `review-only` run `37448387527` then reproduced the fresh
partition `589 = 579 VERIFY_NO_CHANGE + 10 SOURCE_VARIANT_MISSING + 0 blocked`.
Catalogue apply, apply postflight and apply idempotency were all skipped. The
existing protected publisher created exactly ten cards and performed no
refresh, supersede or source resolution. The cards are for offers `16, 1506,
1507, 1508, 1509, 1510, 1511, 1512, 1568, 1584`. Artifact `11403839254` has
SHA-256 `b84953fab528ff12c9b0dd5eeb9b4b5eaa4e625eb7fddee74fd0a1b66f1ef6db`;
queue artifact `11403424148` has SHA-256
`36b86e9fc3e1b508e831bb0fd0f929d80e47e162fa494b8667535352c7d7d586`.

An independent production read at `2026-10-06T10:18:44.674Z` found those exact
ten rows, all `PENDING`, identity/source-missing and `KEEP_UNCHANGED`, with zero
execution requests. Every current commercial and canonical identity field
matched the sealed before-state. Catalogue counts remained exactly
`1337/3632/3758/3758/27666` for products, variants, mappings, offers and price
history. The publisher transaction made 21 Review Queue/audit writes for ten
new cards, but zero catalogue or retailer-control writes. This closes fresh
Whey Okay Review Queue publication; a later commercial execution still requires
a genuine owner-approved executable stock decision and will not be fabricated
for proof. Evidence:
[`evidence/RA-STAB-01-WHEY-OKAY-REVIEW-PUBLICATION-PREPARATION-2026-10-06.json`](evidence/RA-STAB-01-WHEY-OKAY-REVIEW-PUBLICATION-PREPARATION-2026-10-06.json).

**6 October Fit House classifier-coverage correction and Review Queue
publication â€” merged and live verified:** scheduled run `37442830504` produced
valid fresh evidence for the exact ordinary partition `286 = 272 executable +
14 review + 0 blocked`, but the shared source binder incorrectly required the
classifier itself to contain only the 272 executable rows. Fit House correctly
classifies the complete 286-row scope because its 14 review rows are genuine
stock changes; 10 Reps correctly classifies only its 934 executable rows because
its 16 source-missing rows are quarantined before classification.

The correction does not add a Fit House branch to shared core. Classifier
coverage is now closed retailer-profile data: `full-partition` for Fit House and
`executable-only` for 10 Reps. The validator derives the expected IDs and count
from that contract and, for a full partition, also binds the classifier changed
IDs to the exact review IDs. The incident regression uses the production shape
and proves that omitting even one of the 286 approved IDs fails closed. The
previously failed run artifact now seals successfully without changing its
source bytes.

Focused publication tests pass `26/26`; quick gate passes `544` with the three
expected artifact-bound skips; full gate, production build, Project Guardian
before/after and `git diff --check` pass. PR `#240` merged commit `b1566fd` as
`cc4131a` after Quality Gate `37450521796`, Vercel and GitGuardian passed. The
post-merge Quality Gate `37450827077` also passed.

Exact merged `review-only` run `37450876753` then reproduced 272 safe
confirmations and the same 14 stock-review rows. Catalogue apply, apply
postflight and apply idempotency were skipped. The protected publisher refreshed
13 pending cards and preserved one matching approved card immutably; it made 27
queue/audit transaction writes and zero catalogue writes. Source artifact
`11407072137` has SHA-256
`1ece5f31020be305c8c64754e7677b0d26def3576a2fec1b7b740a172dc95763`;
queue artifact `11406537671` has SHA-256
`324cec2eaeb7d69e23293fc80e03cb6c8f8f4e20ce7614c363537e5618595fea`.

An independent read-only production check at `2026-10-06T10:41:21.525Z`
found the exact 14 active Fit House cards for offers `697, 735, 921, 944, 951,
953, 954, 963, 972, 983, 1859, 1904, 1938, 1982`. Thirteen are pending with
fresh run evidence. Review `1121` / offer `1982` remains approved with its
immutable decision evidence; it has no execution request and was not silently
executed. All current commercial and identity fields still equal the published
before-state. Catalogue counts remain `1337/3632/3758/3758/27666`, proving zero
catalogue change. The separate owner execution confirmation remains required
for offer `1982`; no request will be manufactured for proof. RA-STAB-01 remains
`IN_PROGRESS` pending the next ordinary schedule/watchdog observation. Evidence:
[`evidence/RA-STAB-01-FIT-HOUSE-REVIEW-PUBLICATION-LIVE-READBACK-2026-10-06.json`](evidence/RA-STAB-01-FIT-HOUSE-REVIEW-PUBLICATION-LIVE-READBACK-2026-10-06.json).

**6 October exact Review Queue watchdog baselines â€” merged and live
verified:** the shared watchdog configuration now binds the owner-approved Fit
House 14-row and 10 Reps 16-row review scopes to their exact offer IDs and the
canonical decision-evidence SHA. This is configuration data consumed by the
existing common monitored-backlog mechanism; no retailer branch, writer,
workflow, approval path or executor was added. A common regression proves the
exact scopes classify within baseline and substitution of even one offer fails
closed with `REVIEW_SCOPE_DRIFT`. Infrastructure, ordinary-run, write and
postflight failures remain unsuppressed.

PR `#242` merged as `13e9abf` after Quality Gate `37453727301`, Vercel and
GitGuardian passed; post-merge Quality Gate `37454059471` also passed. Full gate,
production build, quick gate (`544` pass and three expected artifact-bound
skips), all 46 catalog-health tests, Project Guardian and `git diff --check`
pass.

Read-only production watchdog `37454182407` on that exact merge made zero
database writes. 10 Reps now reports `PASS_WITH_REVIEW` with exactly 16 review
and 16 stale rows, no failures and `WITHIN_BASELINE`. Fit House retains only the
real `LATEST_ORDINARY_ATTEMPT_INCOMPLETE` from scheduled run `37442830504`; its
exact 14 review/stale rows produce no backlog growth. The global watchdog remains
red for four genuine retailer failures, proving the change did not make real
errors green. Artifact `11409260342` has SHA-256
`9dca3563b2a6e368ba51022c53fe2f541d95aa4de52ebc16c1b6c7a33f6e181e`.
This manual observation does not increment the ordinary counter; RA-STAB-01
remains `IN_PROGRESS` at `0/3` pending the next natural schedule. Evidence:
[`evidence/RA-STAB-01-WATCHDOG-APPROVED-REVIEW-BASELINES-LIVE-READBACK-2026-10-06.json`](evidence/RA-STAB-01-WATCHDOG-APPROVED-REVIEW-BASELINES-LIVE-READBACK-2026-10-06.json).

**6 October shared owner-decision bridge â€” merged and production migration live
verified:** the failed execution of approved Fit House review `1121` / offer
`1982` was traced to a contract gap, not bad source data. The ordinary generic
limits accepted the proposed one-row stock change, but the legacy Fit House
stable-OOS validator could not see the immutable Review Queue approval and
failed closed with `RSBI_GUARDRAIL_EXCEEDED`; catalogue writes remained zero.

The correction is one retailer-neutral owner-decision contract used by the
existing shared worker, Fit House engine and Whey Okay engine. It binds the
exact request, review, approval audit event, retailer, operation, fingerprints,
actor, timestamps, expiry, one changed stock row and nineteen unchanged
confirmations before delegating to the existing generic database validator.
It adds no importer, approval path, executor, direct database writer, retailer
ID branch or offer exception. Ordinary non-review requests retain their current
validators unchanged.

PR `#248` merged commit `ac4e888` as `6cf64e3` after full Quality Gate,
Project Guardian, baseline, Vercel and GitGuardian checks passed. The separately
owner-authorized migration
`20261006170000_add_automation_review_owner_decision_validation.sql` was first
rehearsed with rollback and then applied alone. Production advanced to ledger
`226`, fingerprint
`28ac0182d477dec9b85ffa3aea4a777d11715a0c52cd9ca9ba2d4fe6d76c030c`.
All catalogue counts remained exactly `1337/3632/3758/3758/28213`.

The read-only postflight confirms the helper exists, the ordinary route remains,
and only `retailer_catalogue_production_validator` has execute permission;
public, anon, authenticated, service role, approver and executor are denied.
Review `1121` remains approved and unexecuted, and its failed request remains at
zero database writes. No queue run, retry, replay or offer change occurred.
RA-STAB-01 remains `IN_PROGRESS` at `0/3`. The remaining sequence is one fresh
approved stock request, exact postflight/idempotency, then ordinary observation.
Evidence:
[`evidence/RA-STAB-01-OWNER-DECISION-BRIDGE-PREPARATION-2026-10-06.json`](evidence/RA-STAB-01-OWNER-DECISION-BRIDGE-PREPARATION-2026-10-06.json).

**6 October owner-decision postflight finalization incident:** exact request
`976f67b4-c06c-4f73-a3c6-48ca63f45dfd` in run `37492690030` executed its
bounded `1 + 19` scope and passed database postflight. Offer `1982` is already
`in_stock=false`; price, shipping, total, URL and mapping are unchanged. The
subsequent idempotency rebuild failed before source fetch because the legacy
Fit House stable-OOS state guard saw the newly approved OOS row without the
applied decision context. This is a finalization/control-status defect, not an
apply failure, and the request must not be retried.

The prepared correction is retailer-neutral: the shared worker seals the exact
applied stock transition into fresh-source idempotency, persists successful
postflight before that check, and retains pessimistic writes in failed batch
reports. The existing queue workflow has a mutually exclusive recovery mode;
it downloads the original artifact, repeats database postflight and
fresh-source idempotency, and only then calls a control-only, non-replay RPC.
It creates no importer, executor, approval path or catalogue writer and adds no
retailer ID branch to shared core. Owner-authorized migration
`20261006190000_add_automation_review_verified_postflight_recovery.sql` was
applied with production ledger `227`, fingerprint
`89b59678999d7d564a5a9a304e0307f8771a82b86afd8a95ce378eb3ea3f461e`
and zero catalogue-count change. Local focused tests, repository quick/full
gates and PR 250 required CI pass. The exact disposable-PostgreSQL
recovery regression passes in run `37497626481` (job `112386140281`); the full
integration suite remains red only on pre-existing Predators Gear, nutrition
and stale expired-close evidence tests.

The single authorized live recovery run `37501471469` then failed closed before
the control RPC on `Fit House protected-offer stable OOS baseline drift`. It
made no catalogue or control write and was not retried. The first stable-OOS
guard had the sealed transition, but a second existing Fit House reconciliation
guard still used the old count. The follow-up correction passes the same bounded
zero-or-one allowance through both existing guards, adds no offer ID exception
and closes migration `20261006190000` in the repository selector at ledger
`227`.

The owner-authorized second and final recovery run `37503672017` on merge
`66639cfd` passed the original artifact binding, repeated database postflight
and fresh-source idempotency. It returned `control_status=EXECUTED`,
`catalogue_writes=0`, exact offer `1982`, 19 freshness confirmations, one
historical stock delta and zero price, shipping, total, URL, mapping or price
history delta. The request and review are now `EXECUTED`; no further recovery
is needed or authorized. The workflow's final read-only audit alone failed on
`EXECUTED_EVIDENCE_INCOMPLETE`: it required ordinary `expected_deltas` and did
not yet recognize the sealed `VERIFIED_POSTFLIGHT_RECOVERY` event. The pending
reporting-only correction accepts that event only when its postflight hash,
executed offer, actual deltas, database-write evidence and idempotency result
match the recovered request. It performs no write. Focused, quick and full
quality gates passed. A fresh production read-only audit at
`2026-10-06T17:35:54.242Z` then returned `PASS_WITH_REVIEW` /
`WAITING_FOR_DECISION`, with `403` pending owner decisions, `33`
review-attention findings and `0` system failures. Review `1121` and request
`976f67b4-c06c-4f73-a3c6-48ca63f45dfd` are `EXECUTED` and have no audit
anomaly. This closes the false reporting failure without another recovery.
RA-STAB-01 remains `IN_PROGRESS` at `0/3` ordinary intervals. Evidence:
[`evidence/RA-STAB-01-REVIEW-POSTFLIGHT-FINALIZATION-PREPARATION-2026-10-06.json`](evidence/RA-STAB-01-REVIEW-POSTFLIGHT-FINALIZATION-PREPARATION-2026-10-06.json).

**7 October natural watchdog and review-backed waiting classification â€” shared
correction live-verified:** scheduled watchdog `37578070655` ran on merge `cf7cae8`
after the zero-step orphaned read-only run `37510180895` was cancelled to release
the watchdog concurrency group. It made zero database writes and truthfully kept
Fit House red because its latest ordinary shared run `37442830504` is incomplete.
10 Reps is `PASS_WITH_REVIEW` on that same run and Whey Okay retains a complete
ordinary success. The watchdog also exposed three backlog-growth failures:
Jon's `5/5`, 6 Pack `14/14` and eBay `68` stale offers covered by `79` review
rows. Production readback proves eBay has all `79` active Review Queue rows and
its same ordinary run completed the queue-publication job. Jon's and 6 Pack
have no active rows for those scopes, so they remain system failures rather
than being relabelled as owner waiting.

The shared correction adds explicit `SUCCESS`, `WAITING_FOR_DECISION` and
`FAILED_SYSTEM` watchdog status. Backlog outside the frozen baseline becomes
waiting only when stale and review ID evidence is complete and unique, every
stale offer is covered, the same ordinary workflow run successfully published
that retailer's Review Queue rows, and no unexpected failure is present.
Missing publication, incomplete evidence, an uncovered stale offer,
infrastructure failure or write evidence remains red. No ceiling, allowed-ID
list, retailer branch, monitor, schedule, credential or write path was added.
Focused, quick and full tests passed. PR `#253` merged as `14db78b`; its required
CI passed. Read-only watchdog `37581684482` then verified the contract with zero
database writes: eBay became `PASS_WITH_REVIEW` with
`REVIEW_BACKED_BACKLOG_OUTSIDE_BASELINE`, while Fit House, Jon's and 6 Pack
remained red for their real unresolved conditions. The run's overall
`FAILED_SYSTEM` result is therefore expected and fail-closed, not a failed
deployment. This does not advance the `0/3` ordinary interval counter. Evidence:
[`evidence/RA-STAB-01-WATCHDOG-REVIEW-BACKED-WAITING-PREPARATION-2026-10-07.json`](evidence/RA-STAB-01-WATCHDOG-REVIEW-BACKED-WAITING-PREPARATION-2026-10-07.json).

**7 October Jon's and 6 Pack durable Review Queue publication â€” shared
extension prepared:** production evidence shows Jon's ordinary run `37457004820`
partitioned `506` offers into `501` executable and `5` source-missing review
rows, while 6 Pack run `37448175548` partitioned `506` into `492` executable
and `14` review rows. Neither retailer had active Review Queue rows, so the
watchdog correctly kept both red. The existing shared publisher now accepts
profile-defined source envelopes and card semantics without retailer branches
in shared core. Each workflow seals its pre-execution classification before
apply and publishes only through the existing guarded reconciliation RPC.
Jon's rows are identity-review-only. 6 Pack source-missing rows are identity
review and its price/mass-OOS rows are policy-review-only. Neither retailer is
added to the execution-adapter registry, so these cards cannot execute catalogue
changes. No queue, publisher, executor, credential or direct database path was
added. Focused `77/77`, quick `547` and full quality gates passed. PR `#255`
passed Quality Gate run `37587513945`, Project Guardian run `37587514008`,
Vercel and GitGuardian, then merged as `64c29f6`. Only the next natural schedule
readbacks remain; no retailer workflow was manually dispatched. This does not
advance the `0/3` ordinary interval counter. Evidence:
[`evidence/RA-STAB-01-JONS-SIX-PACK-QUEUE-PUBLICATION-PREPARATION-2026-10-07.json`](evidence/RA-STAB-01-JONS-SIX-PACK-QUEUE-PUBLICATION-PREPARATION-2026-10-07.json).

**7 October Review Queue work dashboard â€” shared UX preparation:** the existing
authenticated Review Queue now separates exact owner work from technical and
system-owned rows. It adds owner decision, approved-to-execute, processing,
technical and completed counters; per-retailer progress; a completed-today
count; a one-row work mode; and a compact list mode. Search loads the same
bounded complete queue and searches all statuses before pagination. After a
decision, a same-origin allowlisted return path drops pagination and returns to
the first remaining matching row, while external redirects are rejected.
Advanced filters and bulk actions remain available but collapsed.

This is one retailer-neutral UI/read-only classification change. It adds no
queue, publisher, executor, RPC, credential or catalogue write path. Existing
authentication, fingerprint, expiry, stale-state, confirmation, approval and
separate execution guards are unchanged. Focused admin tests pass `57/57`,
TypeScript and changed-file ESLint pass, and quick verification passes `547`
tests (`544` pass, `3` skip); the full production-build gate also passes. PR
`#257` merged as `eb72ca4`; GitHub CI, Vercel production deployment and the
authenticated read-only production dashboard readback all pass. Evidence:
[`evidence/RA-STAB-01-REVIEW-QUEUE-WORK-DASHBOARD-PREPARATION-2026-10-07.json`](evidence/RA-STAB-01-REVIEW-QUEUE-WORK-DASHBOARD-PREPARATION-2026-10-07.json).

**7 October Review Queue remaining-work navigation correction:** owner readback
confirms nine recent recorded decisions, six queued execution requests and three
approvals without an execution request (offers `2689`, `2703`, `2704`). An
`APPROVED` review remains approved while its request waits in `QUEUED`; the old
dashboard therefore returned to already-submitted cards. The shared read model
now reads bounded complete execution state before classification and pagination.
Queued, dispatched and executing requests leave owner work immediately. Changed
request fingerprints are technical attention, and an incomplete read disables
actions. Return redirects and next/previous navigation target the working-card
anchor; sticky counters show today's submissions, completed decisions and
remaining steps. Expired evidence no longer counts as completed owner work.
Focused `59/59`, quick and full verification pass. PR `#259` merged as
`73616f7` after green CI and Vercel production deployment. Authenticated
read-only production check at `12:22:51 UTC` confirms only offers `2703` and
`2704` remain in EXECUTE, while all six queued requests appear in PROCESSING.
Offer `2689`'s previous review expired. Sticky counters and the card anchor are
present. The six requests remain queued, not completed; this UI proof does not
close their execution or the RA-STAB-01 natural intervals.
No queue/executor/RPC, production submission or guard change is added.
Evidence: [remaining-work navigation](evidence/RA-STAB-01-REVIEW-QUEUE-PENDING-NAVIGATION-2026-10-07.json).

**7 October Review Queue current-versus-history search correction:** searching
eBay offer `2703` displayed two visually identical expired cards. Read-only
owner evidence identifies review `1014` from 5 October and its newer generation
`1159` from 7 October. The shared UI now uses one newest, non-superseded review
per retailer offer for ordinary work and search. A clearly labelled checkbox
can include older review generations when history is intentionally needed.
This adds no database query, write path, retailer condition or approval change.
Focused `59/59`, TypeScript, changed-file ESLint, quick/full quality gates and
merged-main CI pass. Authenticated production GET readback on merge `d6ab38c`
returns one result by default and two only with `history=1`; it submitted no
decision or execution. Evidence: [current search](evidence/RA-STAB-01-REVIEW-QUEUE-CURRENT-SEARCH-2026-10-07.json).

**7 October Fit House durable Review Queue state and 6 Pack binding correction â€”
prepared without threshold widening:** natural shared run `37599546370` stopped
Fit House at `110` OOS because the ordinary path counted the five still-OOS
legacy approved offers but did not read the already verified Review Queue
execution for offer `1982`. Review `1121` and request
`976f67b4-c06c-4f73-a3c6-48ca63f45dfd` prove the exact owner-approved
`true -> false` stock transition, database postflight, one stock delta,
idempotency `PASS` and the current OOS state. The existing Fit House guard now
accepts that durable evidence only when review/request fingerprints, operation,
before/after state, postflight, idempotency, executed IDs, deltas and current
offer all agree. An unproved extra OOS still blocks; the baseline remains `104`
and no offer-ID exception is added. A fresh production read-only build passes
with `273` safe rows plus `13` review rows and zero writes.

The same audit found 6 Pack run `37605681359` completed its catalogue refresh
but failed Review Queue publication because the profile used internal key
`six-pack-supplements` as the retailer slug. Production and the existing 6 Pack
connector use `6-pack-supplements`. The profile now keeps its internal key and
postflight profile unchanged while binding publication to the real retailer
slug. The exact incident regression and the combined focused suite pass
`73/73`; quick verification passes `547` tests and the full quality gate passes.
PR `#263` passed CI and merged as `fb4d211f`; post-merge Quality Gate
`37634547821`, Project Guardian `37634547774` and production deployment
`6912251322` passed. No failed artifact was replayed, no queue row was published
and no retailer workflow was manually dispatched. Natural schedule readbacks remain gates; the
ordinary counter stays `0/3`. Evidence:
[`evidence/RA-STAB-01-FIT-HOUSE-DURABLE-REVIEW-SIX-PACK-BINDING-PREPARATION-2026-10-07.json`](evidence/RA-STAB-01-FIT-HOUSE-DURABLE-REVIEW-SIX-PACK-BINDING-PREPARATION-2026-10-07.json).

**7 October Review Queue dispatch truthfulness â€” merged, deployed and live
verified:** the panel
already writes one immutable queued request before optional immediate GitHub
dispatch, and the existing scheduled worker is the only fallback. Production
behavior showed that immediate dispatch is not currently dependable, while the
page promised completion within a few minutes and a transient dispatch error
returned HTTP 503 after the request was already safely queued. The shared route
now records one of four delivery outcomes: immediate, scheduled fallback,
transient fallback or already-existing. The page removes the fixed-time promise,
warns against duplicate clicks, displays request time and provides a refresh
link. Dispatch failure remains server-logged but returns the owner to the real
queued state. No executor, queue, credential path, adapter, approval rule or
catalogue write changes. Focused admin tests pass `60/60`; quick and full
quality gates, the production build, Project Guardian, TypeScript and
changed-file ESLint pass. PR `#265` merged as `df9bdb50`; post-merge Quality
Gate `37637486837`, Project Guardian `37637487001` and production deployment
`6912768616` passed. Authenticated production GET readback at
`2026-10-07T14:37:18.117Z` returned HTTP 200 for all four delivery messages,
confirmed the fixed-minute promise absent and submitted zero decisions or
executions. The next evidence gate is a real queued request and natural worker
pickup; immediate dispatch still depends on the existing server-side token
configuration, not a second executor. Evidence:
[`evidence/RA-STAB-01-REVIEW-QUEUE-DISPATCH-STATUS-PREPARATION-2026-10-07.json`](evidence/RA-STAB-01-REVIEW-QUEUE-DISPATCH-STATUS-PREPARATION-2026-10-07.json).

**7 October Review Queue continuous working-set correction â€” merged, deployed
and live verified:** owner feedback after processing the approved execution bucket found
that the single-card work mode forced a separate `next` navigation for every
offer. Because a submitted offer correctly leaves owner work, the next card was
also labelled `1`, which made real progress look like a restart. The existing
retailer-neutral work view now renders a bounded set of at most ten full cards,
so adjacent offers use ordinary scrolling. Its sticky status says how many
remain, which range is visible and how many execution steps were submitted
today; the view labels and batch navigation no longer describe each card as a
new page-one position. The compact list remains separate.

This changes only presentation and the existing pagination constant. It adds no
queue, executor, scheduler, adapter, approval rule, retailer condition,
credential or catalogue-write path, and it does not weaken authentication,
fingerprint, expiry, stale-state or confirmation checks. A shared regression
proves the work set is capped at ten and a twelfth item remains on the second
bounded page. Focused admin tests pass `60/60`; Project Guardian, quick
verification (`547` tests: `544` pass, `3` skip) and the full production-build
gate pass. A read-only rolled-back
production snapshot at `2026-10-07T14:43:53.758Z` found no approved item waiting
for submission and no active execution request. Today's recorded execution
outcomes were five `EXECUTED` single-offer writes, four fail-closed price-drift
expiries and six fail-closed evidence expiries. None was retried. PR `#267`
merged as `d5d4677`; PR and post-merge Quality Gate and Project Guardian runs
passed, as did production deployment `6915045129` and the production-readonly
deployment `6915081828`. An authenticated GET at
`2026-10-07T16:23:55.489Z` returned HTTP 200 with the remaining count, visible
range, today-progress and non-restart explanation, and rendered exactly ten
bounded work cards. It submitted zero decisions and zero executions. Evidence:
[`evidence/RA-STAB-01-REVIEW-QUEUE-CONTINUOUS-WORKSET-2026-10-07.json`](evidence/RA-STAB-01-REVIEW-QUEUE-CONTINUOUS-WORKSET-2026-10-07.json).

**7 October Whey Okay capability description correction â€” merged and deployed:**
the shared Review Queue capability matrix still told the owner that Whey Okay's
current dry-run was blocked by an active/conflicting session. Natural scheduled
run `37595708904` contradicts that time-bound text: dry-run, protected apply,
database postflight, fresh-source idempotency and Review Queue publication all
completed successfully. The capability description now states only the durable
contract â€” approved exact-identity freshness uses the ordinary guarded
schedule â€” and no longer embeds transient production state in source code. A
regression requires the durable description and rejects the obsolete blocker
claim. This changes no capability, adapter, operation, workflow, queue,
credential, guard or write path. Focused admin tests pass `60/60`, Project
Guardian passes, quick verification passes `547` tests (`544` pass, `3`
skip), and the full production-build gate passes. PR `#269` merged as
`7c736f9b74b71922d84a9ceb89c9960ebd1271bb`; post-merge Quality Gate run
`37653807405` and Project Guardian run `37653807369` passed, and Vercel
deployment `3UGL5DhYurvp898GTmCAAwz9WGbx` completed successfully. The
authenticated production GET returned HTTP 200 and submitted zero decisions or
executions. It had no matching historic Whey Okay freshness row, so the
row-specific description was not renderable; the evidence records this as an
honest non-applicable live-copy check rather than claiming a rendered string.
This correction earns no ordinary interval credit.
Evidence:
[`evidence/RA-STAB-01-WHEY-CAPABILITY-DESCRIPTION-2026-10-07.json`](evidence/RA-STAB-01-WHEY-CAPABILITY-DESCRIPTION-2026-10-07.json).

**8 October KIOR child-approval timeout â€” shared diagnostic and control-only
recovery live verified:** scheduled run `37639033936` read a healthy complete
Shopify source and classified all `11/11` approved rows as
`VERIFY_NO_CHANGE`, but its child-approval query timed out after control
registration. It completed zero business writes and zero price-history writes.
Read-only control preflight `37739756503` then proved one exact expired,
unexecuted child: the approval was unconsumed, with zero row approvals and zero
apply runs. The shared engine now classifies this boundary as
`CONTROL_CHILD_APPROVAL_OUTCOME_UNKNOWN` and retains only safe parent/child
recovery identity; there is no KIOR branch and no approval, timeout, executor
or write-path change. The regression, quick/full gates and PR `#271` CI passed,
and the correction merged as `a685a63a`.

After exact owner authorization, run `37741754695` made one control-only close
call. Postflight proves the parent and its sole child are `EXPIRED`, the
approval is closed and unconsumed, and accounting is exactly `3` control
writes, `0` retries, `0` apply runs, `0` business writes and `0` price-history
writes. Catalogue counts remained `1337/3632/3758/3758/28784`. This recovery
does not earn ordinary interval credit; RA-STAB-01 remains `IN_PROGRESS` at
`0/3`. The next gate is a later natural KIOR schedule followed by a later
correlating read-only watchdog, not a manual replay. Evidence:
[`evidence/RA-STAB-01-KIOR-CHILD-APPROVAL-RECOVERY-2026-10-08.json`](evidence/RA-STAB-01-KIOR-CHILD-APPROVAL-RECOVERY-2026-10-08.json).

Docker run `37421724769` now proves the existing expired-close regression and
the new exact `12 + 1 + 6` fixture pass against disposable PostgreSQL. The
monolithic integration job remains red only for the same two unrelated
Predators Gear and nutrition failures already present on main run
`37331353245`; neither failure is in the RA-STAB-01 path or changed here.

**8 October owner-requested manual runtime verification and shared stable-OOS
alignment Ã¢â‚¬â€ shared correction deployed, fresh run pending:** sequential guarded
ordinary-path runs used the current workflows without replaying an old plan.
KIOR run `37747565164` passed: all `11/11` approved rows were executed as
freshness-only confirmations; postflight records zero price, stock, shipping,
total, URL, mapping and price-history changes and `11` freshness updates.

6 Pack run `37748035569` passed end-to-end. Its `506` offers split into `492`
safe confirmations and `14` Review Queue rows; postflight records zero
commercial or stock changes and `492` freshness updates. The repaired shared
queue-publication job then created exactly `14` cards, with zero catalogue
writes. This proves the previously failing 6 Pack publication path. These are
manual checks and do not increment the ordinary observation counter.

Fit House run `37747849842` stopped before registration or apply, with zero
database, business and control writes. The storefront capture was healthy, but
the old Fit-House-only database route rejected a `46`-row no-change batch with
zero new OOS rows because it still expected an obsolete exact OOS baseline.
The common classifier already handles this correctly: a historical OOS ratio
does not by itself constitute a new stock incident. The prepared migration
`20261008100000_align_shared_stable_oos_validation.sql` moves ordinary Fit
House traffic back to the shared validator and makes the database rule agree:
the total-OOS-ratio guard applies only when a batch introduces a new OOS row.
The new-OOS count, OOS-increase, source, identity, price, approval and all
other guards are unchanged. It adds no importer, executor, approval route,
catalogue writer or new retailer branch; the dormant legacy validator is not
deleted in this stabilization step. The first exact preflight rolled back on a
false post-check and made no persistent change. PR `#275` corrected only that
post-check. After a passing rollback rehearsal, the owner-authorized migration
with SHA-256 `500a02c99919a540e0d34485b94828f255de3e24fc9e78de9f59d94e19d36085`
was applied alone. Production is now ledger `228`, fingerprint
`c8ed22c12cd4b660703080589084fed25a7d2c14038999a65d6793b085ec9037`;
all five catalogue counts remained `1337/3632/3758/3758/28784`. The next gate
is the one authorized fresh Fit House run without retry or replay. Evidence:
[`evidence/RA-STAB-01-MANUAL-RUNTIME-AND-SHARED-OOS-PREPARATION-2026-10-08.json`](evidence/RA-STAB-01-MANUAL-RUNTIME-AND-SHARED-OOS-PREPARATION-2026-10-08.json).

**8 October fresh Fit House post-deployment run â€” stable-OOS fixed, concurrent
writer gap isolated:** owner-authorized run `37764996832` proved the deployed
shared validator correction: all six read-only batches passed, yielding `273`
safe confirmations and `13` Review Queue rows. The queue reconciliation
refreshed those `13` cards and wrote no catalogue row. The first apply child
then failed closed with `RSBI_EXPECTED_DELTA_MISMATCH`; its transaction rolled
back completely. Production readback found no apply run, no catalogue or
price-history change, one unconsumed expiring batch approval and unchanged
catalogue counts `1337/3632/3758/3758/28784`. No retry or replay was made.

The exact cause is cross-retailer concurrency, not Fit House data. Scheduled
6 Pack run `37763759985` was committing approved offer writes during the same
68-second Fit House transaction. 6 Pack calls the common approved import
executor directly, outside the mixed-batch wrapper that owns the existing
global write lock. The migration
`20261008120000_serialize_all_approved_offer_writes.sql` moves that same lock
into the common approved executor. This serializes both direct and mixed-batch
writes without a retailer branch, new executor, importer, approval path or
catalogue write in the migration. Its SHA-256 is
`dc06b5abce598ebca33d1d72544cd87b6bebf21a7c4cf9eb5adf35f55174a3cb`.
PR `#277` passed full CI and merged as `917fa2dfeb9a15e88884820bb4c5ec13fabd27e8`.
The exact migration then passed a rollback rehearsal and was committed alone.
Production is now ledger `229`, fingerprint
`a93a1fcb7a078cc5ce89a1d134696b6a738f3fd2e7e8c92df0a72969f615dfbc`;
catalogue counts remained `1337/3632/3758/3758/28784`. The next gate is merging
the matching production-ledger binding, expiry-safe control-only closure of the
failed Fit House plan if still open, and the one authorized fresh Fit House run
without retry or replay.
RA-STAB-01 remains `IN_PROGRESS` at `0/3` natural intervals.

The production-ledger binding passed full CI in PR `#278` and merged as
`c6a78b99e5697f951327b529edefc8f55ad58ba8`. Control-only run `37770502407`
then closed exact expired Fit House parent
`574512db-c472-42e5-a9ee-15b74364f8a0` and all six unexecuted children with
zero apply runs, retries, business writes or price-history writes. Fresh run
`37770776303` subsequently passed end-to-end: `273/286` rows executed as safe
freshness confirmations, `13` remained review-only, and zero rows were blocked.
Postflight recorded zero price, stock, shipping, delivered-total, URL, mapping
or effective price-history changes and `273` freshness updates; the fresh
idempotency check passed. Queue reconciliation refreshed the same `13` cards
with zero catalogue writes. No retry or replay occurred. This manual run proves
the repaired path but does not increment the `0/3` natural-interval observation
counter; the next gate is three ordinary scheduled intervals with correlating
read-only watchdog evidence.

**8 October sequential manual path validation and shared partition correction:**
read-only watchdog `37779570754` inspected all 12 retailers with zero database
writes and no global failure. The six healthy or intentionally monitored paths
were left alone. One manual KIOR run `37781359538` then passed end-to-end with
`11/11` freshness-only confirmations, zero commercial change and passing
idempotency. 10 Reps run `37781824504` failed closed before the database because
its protected CSV feed timed out; the public storefront being available does
not prove that feed. Whey Okay run `37782235972` stopped at startup on an
existing control/session conflict. Simply Supplements run `37782531399`
completed a healthy `119 safe + 1 review` classification but refused to create
an equivalent active control plan. All three failures made zero new database,
business or control writes, and none was retried.

Exact read-only Simply preflight `37784294670` found parent
`a02c4e0f-97ca-4f08-b3e8-8287351fdb39` with three unexecuted children,
zero apply runs and zero business or price-history writes. It is
`READY_TO_CLOSE`, but no close was performed; that remains a separately
authorized control-only action. Whey Okay still requires read-only discovery of
its exact blocking identity, and 10 Reps waits for its protected feed.

Jon's scheduled run `37771317361` exposed a shared contract defect: a sixth
valid no-write review row made the full `500 safe + 6 review = 506` partition
fail only because the publication profile carried a historical maximum of five.
The prepared correction removes that historical count from runtime decisions
and applies one exact invariant to Standard, Whey and Jon's profiles:
`executable + review = approved mappings`, with zero blocked rows and zero
catalogue writes from review publication. It adds no retailer branch, importer,
approval path, executor or writer. The regression reproduces the observed
`500 + 6` partition; focused tests pass `30/30`, neighboring refresh tests pass
`55/55`, and the quick quality gate passes. The next gate is the full quality
gate, merge, and one fresh Jon's run without retry or replay. Manual checks do
not advance the ordinary counter, which remains `0/3`. Evidence:
[`evidence/RA-STAB-01-MANUAL-PATH-VALIDATION-2026-10-08.json`](evidence/RA-STAB-01-MANUAL-PATH-VALIDATION-2026-10-08.json).

PR `#280` passed full CI and merged the shared correction as `03bbf563`.
Exactly one fresh Jon's run `37785913168` then passed end-to-end without retry
or replay. The full `506`-offer scope partitioned into `500` executable rows and
`6` review-only rows with zero blocked rows. Execution completed `495`
unchanged confirmations and `5` source-proven stock updates; postflight found
zero price, shipping, delivered-total, URL, mapping or effective price-history
change, and fresh idempotency passed. Queue reconciliation created the six
current cards, superseded five older cards and made zero catalogue writes.
This proves the common partition correction in production. Code is now frozen;
manual evidence still does not advance the `0/3` natural counter. The remaining
pre-observation blockers are the exact stale-control recovery for Simply and
Whey and availability of the protected 10 Reps feed.

The separately authorized Simply Supplements control-only recovery then ran
once as `37788944248`. It expired exact parent
`a02c4e0f-97ca-4f08-b3e8-8287351fdb39` and its three unexecuted children with
one close call, zero apply runs, zero retry or replay, zero business writes and
zero price-history writes. Postflight preserved catalogue counts at
`1337/3632/3758/3758/29577`; the Simply stale-control blocker is closed.

One authorized read-only Whey Okay discovery followed as `37790817618`. It
found exactly one blocking parent,
`73d7ef28-04ae-46b9-8ac2-69792f807546`, in `PARTIALLY_APPLIED` state. Eleven
of its twelve children are already `APPLIED`; one is still `APPROVED`, with no
planned or applying children. Discovery used one read transaction and made
zero close calls, control writes, business writes or price-history writes. No
Whey recovery was authorized or performed. The next bounded Whey step requires
separate exact owner authorization and must preserve the eleven applied
children while closing only the unexecuted boundary. 10 Reps remains paused
until its protected CSV feed is healthy. After those blockers are cleared, one
fresh normal Simply and Whey run without retry or replay can verify both paths;
then code remains frozen for three natural intervals. Manual control work does
not advance the counter, so RA-STAB-01 remains `IN_PROGRESS` at `0/3`.
Evidence: [Simply close and Whey discovery](evidence/RA-STAB-01-SIMPLY-CLOSE-WHEY-DISCOVERY-2026-10-08.json).

The separately authorized Whey control-only recovery then ran exactly once as
`37795892851`. Its fresh preflight revalidated the partial plan before the
write. The existing shared close preserved all `11` already applied children
and their `11` apply runs, superseded only the single expired unexecuted child,
and moved parent `73d7ef28-04ae-46b9-8ac2-69792f807546` to `SUPERSEDED`.
Postflight recorded one close call, three control writes, zero automatic
retries, zero business writes and zero price-history writes. Catalogue counts
remained `1337/3632/3758/3758/29577`; the Fit House, 10 Reps and Review Queue
jobs were skipped. The Whey stale-control blocker is therefore cleared without
re-execution or catalogue mutation. The remaining pre-observation work is to
leave 10 Reps alone until its protected feed is healthy and to verify Simply
and Whey through one fresh normal guarded run each without retry or replay.
This manual control action does not advance the natural counter; RA-STAB-01
remains `IN_PROGRESS` at `0/3`. Evidence: [Whey control close](evidence/RA-STAB-01-WHEY-CONTROL-CLOSE-2026-10-08.json).

One owner-authorized fresh normal Simply Supplements run `37797608023` then
passed after its stale-control recovery. It partitioned `120` mappings into
`119` executed rows and one no-write `SOURCE_VARIANT_MISSING` review row.
Postflight passed: `118` unchanged confirmations, one source-proven price and
delivered-total update, `119` freshness updates, zero stock/shipping/URL/mapping
changes and `price_history +1`; fresh idempotency also passed. This proves the
normal Simply path is healthy. The corresponding one-shot Whey Okay run
`37798277043` failed closed at startup before source capture or any write. A
subsequent one-shot read-only control discovery `37798642443` is `CLEAR`: the
old Whey parent plan is gone and no recoverable retailer-3 parent remains. The
remaining Whey block is therefore the older global startup guard: it reports
only that one or more control counters are non-zero, not which record caused
it. No retry occurred. The next gate is one shared read-only diagnostic of that
existing global guard, with no retailer branch, offer change or retry. RA-STAB-01
remains `IN_PROGRESS` at `0/3`. Evidence: [fresh Simply and Whey runs](evidence/RA-STAB-01-SIMPLY-WHEY-FRESH-RUNS-2026-10-08.json).

PR `#286` then added a shared, validator-only `control-diagnostic` operation
without changing the normal startup decision. One owner-authorized diagnostic
run `37804078924` read the existing state once and made zero database, control,
business, price-history or source-capture writes. It proves that all counters
except `parents` are zero: there is exactly one globally counted active parent,
not an active session, run or approval. The former Whey parent remains absent;
the count does not expose the remaining parent's identity or permit inferring
its retailer/status. The next gate is one bounded read-only parent inventory,
using an existing mechanism or separately reviewed shared capability, before
any closure, retry or another ordinary Whey run. This is diagnostic evidence,
not natural-interval credit; RA-STAB-01 remains `IN_PROGRESS` at `0/3`.
Evidence: [Whey control-guard diagnostic](evidence/RA-STAB-01-WHEY-CONTROL-GUARD-DIAGNOSTIC-2026-10-08.json).

The bounded next diagnostic is now prepared as one shared read-only capability,
not a Whey-specific exception. Migration
`20261008140000_add_active_retailer_parent_inventory.sql`, SHA-256
`c3f435135190f97c6be62c562d715f1f3f341629b263fee22848f8f033cda0af`,
returns only active parent identity, retailer, status, timestamps and aggregated
child/apply status counts. It is executable only by the existing staging and
production validator roles, requires a read-only transaction with `SAFE_UPDATE`
unset, and contains no business/control DML. The existing `control-diagnostic`
will compare its exact row count with the old global counter in the same
read-only transaction. Focused tests pass `95/95`; quick/full and Project
Guardian gates pass. Production is unchanged. After green CI, deployment of
the exact migration and one diagnostic read remain separate production gates.
Evidence: [active-parent inventory preparation](evidence/RA-STAB-01-ACTIVE-PARENT-INVENTORY-PREPARATION-2026-10-08.json).

The first production rollback-only rehearsal stopped before commit because its
preflight incorrectly required both staging and production validator roles in
one environment. Production has only the appropriate production role. No
migration, business or control write occurred. The shared migration now grants
and verifies only validator roles present in the target environment while
denying every present approver, executor and service role. Its corrected
SHA-256 is `6499f29df0c33311d6810fd33293d1de72d4de3e92b75b3e9027e67a46e317e6`;
the prior hash is superseded and must not be deployed. A new exact owner
authorization is required before another production rehearsal or apply.
Evidence: [role-scope correction](evidence/RA-STAB-01-ACTIVE-PARENT-INVENTORY-ROLE-CORRECTION-2026-10-08.json).

The corrected migration then passed its rollback-only rehearsal and the exact
owner-authorized production apply. Production advanced from ledger `229` to
`230` with fingerprint
`746ab61dcdb38158f17845af0ce4ceb84c919e85c14d039276652e24ca1a558e`;
all five catalogue counts remained unchanged. The single authorized read-only
diagnostic run `37812312245` used one transaction and two bounded RPCs, made
zero database/control/business writes and started no source capture. It
identified the sole global parent blocker as Discount Supplements plan
`ee32bf39-0e6b-4524-86e8-1d7c787ddecf`, retailer `4`, status `APPROVED`, with
two `PLANNED` children, one `APPROVED` child, no apply runs and an expired
approval. The former Whey parent remains absent. No closure, retry, replay or
offer change was authorized or performed. The next gate is separate exact
authority for the existing shared control-only recovery after it verifies the
three unexecuted child bindings; only then may one fresh ordinary Whey run be
considered. This diagnostic does not advance the natural counter; RA-STAB-01
remains `IN_PROGRESS` at `0/3`. Evidence: [live active-parent inventory](evidence/RA-STAB-01-ACTIVE-PARENT-INVENTORY-LIVE-2026-10-08.json).

The owner then authorized one exact shared control-only close. Run
`37814571515` re-read and verified Discount Supplements parent
`ee32bf39-0e6b-4524-86e8-1d7c787ddecf`, its one expired approved child and
two planned children before making one close call. It expired the parent and
all three children with five control writes, zero apply runs, zero retries and
zero business or price-history writes. Postflight preserved catalogue counts
at `1337/3632/3758/3758/29578`; Fit House, 10 Reps and Review Queue jobs were
skipped. The global blocker is therefore cleared without replay or catalogue
mutation. The next gate is one separately authorized fresh ordinary Whey Okay
run and exact postflight review. This manual recovery gives no natural interval
credit; RA-STAB-01 remains `IN_PROGRESS` at `0/3`. Evidence: [Discount control close](evidence/RA-STAB-01-DISCOUNT-CONTROL-CLOSE-2026-10-08.json).

The authorized fresh ordinary Whey Okay run `37816626614` reached the common
guarded executor but did not finish. Source capture passed on its first request;
the complete `589 = 579 safe + 10 review` partition contained zero blocked
rows, and Review Queue publication refreshed all ten no-write review cards.
The first six of twelve sequential children committed `291` freshness-only
confirmations. Child seven then exceeded the executor's `180`-second statement
limit and rolled back; five later children never started. Independent read-only
run `37818124480` and exact expired-plan preflight `37818886595` prove the
parent is `PARTIALLY_APPLIED`, with `6 APPLIED + 1 APPROVED + 5 PLANNED`, six
successful apply runs, 291 consumed row approvals and unchanged catalogue and
business-price-history counts `1337/3632/3758/3758/29578`. No retry, replay or
close occurred. The apply failure report's zero-write counters cover the failed
call only and must not be used as whole-run postflight. The exact plan is now
`READY_TO_CLOSE`; the next gate is separate owner authority to preserve the six
completed children and close only the six expired unexecuted children, followed
by a shared timeout/progress diagnostic and regression rather than a Whey-only
exception. This forced failure gives no natural interval credit; RA-STAB-01
remains `IN_PROGRESS` at `0/3`. Evidence: [Whey partial-timeout readback](evidence/RA-STAB-01-WHEY-FRESH-RUN-PARTIAL-TIMEOUT-2026-10-08.json).

The owner-authorized exact control-only close then passed in run `37821360235`.
It preserved all six applied children, their six successful apply runs, six
ready recovery records and all `291` freshness confirmations. It superseded
only the expired unexecuted suffix: one approved child plus five planned
children. The single close call made eight control writes, zero business or
price-history writes and no retry or replay. Postflight marked the parent
`SUPERSEDED`, closed the unused approval and preserved catalogue and business
price-history counts at `1337/3632/3758/3758/29578`. The next gate is a shared
timeout/progress correction with an incident regression before any further
ordinary Whey run; no retailer-specific exception is authorized. This manual
close gives no natural interval credit, so RA-STAB-01 remains `IN_PROGRESS` at
`0/3`. Evidence: [Whey partial-plan close](evidence/RA-STAB-01-WHEY-PARTIAL-PLAN-CLOSE-2026-10-08.json).

The shared partial-progress reporting correction is now locally complete and
fully verified. One helper records the approved and committed sequential prefix
after every child and is used by the Whey, Fit House shared-profile and Jon's
engines; no retailer name/ID branch, importer, executor, workflow, database
function, approval rule, guard, timeout or business-write behavior was added or
changed. The incident regression reproduces twelve children, `579` safe rows,
six committed children and `291` committed confirmations before child seven
times out, and proves the failure artifact retains those exact facts rather
than reporting a false zero. Focused and neighboring tests pass `114/114`, and
`verify:project`, `verify:quick`, `verify:full` and the production build pass.
This fixes truthful diagnosis only; it does not claim that the underlying
database delay is understood or removed. No production run or write occurred.
The next gate is review, push, green CI and merge, followed only under separate
authority by a fresh diagnostic validation of the common executor. No timeout
increase or retailer-specific workaround is justified. RA-STAB-01 remains
`IN_PROGRESS` at `0/3`. Evidence: [shared partial-progress preparation](evidence/RA-STAB-01-SHARED-PARTIAL-PROGRESS-PREPARATION-2026-10-08.json).

PR `#293` passed all checks and merged as `f08d1871`. The one owner-authorized
fresh Whey validation run `37826090676` then completed the common path without
retry or replay. All twelve children and all `579` safe freshness confirmations
applied; ten missing-source rows remained review-only, zero rows were blocked,
postflight and fresh idempotency passed, and the ten existing Review Queue cards
were refreshed with zero catalogue writes. There were no price, stock,
shipping, total, URL or price-history changes, and catalogue counts remained
`1337/3632/3758/3758/29578`. The shared progress report truthfully records
`12/12` children and `579/579` rows. The former seventh-child timeout did not
recur. However, the apply step took `766` seconds, so correctness is proven but
runtime headroom is not acceptable for stable unattended operation. The next
bounded task is one shared read-only database performance audit of the existing
executor/SQL path using this run as evidence; no additional Whey run, timeout
increase or retailer-specific bypass is justified. This owner-triggered proof
does not increment the natural counter, so RA-STAB-01 remains `IN_PROGRESS` at
`0/3`. Evidence: [Whey shared-progress live proof](evidence/RA-STAB-01-WHEY-SHARED-PROGRESS-LIVE-PROOF-2026-10-08.json).

The bounded shared performance audit is now live verified by read-only run
`37832592271`, artifact `11574162885`, digest
`40ba8d6a99003a137434a9d962a3c994df5f8a55d8e24d58e66774a5bd5c1a87`.
It used only the production validator login in a read-only transaction and made
zero database writes, retries or replays. Production exposes one ordinary
execution chain made of the current dispatcher plus two retained compatibility
layers. Across that common chain the source contains three JSON row loops, one
per-row approval call, one per-row apply call, nine row-state calls and two each
of the business-count, other-retailer-fingerprint and protected-shared
fingerprint checks. Primary lookup indexes are present. PostgreSQL
`track_functions` is `none`, so the audit proves repeated structural work but
does not invent an exact per-function share of the observed `766` seconds. The
next bounded step is an isolated common-executor benchmark and one shared SQL
consolidation proposal that removes redundant reads while retaining every
validation, approval, stale-state, atomicity, rollback, postflight and
idempotency guard. No timeout increase, retailer-specific bypass or production
migration is yet justified. The manual audit gives no natural interval credit;
RA-STAB-01 remains `IN_PROGRESS` at `0/3`. Evidence: [shared executor
performance audit](evidence/RA-STAB-01-SHARED-EXECUTOR-PERFORMANCE-AUDIT-2026-10-08.json).

The bounded local consolidation is now prepared without adding another
executor or retailer branch. Migration
`20261008200000_consolidate_shared_executor_state_reads.sql` changes only the
common unreviewed executor: it keeps the before-state read, caches one
post-apply state and reuses that exact JSON value for all seven existing field
comparisons. Deterministic source instrumentation therefore reduces row-state
function calls from `9` to `2` per offer (`7` fewer, `77.78%`) while retaining
manifest, ledger, approval, replay, stale-state, locking, per-row validation,
apply, aggregate-delta, cross-retailer fingerprint, recovery and idempotency
guards. Focused tests, quick/full gates and the exact PostgreSQL 17 production
sequence pass. GitHub integration run `37836089622` applied the reviewed
dispatcher and candidate migration in a disposable database, then passed the
26-row execution, negative, replay and atomic rollback scenario in `9426` ms.
The wider historical integration gate still has four unrelated failures already
present on scheduled `main` runs; they are not represented as success here.
The migration is SHA-bound and closed in both environment
selectors: it is not deployed and authorizes no retailer run. Exact production
deployment still requires separate owner authority. RA-STAB-01 remains
`IN_PROGRESS` at `0/3`. Evidence: [shared executor state-read
consolidation](evidence/RA-STAB-01-SHARED-EXECUTOR-STATE-READ-CONSOLIDATION-2026-10-08.json).

The owner-authorized staged deployment is complete. PR `#302` isolated the one
approved migration from seven older staging candidates; staging rehearsal,
apply and read-only postflight passed at ledger `100` with unchanged catalogue
counts. PR `#303` admitted the same file to production; rehearsal, apply and
postflight passed at ledger `231`, fingerprint
`d30de0526f773eae1084721517f078e5725803d236556fb2a69fbb5eb1b5e094`,
again with unchanged catalogue counts. The one authorized Whey run
`37840451727` failed closed after `38` seconds before apply because its commit
still carried the pre-deployment `230`-row runtime binding. It wrote no offers
or price history and was not retried or replayed. The common selector/runtime
closeout now records the migration as applied and closed; no retailer branch,
new executor, weaker guard or timeout change was added. A second fresh run is a
separate gate because the one-run authority was consumed. RA-STAB-01 remains
`IN_PROGRESS` at `0/3`. Evidence: [shared executor deployment](evidence/RA-STAB-01-SHARED-EXECUTOR-STATE-READ-DEPLOYMENT-2026-10-08.json).

The separately authorized fresh Whey Okay run `37841687855` then passed on the
closed production binding `3f95c12` without retry or replay. The full
`589 = 579 safe + 10 review` partition contained zero blocked rows; all twelve
children and all `579` freshness-only confirmations completed. Postflight and
fresh idempotency passed with zero price, stock, shipping, total, URL or
price-history changes. The ten missing-source variants remained isolated and
their existing Review Queue cards were refreshed with zero catalogue writes.
The apply step completed in `611` seconds versus `766` seconds in the preceding
successful proof, a measured reduction of `155` seconds (`20.23%`). An
independent read-only production check passed at ledger `231`, preserved
catalogue counts `1337/3632/3758/3758/29578` and made zero writes. This proves
the common consolidation live; it does not guarantee future latency or count as
a natural interval. The path is frozen for three ordinary scheduled
observations, so RA-STAB-01 remains `IN_PROGRESS` at `0/3`. Evidence: [Whey
post-consolidation live proof](evidence/RA-STAB-01-WHEY-POST-CONSOLIDATION-LIVE-PROOF-2026-10-08.json).

The next Review Queue worker exposed one bounded Fit House accounting defect,
not new catalogue drift. Run `37865904014` completed the reviewed stock changes
for offers `983` and `1859` and also applied the reviewed return to stock for
offer `697`; every completed row passed postflight and fresh idempotency. The
worker nevertheless left request `0f058ea0-20b7-43ea-8e69-83acb831a56c`
failed because the stable-OOS guard remembered verified moves into OOS (`+1`)
but did not subtract a verified move back into stock (`-1`). A subsequent exact
control-only recovery `37883359564` failed closed before any additional
business write and reproduced the same cause. The guard is now prepared to
account for both directions as signed, sealed Review Queue transitions and to
require equality with the exact resulting OOS count. The approved baseline is
unchanged, unknown drift still fails closed, and no shared-core branch, new
executor, retry, replay or threshold widening was added. A regression covers
the real `697/983/1859` sequence; focused tests (`106/106`), quick and full
gates pass. PR `#306` merged the repair as
`16abf47e83a9c1c7d4002f66c5616bdd036cad26` after all CI checks passed. The
single exact control-only recovery `37884246127` then passed: request
`0f058ea0-20b7-43ea-8e69-83acb831a56c` and review `1115` are `EXECUTED`, fresh
postflight and idempotency passed, and the recovery made zero catalogue writes.
It reused the original verified `20` writes (`1` stock return plus `19`
freshness-only confirmations) and recorded zero price-history delta. Offers
`735` and `1904` remain untouched. This manual repair does not advance
natural-cycle credit, so RA-STAB-01 remains `IN_PROGRESS` at `0/3`. Evidence:
[Fit House signed stock-delta recovery
preparation](evidence/RA-STAB-01-FIT-HOUSE-SIGNED-STOCK-DELTA-RECOVERY-PREPARATION-2026-10-09.json).

Fresh read-only 10 Reps run `37885704534` proved that the protected CSV source
had recovered: HTTP `200`, `516` products, `1857` variants, no retry, and a
complete `950 = 934 executable + 16 source-missing review` partition. The 934
executable rows comprised `837` confirmations and `97` validator-approved stock
changes. The separately authorized apply run `37886686256` repeated the healthy
capture but failed closed before registration or apply while binding the same-run
Review Queue source. It made zero database, business and control writes. Root
cause is a shared publication-contract defect: the standard source-missing
profile required every executable row to be `VERIFY_NO_CHANGE`, although the
shared validator and planner correctly allow safe commercial changes in that
separate executable scope. The prepared common repair validates the exact union
of confirmations and classifier-proven executable changes, including exact
stock-change IDs, while retaining disjoint review scope, zero blocked rows and
fail-closed count/identity checks. It contains no retailer-name/ID branch, new
executor, retry, replay or guard relaxation. The real `837 + 97 + 16` incident
passes locally along with focused `77/77`, quick and full gates. Merge after
green CI, then use one new fresh ordinary run; never resume or replay the failed
plan. RA-STAB-01 remains `IN_PROGRESS` at `0/3`. Evidence: [10 Reps shared
executable partition preparation](evidence/RA-STAB-01-10REPS-SHARED-EXECUTABLE-PARTITION-PREPARATION-2026-10-09.json).

PR `#308` merged the shared partition repair at
`6fb61872b535cd4c5453d603991609514d2be6a8`. One new fresh ordinary 10 Reps
run `37887683300` then passed source capture, dry-run, baseline, all 22 read-only
child validations and the same-run Review Queue binding. Registration failed
closed before creating any parent, child or approval because the planner's
22 safe children exceeded the older shared registration maximum of 20. The
live shape was `934 = 837 VERIFY_NO_CHANGE + 97 UPDATE_STOCK`; 65 updates were
new OOS and therefore correctly distributed at no more than 3 per child. The
apply diagnostic records zero completed database, business and control writes.
The shared queue publisher separately replaced the prior 16 10 Reps review
records with the same 16 current source-missing records and made zero catalogue
writes. Migration `20261009100000_align_shared_sequential_child_capacity.sql`
is prepared to align the planner and all nine current shared/dedicated
registration functions at a bounded 50-child maximum. It does not change the
50-row child cap, 3-new-OOS child cap, retailer policy, approval or executor.
The migration preserves function owner, security mode, volatility, parallel
mode, configuration and ACL exactly and aborts on definition drift. No deploy
or replacement run is yet recorded. RA-STAB-01 remains `IN_PROGRESS` at `0/3`.
Evidence: [shared sequential child-capacity
preparation](evidence/RA-STAB-01-SHARED-SEQUENTIAL-CHILD-CAPACITY-PREPARATION-2026-10-09.json).

PR `#309` merged the common alignment at
`8ef14ef2e8b8ab7695e78dd6d7d1b5ee65b6674f`. The exact hash-bound migration
subsequently passed rollback-only production rehearsal, apply and independent
read-only postflight. The production ledger advanced from `231` to `232` with
fingerprint
`6d22d965f22c5d281c3b4b4c8a9dfd5f7b7892e853bea185b2a51dd412f06104`;
all catalogue counts remained unchanged (`1337` products, `3632` variants,
`3758` mappings, `3758` offers and `29600` price-history rows). The repository
runtime binding must be sealed and merged at ledger `232` before dispatching
the one authorized fresh 10 Reps run, so the ordinary ledger guard sees the
same verified database state. No retry or replay occurred. Evidence: [shared
sequential child-capacity deployment](evidence/RA-STAB-01-SHARED-SEQUENTIAL-CHILD-CAPACITY-DEPLOYMENT-2026-10-09.json).

PR `#310` then sealed runtime ledger `232` as merge commit
`be09593c2bea16da6a52dadc7674f6bb9e709aae`. The one authorized fresh 10 Reps
run `37892636516` passed source capture, dry-run, baseline, all 22 validators
and Review Queue publication. It registered the parent successfully and safely
completed four children covering 172 rows. The fifth 43-row child exceeded the
unchanged 120-second database query boundary and failed closed. Read-only
production discovery proves exactly four `APPLIED`, one `APPROVED` and 17
`PLANNED` children, with no hidden fifth apply and no retry, replay or recovery.

This is a shared executor-transaction sizing incident, not a 10 Reps identity
or source problem. The prepared common correction changes the operational
child target from 50 to 20 rows while retaining the database hard cap of 50,
the maximum of three new OOS rows, the 50-child parent cap and every existing
approval, stale-state, identity and postflight guard. The same 934-row fixture
now produces 47 bounded children. No timeout is increased, no retailer branch
or second executor is added, and an incident regression covers the exact live
shape. The partial plan must not be resumed: after merge, the next separately
authorized boundary is one control-only close preserving four applied children
and closing only 18 unexecuted children, followed by one new fresh run. Manual
work earns no ordinary observation credit; RA-STAB-01 remains `IN_PROGRESS` at
`0/3`. Evidence: [10 Reps partial timeout and shared correction](evidence/RA-STAB-01-10REPS-PARTIAL-TIMEOUT-2026-10-09.json).

PR `#311` merged the 20-row shared child target as
`20dea68bb4f7ad92c3d364fee12c685efea8a78d`. The owner-authorized control-only
close run `37898666426` then preserved all four applied children of expired 10
Reps parent `ebdc44cb-668b-41ba-8fae-fb3f9b70ed4d` and closed exactly its 18
unexecuted children with zero business or price-history writes. The one new
fresh run `37898775120` used 47 children for the current
`950 = 934 executable + 16 review` partition. It safely committed 25 children
and 500 rows, then its twenty-sixth 20-row child reached the unchanged
120-second query boundary. Read-only run `37914426428` independently proves one
`PARTIALLY_APPLIED` parent `63a57694-c40b-45d6-8a87-90ca7aa22b8d`, exactly 25
applied, one expired approved/unexecuted and 21 planned children, 25 apply runs,
zero hidden write, retry, replay or close, and unchanged catalogue counts
`1337/3632/3758/3758/29600`.

This second partial result disproves child-size reduction as a sufficient
solution: the first 500 rows already consumed about 39 minutes, so all 47
children cannot reliably finish inside the 45-minute parent approval window.
The common executor still computes a full other-retailer fingerprint twice per
child by materialising every unrelated mapping, offer and price-history row.
Migration `20261009120000_add_compact_other_retailer_fingerprint.sql` prepares
one shared, versioned correction: every complete row remains covered by
SHA-256, but fixed-width ordered row digests and relation counts replace the
wide aggregate JSON. Historical recovery manifests remain bound to the legacy
algorithm; only manifests whose immutable ledger includes the new migration use
V2. No retailer branch, executor, approval path, timeout increase, approval
extension or guard relaxation is added. Focused tests, `verify:quick` and
`verify:full` pass locally. GitHub run `37917685369`, job `113777767079`, proves
the exact PostgreSQL 17 migration/executor/recovery scenario as passing test 43.
The wider historical integration batch remains red on four unrelated tests
(`27`, `31`, `67`, `68`), which are not folded into this correction. The current
partial plan must not be resumed or replayed, and merge, deployment, close and
another fresh run each remain separate future gates. Manual work gives no
ordinary interval credit; RA-STAB-01 remains `IN_PROGRESS` at `0/3`. Evidence:
[10 Reps compact fingerprint preparation](evidence/RA-STAB-01-10REPS-COMPACT-FINGERPRINT-PREPARATION-2026-10-09.json).

PR `#312` merged the shared implementation as
`23aa8387da7040214158c2a3078da7c4fcbcd723`; PR `#313` then exposed only the
owner-authorized production migration. Rollback-only rehearsal, apply and an
independent read-only postflight all passed. Production advanced from ledger
`232` to `233` with fingerprint
`65bd715ca8d7012125308e505c6af94b633820498d442d7ee7e84c89800df3cc`.
All catalogue counts stayed unchanged at `1337/3632/3758/3758/29600`, including
zero offer or price-history writes. The runtime binding is being closed at
ledger `233` before the separately authorized control-only close of parent
`63a57694-c40b-45d6-8a87-90ca7aa22b8d`. No retry, replay or fresh run has yet
occurred in this authorized sequence. Evidence: [compact fingerprint production
deployment](evidence/RA-STAB-01-COMPACT-FINGERPRINT-DEPLOYMENT-2026-10-09.json).

PR `#314` sealed the production runtime at ledger `233` as merge commit
`82ea06e00b4311730309e66a32ad2af9fee6d739`. Owner-authorized control-only run
`37920649441` then revalidated partial 10 Reps parent
`63a57694-c40b-45d6-8a87-90ca7aa22b8d`, preserved all 25 applied children and
their 25 apply runs, and superseded only the 22 unexecuted children. It made 24
control writes and zero business or price-history writes, with no retry or
replay.

The one authorized fresh ordinary-path run `37920753417` completed successfully
in `10m50s`. It captured all `516` products and `1857` variants from the
protected CSV with HTTP `200` and zero source retries, reproduced the exact
`950 = 934 executable + 16 review` partition, and applied all `934` safe rows in
all `47` children. Postflight proved `27` stock transitions, `934` freshness
updates, zero catalogue-row delta and zero price-history delta. The fresh
idempotency capture returned `934` no-change rows, the same 16 isolated review
rows and zero writes, approvals or recovery calls. The shared Review Queue
publisher refreshed exactly those 16 cards without catalogue writes. Final
independent read-only discovery run `37922058572` returned `CLEAR`, zero blocking
plans and unchanged counts `1337/3632/3758/3758/29600` at ledger `233`.

This live proof closes the compact-fingerprint incident without a retailer
branch, second executor, timeout increase or weakened guard. The repaired path
is now frozen. Because the successful run was manually dispatched, it provides
live proof but no natural-interval credit; RA-STAB-01 remains `IN_PROGRESS` at
`0/3`. The only next gate is three consecutive ordinary scheduled intervals
with correlated watchdog and database evidence. Evidence: [10 Reps compact
fingerprint live proof](evidence/RA-STAB-01-10REPS-COMPACT-FINGERPRINT-LIVE-PROOF-2026-10-09.json).

A fresh read-only watchdog `37959713036` then distinguished old schedule
evidence from current runtime health. KIOR's failed schedule used an older
commit and stopped on the migration-ledger hash; current-main dry-run
`37959509322` passed all `11` unchanged rows with zero writes. Whey Okay's old
schedule had encountered a control conflict, but current diagnostic
`37960338261` is `CLEAR` and dry-run `37960466540` passed `579` unchanged plus
`10` review rows. The successful 10 Reps proof and clear control readback remain
current. Fit House alone reproduced a present defect in read-only run
`37960409561`: a healthy `242`-product, `338`-variant source produced `275`
unchanged and `11` stock-change rows, but the consumed one-time returned-offer
contract rejected the later ordinary scope before shared isolation.

The prepared correction completes the existing common safe/review partition.
For isolation-enabled profiles, `MASS_OOS` holds new OOS transitions,
`MASS_PRICE` holds price changes and `MASS_CHANGE` holds changed rows in the
existing Review Queue while the remaining safe rows continue. A stale one-time
review contract still cannot authorize a write, but it no longer vetoes a later
isolation-only cycle; existing owner-deferred rows remain deferred. The exact
Fit House regression produces `275` executable confirmations and `11` review
rows. No retailer identity branch, new importer, executor, approval path,
threshold increase, retry or replay was added. Focused tests pass `83/83` and
`verify:quick` passes. The correction is `PREPARED_NOT_DEPLOYED`; it earns no
ordinary interval credit and the counter remains `0/3`. Evidence: [shared
aggregate review partition preparation](evidence/RA-STAB-01-SHARED-AGGREGATE-REVIEW-PARTITION-PREPARATION-2026-10-09.json).

PR `#327` merged the shared aggregate partition as
`773fc3934ad1db7aa00130721636d94911a4d407`. Its first post-merge read-only Fit
House run `37962781276` failed closed with zero writes before classification.
The healthy, unchanged source capture still contained `242` products and `338`
variants, but six protected synthetic source rows recognized by the first
reconciliation step were not passed to the next common reconciliation call;
the same older-array selection was present in the second confirmation capture.
The prepared follow-up introduces one shared source-precedence helper and uses
it in both captures. It adds no offer ID, source exception, approval or write
path. The new incident regression and neighboring focused suite pass `83/83`.
PR `#328` merged that follow-up as
`cb532e4fe2e4df50ab4c73932b6468a26e0ffd6a`. Fresh post-merge read-only Fit
House run `37963946528` passed as `PASS_WITH_REVIEW`: all `286` approved rows
were accounted for as `275` safe freshness confirmations plus `11` review rows
(`10` existing owner-deferred stock rows and one `MASS_OOS` row), with zero
blocked rows. Both source captures agreed at fingerprint
`3334da61c9cdff2f3e9dd9429d8729c4477c3932260ce2fba0691ff2fc704678`;
the source returned HTTP `200`, `242` products and `338` variants with zero
retries. The validator passed all `14` batches and the run attempted and
completed zero database, business, control, approval and recovery writes.

Fresh read-only watchdog `37964214687` then checked all `12` configured
retailers with zero writes. It continues to report Whey Okay, KIOR, Fit House
and 10 Reps as failed because their latest *scheduled* attempts remain older
incomplete runs; the successful manual apply/read-only proofs do not replace
that ordinary-schedule evidence. This is intentional and is not bypassed or
relabelled as success. Current-path evidence is clear for KIOR, Whey Okay,
Fit House and 10 Reps, but RA-STAB-01 remains `IN_PROGRESS` at `0/3`. The only
next gate is three consecutive ordinary scheduled intervals with correlated
watchdog and database evidence; no retry, replay or historical-plan resume is
opened.

The latest scheduled Automation Review Queue worker run `37940227059` exposed
one remaining common monitoring defect. All five selected eBay requests failed
closed before catalogue writes: four carried expired review evidence and one
had binding drift. Their retailer workers moved the requests to `EXPIRED`, but
the outer batch treated every caught request exception as a system failure and
made the workflow red. This contradicted the established three-state monitoring
contract: a safely rejected stale owner decision is review outcome, not system
failure.

The prepared shared correction separates verified safe revalidation from real
batch failure. It accepts only closed drift/expiry/revalidation/binding/evidence/
scope error codes with zero catalogue writes, and then independently reads the
request back as exactly `EXPIRED`. Only that bounded combination becomes
`PASS_WITH_REVIEW`; missing or different disposition, an unknown error, or any
catalogue write remains `FAIL` and exits nonzero. The GitHub summary exposes
queue result, safe rejection count and system failure count separately. The
regression reproduces the exact five production request IDs and error split.
Focused testing and `verify:quick` pass. No retailer condition, retry, replay,
approval, executor, writer, credential or guard change is introduced. This
preparation earns no ordinary interval credit; RA-STAB-01 remains `IN_PROGRESS`
at `0/3`. Evidence: [Review Queue safe-revalidation status
preparation](evidence/RA-STAB-01-REVIEW-WORKER-SAFE-REVALIDATION-PREPARATION-2026-10-09.json).

**Acceptance:**

- one timestamped inventory for all 12 configured retailers;
- every failure has one evidence-backed class, blocking scope and next action;
- no silent row and no normal review reported as `FAILED_SYSTEM`;
- no new retailer-specific shared-core branch, workflow, approval path or writer;
- every code fix has a common regression and passes quick/full gates;
- three consecutive ordinary intervals satisfy the observation contract;
- final read-only watchdog and postflight evidence agree;
- all writes, if later separately approved, have exact before/after evidence and
  independent readback.

**Hard stop conditions:** stop before implementation if current code,
documentation and production evidence conflict; a fix requires a new
retailer-ID/name branch; the same incident cannot be reproduced in a fixture;
the proposed action weakens source, identity, stale-state, approval, atomicity,
postflight or idempotency guards; or required recovery authority is absent.

**Rollback:** documentation-only reset is reverted as one commit. Any later
runtime change must have its own task-local rollback; no task may delete control
history, approvals, price history or review evidence.

## RA-000 â€” Baseline and audit

**Status:** `VERIFIED_COMPLETE`

**Goal:** establish an evidence-backed baseline without changing runtime code.

**Scope:** retailer inventory, real flow map, shared/duplicate mechanisms,
exceptions, incident taxonomy, current Actions/readback evidence and this plan.

**Out of scope:** refactor, workflow/migration/database changes, approvals and
production writes.

**Dependencies:** owner verification. The original local/production baseline
mismatch was resolved by rebuilding RA-000 alone on a clean branch from current
`origin/main`; no runtime implementation dependency was opened.

**Existing solutions checked:** Operating Plan, Agent Operating Model,
Automation Reliability Roadmap/Owner Decisions, Data Source Registry, onboarding
runbook, offer-sync core, snapshot core, atomic importer, Review Queue,
postflight, watchdog, migrations/tests and Git history.

**Acceptance:** all 12 active retailers documented; every material claim cites a
file/symbol/run/artifact; unknowns are explicit; documentation-only diff; pre/post
Project Guardian passes; original dirty worktree remains unchanged; closeout
branch starts at exact current `origin/main`.

**Tests:** `npm run verify:project` before and after; documentation link checks;
`git diff --check`.

**Evidence:** this directory and evidence index; original local audit baseline
`1add3449096cbc3f988d0e5f6db8b9baf89f0349`; original and current fetched
production-run SHA `121fc5ce909c925e7234aef3a249661c8e7d0826`; merge-base
`1add3449096cbc3f988d0e5f6db8b9baf89f0349`, ahead/behind `0/104`; current
runs listed in evidence.

**Rollback:** revert only these documentation/AGENTS edits; no runtime rollback.

**Recorded evidence fields:** commit SHA: the Git commit containing this plan;
run IDs: documentation audit uses read-only runs only; artifacts: see evidence
index; local verification: pre-edit Project Guardian PASS, final results are
recorded in the commit/branch handoff; production readback: read-only artifacts
only; owner approval reference: pending verification; rollback result: not
applicable because no runtime change was made.

**Independent verification â€” 23 September 2026:** verified against
`121fc5ce909c925e7234aef3a249661c8e7d0826` with documentation commit
`8745b8bbc7fd9f7f8b324bcef69b3cac00c8ef75`. Project Guardian, documentation
links, diff whitespace, exact six-file scope, task-status contract and original
dirty-worktree integrity checks passed. The review confirmed that audit claims
remain evidence-backed, unknowns remain explicit, architecture remains a draft,
and all approval/write guardrails are preserved. No SQL, import, approval,
apply, workflow dispatch or staging/production write was performed.

## RA-001 â€” Approve architecture and status taxonomy

**Status:** `VERIFIED_COMPLETE`

**Goal:** prepare an evidence-backed owner decision on the common core,
component boundaries, six-dimensional status taxonomy, blocking scope,
automatic execution authority, exceptions and migration order.

**Scope:** compare all current production and harness paths; propose at most
three architectures and authorization models; recommend one target pipeline;
record no more than five plain-language owner decisions in
`RA-001-DECISION-PACK.md`.

**Out of scope:** implementation or guardrail changes.

**Dependencies:** RA-000 `VERIFIED_COMPLETE` and clean current baseline.

**Existing solutions checked:** `retailer-offer-sync`, `retailer-snapshot`,
atomic importer, shared Fit House engine, dedicated eBay/6 Pack/Whey Okay/GYM
HIGH/Jon's and catalogue-onboarding paths, validator/approver/executor, Review
Queue, control ledger, shared and dedicated postflight/watchdog mechanisms,
their tests, workflows, migrations and current RA-000 evidence.

**Acceptance:** owner approval dated 2026-09-23 confirms the pack's traceable
20-dimension comparison, one clear
recommendation, one logical pipeline, explicit connector/core boundary, status
and authorization models, exception governance, event-based migration gates,
retirement conditions, risks, unknowns and five owner decisions. The approval
retains every implementation, shadow, cutover, auto-safe and decommission gate.

**Tests:** pre/post `npm run verify:project`, documentation link check,
`git diff --check`, allowed-scope/status/integrity checks; no runtime or
production test.

**Evidence:** owner decision dated 2026-09-23; `ARCHITECTURE.md` status
`OWNER APPROVED FOR RA-002 PLANNING`; `RA-001-DECISION-PACK.md`; RA-000 evidence
index; exact baseline above; PR #85; final local/GitHub verification and merge
evidence recorded at closeout.

**Rollback:** revert the documentation commit or amend the draft; runtime is
unchanged and no production rollback exists.

## RA-002 â€” Canonical contract and common test harness

**Status:** `VERIFIED_COMPLETE`

**Goal:** freeze canonical source, classification, plan and outcome contracts and
prove them against existing implementations in zero-write mode.

**Scope:** reuse/merge existing snapshot schemas, reason registry, offer-sync
artifact schemas and fixtures.

**Out of scope:** production routing and retailer migration.

**Dependencies:** RA-001.

**Existing solutions checked:** `scripts/lib/retailer-snapshot/contracts/`,
`scripts/lib/retailer-offer-sync/contracts/`, atomic plan serialization and
quality-gate manifest. RA-002 reuses the snapshot runtime schema walker,
domain-separated snapshot canonical hashing, frozen local-fixture conventions and the
sealed quality-gate inventory. Existing production schemas, classifiers,
importer, approver, executor and entry points remain unchanged and unwired.

**Acceptance:** one retailer-neutral canonical source contract `v1`; exact-key,
minor-unit money, explicit missing/unknown/source-missing states, six-dimensional
taxonomy and complete reason metadata; deterministic local-fixture replay;
fail-closed write/network boundaries; safe-candidate/authorization separation;
no second executor/importer; quality manifest resealed for the new test.

**Tests:** contract/schema, taxonomy/reasons, determinism, mutation, stale-state,
source collapse, per-row isolation, missing-source semantics, safe candidate
without authorization, equivalent active, genuine system failure, denied
write/network attempts and runtime dependency boundary; quick/full gates.

**Evidence:** `evidence/RA-002.md`, contract/harness source, fixture matrix,
focused test output, deterministic report fingerprint, local quality gates and
PR #86 checks. Independent verification reviewed the complete diff and import
closure, corrected five bounded contract/harness gaps, and repeated the local
and GitHub gates. Production readback is intentionally not applicable because
the module is unwired and local-only.

**Rollback:** contract version remains unused; remove only new harness wiring.

## RA-003 â€” Historical incident regression fixtures

**Status:** `VERIFIED_COMPLETE`

**Goal:** convert every confirmed incident into a common-harness regression.

**Scope:** price drift, missing source row, identity conflict, active plan,
expired approval, partial session, `PASS_WITH_REVIEW` summary, scheduled queue
publication and post-apply source drift.

**Out of scope:** changing production behavior.

**Dependencies:** RA-002.

**Existing solutions checked:** retailer-specific tests, September recovery
migration tests, eBay reconciliation tests and current Actions artifacts.

**Acceptance:** each confirmed incident has fixture, expected reason/status and
link to original evidence; no unexplained missing regression.

**Tests:** full incident matrix through canonical harness; quick/full gates.

**Evidence:** `evidence/RA-003.md`, the 23-entry incident manifest, 16 executable
fixture/golden pairs, the 81-entry legacy compatibility matrix, independent
mutation and emitter-reference checks, fresh local quality gates and PR #87 CI.

**Rollback:** fixtures/harness only; runtime unchanged.

## RA-004 â€” 10 Reps shadow-mode pilot

**Status:** `BLOCKED`

**Owner stop/reset â€” 29 September 2026:** no further live retry is authorized.
All completed RA-000â€“RA-003 contracts, incident fixtures and RA-004 local replay
evidence are retained. Historical activation and failure records below remain
immutable evidence, not a queue of work to continue. RA-004 can be reconsidered
only after RA-STAB-01 closes and only as artifact-first recorded replay with zero
network, credential, control and business writes. Any later live shadow or
cutover requires a new task and separate owner authorization.

**Preflight gate:** `PREFLIGHT VERIFIED` â€” the documentation and blockers were
independently verified; there is still no safe single-snapshot legacy replay
entry point or approved complete read-only control-state export. See
[`evidence/RA-004-PREFLIGHT.md`](evidence/RA-004-PREFLIGHT.md) and the
machine-readable [`evidence/RA-004-shadow-plan.json`](evidence/RA-004-shadow-plan.json).

**Control-state exporter gate:** `READY_FOR_VERIFICATION` â€” the versioned exporter core,
authorization gate, fixture provider, CLI, pagination, consistency, redaction,
fingerprints and architecture-boundary tests are implemented. The newly
owner-approved transactional interface and unwired live-provider contract passed
their isolated local database tests and the complete repository full gate.
Live provider construction still fails closed without a separately
injected transport and future dedicated credential. See
[`evidence/RA-004-CONTROL-STATE-EXPORTER.md`](evidence/RA-004-CONTROL-STATE-EXPORTER.md).

**Control-state interface:** `VERIFIED_COMPLETE` â€” Marek
approved one bounded transactional RPC, separate future environment credentials
outside Git, and one minimal shared append-only evidence ledger. The migration
and unwired provider contract passed the fresh-baseline local PostgreSQL,
role/ACL/RLS, ledger, eleven-source and two-connection snapshot tests under both
`REPEATABLE READ` and ordinary `READ COMMITTED`. Status is
`CONTROL-STATE INTERFACE VERIFIED_COMPLETE`; repository LF
policy preserves the exact committed bytes of deterministic artifacts, and the
new migration remains excluded from both deployment selectors. No login,
secret, remote apply or live export was created. See
[`evidence/RA-004-CONTROL-STATE-INTERFACE-DESIGN.md`](evidence/RA-004-CONTROL-STATE-INTERFACE-DESIGN.md).

**Test-only single-snapshot adapter:** `VERIFIED_COMPLETE` â€” one controlled
local read is split before retailer-specific logic. The legacy copy uses the
active projector/classifier; the canonical copy uses an independent 10 Reps
connector and canonical v1 zero-write harness. Static goldens and a closed
run-level comparator produce 9/9 exact record parity, zero integrity mismatches,
zero unclassified/defect/unexplained rows, and zero prohibited capability
attempts. The explicit static raw SHA is checked before either replay path, and
the comparator regenerates nested record/integrity counts rather than trusting
report summaries. See
[`evidence/RA-004-SINGLE-SNAPSHOT-ADAPTER.md`](evidence/RA-004-SINGLE-SNAPSHOT-ADAPTER.md).

RA-004 remains `IN_PROGRESS`; the control-state interface and single-snapshot
adapter are `VERIFIED_COMPLETE`, and the shadow manifest remains
`NOT_AUTHORIZED`. The
[`evidence/RA-004-OWNER-DECISION-PACK.md`](evidence/RA-004-OWNER-DECISION-PACK.md)
is `VERIFIED_COMPLETE`. On 24 September 2026 Marek approved its five recommended
policies and future-preparation parameters. D1â€“D3 are `OWNER_APPROVED`; D4â€“D5
are `OWNER_APPROVED_FOR_FUTURE_PREPARATION`. This permits a separate staging
canary implementation plan and credential design only. Staging execution,
migration application, credential issuance/use, production, live capture,
live control-state export, shadow, control plan, approval, import, apply,
Model B and cutover remain `NOT_AUTHORIZED`; auto-safe classes remain
`NONE_APPROVED`.

**Staging-canary implementation plan:** `PREPARATION OWNER_APPROVED` and
independent verification is `VERIFIED_COMPLETE`; neither status indicates
execution readiness. The documentation-only plan and manifest are
[`evidence/RA-004-STAGING-CANARY-IMPLEMENTATION-PLAN.md`](evidence/RA-004-STAGING-CANARY-IMPLEMENTATION-PLAN.md)
and
[`evidence/RA-004-staging-canary-plan.json`](evidence/RA-004-staging-canary-plan.json).
They preserve the migration's staging and production selector exclusions and
define the future one-retailer, one-RPC, no-retry, maximum-60-minute canary and
maximum-30-minute credential. Staging execution, migration application,
credential issuance/use, live export, production and shadow remain
`NOT_AUTHORIZED`. Independent verification used the exact initial PR head in a
clean worktree, rejected all eight controlled authorization/contract mutations,
passed 84/84 focused tests, Project Guardian, TypeScript, ESLint,
`verify:quick` and `verify:full`, including the production build, and made no
staging or production connection. The next task is preparation of a separate
authorization package for a bounded read-only staging preflight; this closeout
does not connect to staging and no execution step may begin.

**Staging-preflight authorization pack:** preparation is `AUTHORIZED`, final
owner-decision verification is `VERIFIED_COMPLETE`, and all five decisions
are `OWNER_APPROVED_FOR_FUTURE_PREPARATION`. On 25 September 2026 Marek Kalinka
approved their requirements and future preparation through
`EXPLICIT_OWNER_INSTRUCTION`. Future local implementation preparation in one
separate PR is `AUTHORIZED`; staging deployment and execution are not.
The documentation-only pack and manifest are
[`evidence/RA-004-STAGING-PREFLIGHT-AUTHORIZATION-PACK.md`](evidence/RA-004-STAGING-PREFLIGHT-AUTHORIZATION-PACK.md)
and
[`evidence/RA-004-staging-preflight-authorization.json`](evidence/RA-004-staging-preflight-authorization.json).
Repository audit found no deployed metadata-only role, bounded project/retailer
identity interface, migration-ledger/schema metadata RPC, closed preflight
provider/CLI or approved private evidence store. These are recorded as
`BLOCKED_INTERFACE_GAP`; general SQL and existing validator, approver, executor
or service-role credentials are not accepted as substitutes. Control-plane and
database reads, staging connection, credential issuance/use, preflight,
migration, canary, production, live export and shadow remain `NOT_AUTHORIZED`.

**Staging-preflight local interface implementation:** `VERIFIED_COMPLETE`.
One consolidated local implementation now provides the metadata-only Q2-Q7
RPC, dedicated `NOLOGIN NOINHERIT` roles, closed Q1/Q8 provider boundaries,
fail-closed runner and CLI, six closed schemas, write-once redacted evidence,
fixtures and isolated PostgreSQL 17 verification. Both the existing
control-state migration and the new preflight migration remain SHA-bound and
excluded from STAGING and PRODUCTION deployment selectors. Q1 and Q8 remain
`BLOCKED_TARGET_CONFIGURATION`; all staging, production and execution actions
remain `NOT_AUTHORIZED`. See
[`evidence/RA-004-STAGING-PREFLIGHT-LOCAL-IMPLEMENTATION.md`](evidence/RA-004-STAGING-PREFLIGHT-LOCAL-IMPLEMENTATION.md).
Independent verification in a clean detached worktree corrected bounded target,
nested-schema, ACL/policy and pre-revoke evidence gaps, then passed the focused
regressions, both fresh networkless PostgreSQL 17 tests and repository quality
gates. This closes only the local implementation; RA-004 remains `IN_PROGRESS`.

**Bounded live transport:** `VERIFIED_COMPLETE`. Marek explicitly
authorized one separate implementation-and-merge PR on 25 September 2026. The
shared follow-up adds only the exact one-call PostgreSQL transports required by
the existing preflight and control-state providers. It accepts database URLs
only through in-memory dependency injection, binds them to the exact staging
project and temporary login, performs one static parameterized RPC in a
read-only transaction, closes the client without retry, and requires a distinct
issuer-process revoke receipt for preflight. It adds no activation manifest,
credential loader, service-role path, workflow, scheduler, importer or executor.
Both migrations remain excluded from STAGING and PRODUCTION, and no remote
execution was performed. Draft PR #97 at implementation head
`7c321744f229992b3e24a2862d936783f7aaa714` passed independent verification in
a new detached worktree: focused tests `118/118`, Project Guardian,
`git diff --check` and `npm run verify:full`, including the production build.
See
[`evidence/RA-004-BOUNDED-LIVE-TRANSPORT.md`](evidence/RA-004-BOUNDED-LIVE-TRANSPORT.md).

**Staging execution coordinator:** `OWNER_AUTHORIZED_PREPARED_NOT_EXECUTED`.
After PR #98 merged the exact staging selector activation, the first local
execution attempt stopped during read-only selector verification because an
untracked helper consumed the selector SHA map incorrectly. No remote mutation
occurred and no authorization window started. Marek then explicitly authorized
a separate preparation, verification and merge PR for the missing tracked
one-shot coordinator. It consumes only the selector-materialized workdir,
delegates migration application to the Supabase CLI, separates credential
issuance into another process, gates one canary on one complete preflight, and
revokes both RPC-only logins in `finally`. Production, feed, shadow, control
plan, approval, import, apply, offer writes, Model B, scheduler and retry remain
absent and unauthorized. See
[`evidence/RA-004-STAGING-EXECUTION-COORDINATOR.md`](evidence/RA-004-STAGING-EXECUTION-COORDINATOR.md).

Independent verification at initial head
`0b2752ac60cd8e38659751a227487f328def574b` confirmed the initial manifest
fingerprint `732cccf46eb4467460029b411f5138f81f4af69a9ad88235e6ed20d9051f7149`,
rejected all 12 controlled mutations and produced final canonical fingerprint
`9ed7ea2bea9a7fb2c2a521da87314ef6c438c46c46b751be254f7e57e2239b64`.
Project Guardian, 89 focused exporter/selector tests, TypeScript, ESLint,
`verify:quick` and `verify:full`, including the production build, passed without
staging, production, control-plane, database, SQL, credential or secret access.
Final independent verification in a second clean detached worktree rejected all
15 controlled mutations and passed Project Guardian, 89 focused tests,
TypeScript, ESLint, `verify:quick` and `verify:full`, including the production
build. The approval does not expire or expand automatically. The operator, issuer,
project reference, host, retailer ID, window and evidence store remain
unapproved and `UNRESOLVED`. Plan, fingerprint, query-allowlist, credential or
interface changes require reevaluation. The historical next task named here was
completed by the verified local implementation. The current next gate is
green GitHub checks and ordinary merge of the independently verified bounded
transport, followed by a separately controlled staging activation; no staging
deployment or preflight occurs in the transport PR.

**Staging 10 Reps retailer fixture:** `STAGING_VERIFIED_COMPLETE`.
The authorized read-only staging inventory found no 10 Reps retailer row, so
the prior coordinator stopped before all mutation and canary steps. Marek then
authorized one separate preparation, independent-verification and merge PR for
one minimal staging-only record. The new transactional migration is bound to
the exact trusted staging target, rejects production, requires an empty
name-or-slug match, derives a staging sequence ID while refusing production ID
`14`, and writes only the retailer name and slug. It remains SHA-bound and
excluded from ordinary STAGING and PRODUCTION selectors. This preparation does
not authorize or perform remote migration application, production, feed,
shadow, plans, approvals, imports, apply or canary retry. Marek subsequently
authorized a separate exact-SHA activation PR and one staging application
attempt after independent verification and merge. The prepared selector binds
the exact 94-row pre-ledger to the expected 95-row post-ledger, selects only the
fixture, defers seven unrelated migrations and exposes no retry, canary or
production action. PR #102 repaired the CLI 2.111.0 Management API transport
failure without weakening the selector: the password-free target URL is passed
to documented direct-database `db push`, while its password remains only in
`PGPASSWORD`; no PAT is accepted. Independent clean-worktree verification and
all GitHub checks passed before squash merge
`1d24497897ecec25c95cd1f3cd32171c0412db23`. The one authorized staging attempt
was then consumed. Fresh read-only verification proved the exact 95-row ledger
fingerprint, one minimal `10 Reps` / `10-reps` retailer row at staging ID `11`,
zero production actions and zero canary actions. Rerun is not authorized and
RA-004 remains `IN_PROGRESS`. See
[`evidence/RA-004-STAGING-10REPS-RETAILER-FIXTURE.md`](evidence/RA-004-STAGING-10REPS-RETAILER-FIXTURE.md)
and
[`evidence/RA-004-STAGING-10REPS-RETAILER-FIXTURE-ACTIVATION.md`](evidence/RA-004-STAGING-10REPS-RETAILER-FIXTURE-ACTIVATION.md).

**Forward-reissued interface migrations:** `VERIFIED_COMPLETE`. The two
original interface migrations remain byte-for-byte unchanged, while equivalent
fail-closed contracts are reissued at `20260927100000` and `20260927101000`,
both later than the verified staging ledger head. A networkless PostgreSQL 17
test proves fresh installation after a simulated 95-row ledger, safe recognition
of the exact old contract, the expected 97-row post-ledger, unchanged catalogue
row counts and rejection of function, role, grant and policy drift. Old and new
migrations remain SHA-bound and excluded from ordinary STAGING and PRODUCTION
selection. The consumed v5 activation is closed; no replacement activation,
credential or remote execution is included. See
[`evidence/RA-004-FORWARD-REISSUED-INTERFACE-MIGRATIONS.md`](evidence/RA-004-FORWARD-REISSUED-INTERFACE-MIGRATIONS.md).

**Staging schema dependency closure:** `VERIFIED_COMPLETE`. The one forward
activation was consumed and closed after the first interface migration found a
missing canonical source table; zero migrations were applied and the staging
ledger remained at 95. One authorized read-only inventory then found the full
gap: three source tables and three production-named contract roles, with no
additional missing or drifted input dependency. The new forward-only
compatibility migration recreates those exact structures without rows,
approvals, executor functions or production wiring. A networkless PostgreSQL 17
test proves the exact three-migration sequence, both RPCs, minimal ACL/RLS,
unchanged business counts, replay rejection and fail-closed drift handling.
Both selectors remain closed; no staging retry is authorized. See
[`evidence/RA-004-STAGING-SCHEMA-DEPENDENCY-CLOSURE.md`](evidence/RA-004-STAGING-SCHEMA-DEPENDENCY-CLOSURE.md)
and
[`evidence/RA-004-FORWARD-STAGING-ACTIVATION.md`](evidence/RA-004-FORWARD-STAGING-ACTIVATION.md).

**Corrected preflight ledger contract:** `VERIFIED_COMPLETE`. The immutable
`20260927101000` migration remains excluded after its Q3 RPC was proven to
expect the obsolete control-migration ledger name. The complete forward-only
`20260927102000_correct_ra004_staging_preflight_ledger_contract.sql` installs
the interface when absent and upgrades only either known repository-owned
predecessor definition after validating the full role, ownership, policy and
ACL boundary. SQL, runtime contract, selector and evidence all require
`reissue_transactional_retailer_control_state_interface`. STAGING and
PRODUCTION selectors remain closed; no remote execution or retry is authorized.

**Corrected staging activation:** `ATTEMPT_CONSUMED_FAILED_TERMINAL`.
The one-shot staging selector is bound to baseline
`aad469766b8491ef4eedffa143c33a7f3335d6bb`, the attested 95-row ledger and
exactly the compatibility, reissued control-state and corrected preflight
migrations. The defective `20260927101000` migration and seven unrelated
pending migrations remain excluded. The expected post-ledger is 98 rows ending
at `20260927102000`. Execution is permitted only from the clean, independently
verified squash-merged activation commit; production and shadow remain closed.
The single attempt from merge commit `276f2761b4b76ab33ce56f6dc4e723ff61990d62`
stopped transactionally on
`RA004_COMPATIBILITY_ROLE_DRIFT: retailer_catalogue_production_approver`.
Ledger readback remained the exact 95-row pre-state and zero migrations were
applied. Preflight and canary did not run. Evidence-session cleanup completed,
no RPC credential was created, and the activation is terminally closed with no
retry authorized.

**PostgreSQL 17 compatibility-role correction:**
`INDEPENDENTLY_VERIFIED_DRAFT`. The compatibility migration now
admits only PostgreSQL 17's exact automatic administrative edge from the
explicitly verified `postgres` migration user to each of the three compatibility
roles: `ADMIN TRUE`, `SET FALSE`, `INHERIT FALSE`, with a superuser grantor.
Every other membership, identity, option, role attribute or direct object ACL
fails closed. Networkless PostgreSQL 17 tests cover the real non-superuser
`CREATEROLE` path and negative drift. STAGING and PRODUCTION selectors remain
closed, and the consumed historical activation cannot select the revised SHA.
See
[`evidence/RA-004-POSTGRESQL-17-COMPATIBILITY-ROLE-CONTRACT.md`](evidence/RA-004-POSTGRESQL-17-COMPATIBILITY-ROLE-CONTRACT.md).

**Consolidated Supabase ownership architecture:** `READY_FOR_VERIFICATION`.
The exact staging-derived local baseline is ledger `96`, ending at the already
applied compatibility migration. One new migration,
`20260927103000_consolidate_ra004_supabase_ownership_interfaces.sql`, creates
both remaining interfaces as objects owned by the verified `postgres`
migration identity. It performs no `SET ROLE`, creates no persistent interface
roles and grants no runtime access. Temporary execution-window roles receive
only direct `EXECUTE` plus schema `USAGE`; cleanup revokes those rights before
dropping the role and its PostgreSQL 17 automatic administrative edge. A
networkless PostgreSQL 17 test proves exact ledger-96 installation, Q1â€“Q8, one
synthetic read-only canary, unchanged business counts, negative privilege
checks, deterministic cleanup and fail-closed replay and drift. STAGING and
PRODUCTION selectors remain closed; there is no activation or remote execution
in this draft. See
[`evidence/RA-004-CONSOLIDATED-SUPABASE-OWNERSHIP-ARCHITECTURE.md`](evidence/RA-004-CONSOLIDATED-SUPABASE-OWNERSHIP-ARCHITECTURE.md).

**Final consolidated staging activation:**
`ATTEMPT_CONSUMED_FAILED_TERMINAL_PLATFORM_LIMITATION`.
The one-shot activation applied only the reviewed consolidated migration and
advanced the staging ledger from 96 to 97. Q1â€“Q8 then failed closed on
`RA004_PREFLIGHT_LEDGER_UNKNOWN` because the PostgreSQL RPC ledger fingerprint
did not match the selector/runtime fingerprint for the same 97 rows. Canary was
not run. The evidence session and window are closed; bounded emergency cleanup
verified the temporary role and membership absent. Compatibility and the
consolidated migration are now recorded as already applied; every older RA-004
interface migration and the production selector remain closed. See
[`evidence/RA-004-CONSOLIDATED-OWNERSHIP-ACTIVATION.md`](evidence/RA-004-CONSOLIDATED-OWNERSHIP-ACTIVATION.md)
and
[`evidence/RA-004-CONSOLIDATED-STAGING-ATTEMPT-CLOSEOUT.md`](evidence/RA-004-CONSOLIDATED-STAGING-ATTEMPT-CLOSEOUT.md).

**Canonical ledger fingerprint contract:** `READY_FOR_FINAL_REVERIFICATION`.
The exact 97-row terminal staging ledger is reconstructed locally and frozen as
a neutral `{version,name}` fixture. `RA004_LEDGER_V1` projects only those two
fields, sorts by UTF-8 version then name, assigns logical ordinals and hashes one
canonical UTF-8 JSON document. The same exact ledger now produces
`bbfc25a25826ebfd4901941099903921e1f5adeb9d952eb6aa93c64939e3849c`
in Node.js and the unchanged PostgreSQL 17 RPC. The former selector hash
`1692043d963e98570cd69ea2f46654c35f35a78f26c35b3d96e04751d528331c`
was SHA-256 of the non-canonical raw JavaScript row array. Historical closeout
evidence remains immutable; the failed preflight remains failed, the canary was
not run, both selectors remain closed and no retry is authorized. See
[`evidence/RA-004-CANONICAL-LEDGER-FINGERPRINT-CONTRACT.md`](evidence/RA-004-CANONICAL-LEDGER-FINGERPRINT-CONTRACT.md).
The reviewed GTIN production release now distinguishes an already-applied
historical migration from the current pending authorization set: it verifies
the approved local migration SHA, hashes the 221-row ledger explicitly in the
`PRODUCTION` domain, proves the required schema, returns `ALREADY_PRESENT` with
zero writes and cannot redeploy that migration. An absent GTIN ledger row fails
closed as `NOT_CURRENTLY_AUTHORIZED`; the pending Fit House migration does not
authorize GTIN.

**ACL/RLS diagnostic staging activation:**
`ATTEMPT_CONSUMED_FAILED_TERMINAL`.
One bounded `REPEATABLE READ READ ONLY` staging transaction proved the durable
RPC grants, ownership, forced RLS and four RA-004 policies match their closed
contract. The failure was a false positive in the aggregate check: effective
privilege helpers counted safe managed-platform access inherited through
PostgreSQL `PUBLIC` as a direct grant to the temporary RA-004 login. The
forward-only correction inspects explicit role ACL entries, retains every role,
RPC, RLS and policy guard, and gives every mismatch a distinct fail-closed code.
The subsequent authenticated activation established the private evidence
session and applied the correction once, advancing the staging ledger from 97
to 98. Its single preflight captured metadata but stopped on
`RA004_REVOKED_CREDENTIAL_RECONNECTED`; the canary was not run. A bounded
read-only catalogue readback verified the temporary role and membership
absent. The evidence session and execution window are closed, the activation
is non-replayable, and both selectors are closed. See
[`evidence/RA-004-ACL-RLS-DIAGNOSTIC.md`](evidence/RA-004-ACL-RLS-DIAGNOSTIC.md)
and
[`evidence/RA-004-ACL-RLS-AUTHENTICATED-ATTEMPT-CLOSEOUT.md`](evidence/RA-004-ACL-RLS-AUTHENTICATED-ATTEMPT-CLOSEOUT.md).
The systemic query-aware revoke-verifier correction is documented in
[`evidence/RA-004-QUERY-AWARE-REVOKE-VERIFIER.md`](evidence/RA-004-QUERY-AWARE-REVOKE-VERIFIER.md).

**Control-export provider identity correction:**
`ATTEMPT_CONSUMED_FAILED_TERMINAL`.
The provider-identity migration is present on staging at ledger 99. The bounded
preflight passed Q1â€“Q8. The one read-only canary failed before producing an
artifact, and the closeout serializer did not preserve its structured error
code. The forward-only
`20260928101000_align_ra004_control_export_provider_identity.sql` migration
accepts only the exact applied function shape, adds the live `session_user` to
the RPC response, preserves `SECURITY DEFINER`, the closed `search_path`, owner
and restrictive ACLs, and fails on replay or source drift. The coordinator now
uses the RPC's stable provider ID. PostgreSQL 17 proves the pre-correction
failure, corrected Q1â€“Q8 and read-only export, fail-closed identity drift, zero
business changes and closed selectors. See
[`evidence/RA-004-CONTROL-EXPORT-PROVIDER-IDENTITY.md`](evidence/RA-004-CONTROL-EXPORT-PROVIDER-IDENTITY.md).
The terminal staging attempt is recorded in
[`evidence/RA-004-PROVIDER-IDENTITY-STAGING-ATTEMPT-CLOSEOUT.md`](evidence/RA-004-PROVIDER-IDENTITY-STAGING-ATTEMPT-CLOSEOUT.md).
The system-level serializer correction and closed canary-only activation are
documented in
[`evidence/RA-004-FINAL-CONTROL-STATE-CANARY.md`](evidence/RA-004-FINAL-CONTROL-STATE-CANARY.md).

**LIVE SHADOW RUN NOT AUTHORIZED**

**Goal:** compare the candidate canonical pipeline with the existing 10 Reps
path, with zero business/control writes.

**Scope:** all 950 approved mappings; current safe/review partition; source,
identity, diff, guard and status parity.

**Out of scope:** cutover, approval creation, apply, queue publication and
baseline widening.

**Dependencies:** RA-002 and RA-003; owner-approved shadow window.

**Existing solutions checked:** shared Fit House engine profile, protected CSV
reader, 950-row manifest, current 935/15 evidence and onboarding fixtures.

**Acceptance:** deterministic parity or explained owner-approved differences;
zero DB writes; no leaked retailer condition in shared core; source failure does
not affect other retailers.

**Tests:** repeated shadow captures, missing-row, price, stock, identity,
collapse and concurrency fixtures; quick/full gates.

**Evidence:** paired artifact digests, row-level parity report, run IDs and
zero-write attestation.

**Rollback:** disable shadow invocation; existing path untouched.

## Retailer migration task template

Each RA-005â€“RA-015 task has the same mandatory contract:

- **Goal:** migrate exactly one retailer after shadow parity.
- **Scope:** connector/config/fixtures and routing for that retailer only.
- **Out of scope:** another retailer, shared guard weakening, identity cleanup
  without separate owner approval, historical-data rewriting.
- **Dependencies:** RA-004 and evidence-based owner sequencing decision.
- **Existing solutions:** named current connector, parser, manifest, validator,
  executor, postflight, watchdog and tests from `AUDIT.md`.
- **Acceptance:** shadow parity; owner-approved canary; per-row isolation;
  atomic apply; price-history parity; postflight/idempotency/watchdog pass;
  legacy path remains recoverable during observation.
- **Tests:** common harness plus retailer fixtures and every linked incident;
  quick/full gates and isolated integration where applicable.
- **Evidence:** before/after digests, exact scope, run/artifact IDs, production
  readback and no-unrelated-change proof.
- **Rollback:** route back to preserved legacy path; do not delete plans/history.

The IDs below do not establish order:

| Task | Retailer | Status | Additional required proof |
|---|---|---|---|
| RA-005 | Discount Supplements | `NOT_STARTED` | 109 automatic plus 47 residual offers; rename/ownership clarity for `creatine` workflow. |
| RA-006 | Dolphin Fitness | `NOT_STARTED` | one exact automated offer and two unresolved generic legacy identities. |
| RA-007 | eBay UK | `NOT_STARTED` | 237-scope API parity, Review Queue publication, post-apply source-drift closeout and batch workflow retirement decision. |
| RA-008 | Fit House | `NOT_STARTED` | all approved absence/OOS policies, ten deferred changes and removal of Fit-House logic from shared core. |
| RA-009 | GYM HIGH | `NOT_STARTED` | full catalogue atomic parity, legacy identity cases and recognized DB postflight. |
| RA-010 | Jon's Supplements | `NOT_STARTED` | reconcile dedicated production path with existing retailer-snapshot harness; four current reviews. |
| RA-011 | KIOR Health | `NOT_STARTED` | exact 11-row golden path and historical registration hash repair. |
| RA-012 | Predators Gear | `NOT_STARTED` | source access/readiness and owner decision before any apply; 47 stale offers. |
| RA-013 | Simply Supplements | `NOT_STARTED` | Shopify versus historical Awin policy boundary, threshold shipping and aggregate price confirmations. |
| RA-014 | 6 Pack Supplements | `NOT_STARTED` | 506-row WooCommerce parity and consolidation of extensive family/review machinery. |
| RA-015 | Whey Okay | `NOT_STARTED` | resolve missing mapped-source fingerprint row; EKM parsing and 589 automatic/legacy scope boundary. |

## RA-DECOMMISSION â€” Remove old paths and exceptions

**Status:** `NOT_STARTED`

**Goal:** remove only fully migrated runtime paths and expired exceptions.

**Scope:** dead workflows/scripts/config branches after every applicable retailer
passes observation.

**Out of scope:** data/history deletion, active plans or owner-deferred scope.

**Dependencies:** RA-005â€“RA-015 verified and RA-OBSERVE complete.

**Existing solutions checked:** workflow archive pattern, quality manifest,
control ledger and exception inventory.

**Acceptance:** no active reference/session; one importer/approval/executor path;
exception removal condition met; tests/docs updated; owner approval.

**Tests:** repository reference scan, quick/full/integration gates, production
readback and rollback rehearsal.

**Evidence:** removal manifest, commit/run/artifact IDs.

**Rollback:** restore routing/code from tagged pre-decommission commit; preserve
DB history.

## RA-OBSERVE â€” Production observation period

**Status:** `NOT_STARTED`

**Goal:** prove stable operation across owner-approved time and event coverage.

**Scope:** scheduled runs, review backlog, source failures, commercial changes,
postflight/idempotency, watchdog and cross-retailer isolation.

**Out of scope:** feature additions or threshold widening.

**Dependencies:** migrated retailers active; duration decided in RA-001.

**Existing solutions checked:** Actions artifacts, watchdog, Review Queue and
price-history observation mechanisms.

**Acceptance:** required consecutive runs and event cases pass; no unexplained
status; no silent row; no unrelated retailer blockage.

**Tests:** scheduled live evidence plus read-only production checks.

**Evidence:** observation ledger with every run/artifact digest.

**Rollback:** route affected retailer back independently.

## RA-CLOSEOUT â€” Programme verification

**Status:** `NOT_STARTED`

**Goal:** verify the entire programme and freeze the final architecture record.

**Scope:** contracts, all retailer routes, safety invariants, legacy removal,
documentation and operational ownership.

**Out of scope:** new catalogue/SEO features.

**Dependencies:** all migration tasks, RA-DECOMMISSION and RA-OBSERVE verified.

**Existing solutions checked:** all evidence ledgers and production readbacks.

**Acceptance:** one canonical pipeline; one diff/validator/approval/executor
contract; no unauthorized retailer branch in shared core; all incidents covered;
full gates and independent live verification pass; owner signs closeout.

**Tests:** `verify:project`, quick/full/integration as applicable, contract and
workflow inventory, live read-only watchdog/postflight.

**Evidence:** final commit, CI/live run IDs, artifact digests and owner approval.

**Rollback:** retained release tag and per-retailer routing rollback until owner
ends the rollback window.

## Owner decisions recorded for RA-001

Marek approved on 2026-09-23:

1. `retailer-offer-sync` as the common spine, retaining the existing guarded
   write/control mechanisms and later incorporating snapshot/replay contracts;
2. Model B in principle, with no current auto-safe class, threshold, automatic
   apply or production permission authorized;
3. the separate source/change/execution/run/alert/action taxonomy, including
   `PASS_WITH_REVIEW`, `SKIPPED_EQUIVALENT_ACTIVE` and narrowly scoped
   `FAILED_SYSTEM`;
4. 10 Reps as the first shadow-only pilot and KIOR as the first small later
   cutover candidate, both behind later tasks and separate execution authority;
5. evidence-based legacy-removal gates, with no removal currently authorized
   and GYM HIGH plus Predators Gear remaining deferred.

The unresolved Whey Okay fingerprint cause, Predators source availability,
active plan/session/lock/approval inventory, exact future auto-safe classes,
future GYM HIGH disposition and eBay/GYM event coverage remain explicit future
dependencies. They do not block RA-001 closeout, but block the affected later
migration or activation until resolved. RA-002 is not started by these decisions.

## 8 November 2026 owner-authorized schedule pause, PR #508 merge and one read-only attempt

**Current authority for this release (supersedes earlier checkpoint permissions):**
the owner authorizes a minimal reversible schedule-protection PR and its normal
merge, then the exact approved PR #508 head
`d46f6c647a3e92140a522c24e14037a8f626cc9e`, then exactly one ordinary manual
main dry-run and independent before/after read-only production evidence. No
apply, mapping change, migration, recovery, replay or second source dispatch is
authorized. PR #508's head must remain unchanged. The previous source run
`42510124005` is historical BLOCKED evidence, not replay authority.

**SIX_PACK_SCHEDULE_PAUSED_PENDING_OWNER_APPROVAL** records an explicit owner
pause, with no automatic expiry. Cron `17 3 * * *` remains registered and
workflow_dispatch remains available. The main `six-pack-offer-refresh` job
and downstream `refresh-review-queue` now require workflow_dispatch at the
job boundary; schedule admits neither. The separate reviewed apply job already
requires workflow_dispatch plus apply-reviewed and remains unchanged. Thus
schedule cannot reach source capture, approvals, executor, control/history or
Review Queue publication, even with nonempty downstream outputs. No entire
workflow is disabled. No permissions, executor, approvals, data or other
retailer workflow is modified.

The existing workflow-retirement regression evaluates every job for scheduled,
manual, non-main and unrelated events; evaluates each write/idempotency step
for manual dry-run; checks downstream needs and all artifact bindings; and
confirms the sole active direct Six Pack executor workflow. No test file is
added/removed/renamed, so the existing 355-file inventory seal remains valid.
The shared Review Queue worker's registered execution adapters are audited
separately; no other retailer or worker is paused.

This checkpoint is appended to preserve a clean merge of the exact approved
PR #508 tree; its earlier release-permission paragraphs are historical.
Protection must be verified on main before #508 merge, and again on final main
before the single dry-run. Exact CI/run/merge receipts and production readbacks
are retained in the release evidence and final report. No RESTORED status is
claimed without an authorized apply, postflight and idempotency.

Restoration requires a separate explicit owner decision, a fresh writer/plan
inventory and a normal reviewed change restoring schedule admission in both
job conditions, with regression and CI evidence. Do not remove this protection
after the dry-run, and do not add an expiry, flag system or scheduler.
