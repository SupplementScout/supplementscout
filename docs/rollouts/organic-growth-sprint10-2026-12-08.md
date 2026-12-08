# Sprint10: two existing Optimum Nutrition product pages

Status: implementation in progress; publication and T0 pending. Owner approval
on8December2026 covers these two completed research briefs, one coherent PR,
required gates, normal squash merge and automatic Production. Base main:
`5cf83c804687e92dd7af4377c327cf234bef4fb7`; starting Production:
`dpl_6Vw9SSLq3v8Vs7VTu5co2gnaTxX1`, READY for that exact main. No new research.

## Approved copy and existing architecture

- Product342, canonical `/product/optimum-nutrition-opti-men-90-tablets`,
  existing active variant341. Description:
  `Compare Optimum Nutrition Opti-Men 90 Tablets prices in the UK. Check current retailer offers, recorded delivery costs and the total before you buy.`
  Product summary:
  `Compare the 90-tablet pack using the product price and recorded delivery charge together. A lower item price can have a higher delivered total. Check the pack and current total at the retailer before ordering.`
- Product17, canonical `/product/optimum-nutrition-gold-standard-pre-workout-330g`.
  Description:
  `Compare Optimum Nutrition Gold Standard Pre-Workout 330g prices in the UK. Choose a flavour and check retailer offers, recorded delivery costs and totals.`
  Product summary:
  `Choose the flavour of the 330g powder before comparing offers. Compare the same flavour and pack, including recorded delivery, and check when each price was checked. Other Gold Standard pre-workout packs or formulations should not be treated as equivalent.`

Only existing productPresentation.ts entry points change. Each text requires
the exact product ID/name/brand/category; no new helper, override layer or SEO
registry. Metadata descriptions stay separate from body summaries. Existing
Product description receives the summary where Product schema already qualifies;
no schema structure, offer or eligibility rule changes. Existing title/H1,
canonical, robots/default indexability, variant aliases, selectors, query shapes,
history, delivered arithmetic, units, tracking and affiliate paths are preserved.
No prices or retailer counts are embedded in the copy. No health/dose claims.

Product17's canonical default may have no fresh offer while exact flavours do.
The copy asks the visitor to choose a flavour. It does not fix, hide or change
the default-variant state, assert a particular flavour is available, or compare
different formulations. No serving/caffeine facts are imported from competitors.
Product342 has no approved per-tablet/per-serving metric; none is invented.

One existing application helper and one existing test file implement the change.
Three ledger/evidence files record this release. The one vercel.json entry
disables Preview on this implementation branch through its existing map; main
Production remains automatic. No dependency, component, client JS, API, query,
calculator, cache, route, migration, catalogue or automation change.

## Local verification

Focused product presentation/offers/schema suites:119 PASS, zero failures/skips.
The four new cases in the existing presentation file assert approved copy,
identity mismatch fallback, title/H1/canonical/OG/Twitter, Product description,
dynamic prices, tracked links and the default-without-offer flavour selector.
Existing protected product cases remain intact. Test inventory is file-based;
no test file added/removed/renamed, and the existing sealed inventory is reviewed.

Read-only identity preflight at2026-12-08T19:24:46.011Z confirms both active,
unmerged canonical products and active variant341. The retained two-product
snapshot uses transaction_read_only=on and ROLLBACK; business writes0. Paired
actual-source SSR with a frozen clock confirms byte-identical markup after
normalising only the approved summary/schema description. Canonical17 and
exact715 retain5/6 loader calls; canonical342 retains5. Metadata changes only
the approved description/OG/Twitter. All236 other products in the completed
research snapshot retain identical helper summary/metadata outputs.

Quick/full/build/CI, independent local/layout verification and public release
evidence are pending and must pass before LIVE VERIFIED is recorded.

## Existing measurement and future windows

Reuse settled GSC UK/gbr web FINAL5September–5December2026:342 has45impressions,
0clicks,20.8averageposition;17 has21/0/28.8. The28-day baseline8November–5December
has34227/0/CTR0/23.7;17 has no reported page rows, with CTR/position N/A.
Do not interpret a small zero-click sample as a proven metadata cause.

The existing outbound30-day read at2026-12-08T19:00:21.172Z reports342:
9raw requests/3likely-human/6unknown;17:39raw/0likely-human/39unknown.
These are not UK organic customers or sales. Existing source_page identifies
product_best_offer/product_offer_list, not the original organic landing.
Organic landing attribution and confirmed commissions remain UNKNOWN.
Recognisable affiliate parameters/hosts do not establish an active agreement.

Record a real UTC T0 only after correct Production READY and positive public
readback; preserve a separate product baseline and follow-up for each URL.
Use the first full GSC Pacific date after T0 for7/28 complete dates and require
FINAL data through the window end plus evidence of a post-T0 Google crawl.
Confirm GA4 property timezone for its own series. Reuse existing read-only
GSC performance/inspection, available GA4 landing/session-source and outbound
reports, and actual affiliate reports if available. Measure UK impressions,
clicks, CTR, average position, new product queries, organic landing sessions,
retailer outbound clicks and confirmed commission separately. Missing attribution
is UNKNOWN, not zero; no new dashboard, collector, event or schedule.

## Protected scope

SEO20 remains frozen/binding. SEO21–35 decisions and all six Experiment01 IDs
745/407/132/37/790/403 through29December remain untouched. Sprint08 T0 stays
2026-12-08T16:35:25.101Z and Sprint09 T0 stays2026-12-08T17:59:06.601Z, including
their pages and measurement windows. All16 guides, the hub and every other
product retain their source. Grenade remains reserve; CriticalWhey/ONWhey and
CreatineGummies remain HOLD. Migration276, PhaseA, Scheduler, ReviewQueue,
Gladiator, retailer automation, nutrition and freshness/qualification rules do
not change. No production business-data writes, Google submissions, paid credits,
outreach or follow-up research. Complete the bounded release and STOP.
