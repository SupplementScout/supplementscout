# Sprint10: two existing Optimum Nutrition product pages

Status: LIVE VERIFIED. Owner approval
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

Quick1644/full4677 PASS, zero failures and3 existing archive skips. TypeScript,
ESLint (zero errors/five existing warnings), production build, inventory377
and Guardian PASS. Independent presentation67 PASS. All66 compiled JS/CSS files
retain identical hashes/bytes after normalising only the three standard build-ID
manifest paths:1060498bytes before/after. Local3views x4widths and keyboard PASS.

## Existing measurement and future windows

Reuse settled GSC UK/gbr web FINAL,5September–5December2026: product342 has
45impressions,0clicks,20.8averageposition; product17 has21/0/28.8. The28-day
baseline8November–5December has product342:27/0/CTR0/23.7; product17 has no
reported page rows, with CTR/position N/A.
Do not interpret a small zero-click sample as a proven metadata cause.

The existing outbound30-day read at2026-12-08T19:00:21.172Z reports342:
9raw requests/3likely-human/6unknown;17:39raw/0likely-human/39unknown.
These are not UK organic customers or sales. Existing source_page identifies
product_best_offer/product_offer_list, not the original organic landing.
Organic landing attribution and confirmed commissions remain UNKNOWN.
Recognisable affiliate parameters/hosts do not establish an active agreement.

Sprint10 T0 is2026-12-08T19:43:05.670Z, the correct Production READY time,
confirmed by positive public readback. Keep a separate follow-up for each URL.
First7/28 complete GSC date windows:9–15December2026 and
9December2026–5January2027. Read no earlier than19December/9January and require
FINAL data through the window end plus evidence of a post-T0 Google crawl.
Confirm GA4 property timezone for its own series. Reuse existing read-only
GSC performance/inspection, available GA4 landing/session-source and outbound
reports, and actual affiliate reports if available. Measure UK impressions,
clicks, CTR, average position, new product queries, organic landing sessions,
retailer outbound clicks and confirmed commission separately. Missing attribution
is UNKNOWN, not zero; no new dashboard, collector, event or schedule.

## Release and independent public verification

Implementation PR611 exact head `ebc580ff235d887bd2bb30d8050690938aa7c008`
was normally squash merged as `755a782fa41238b2fc69d18b93efef304f2560ac`,
with identical tree `563e9940741e1330ec5ff5c482fdd92e89097f11`.
PR Quality Gate48143245007, Guardian48143245014 and GitGuardian SUCCESS;
squash main Quality Gate48145240515 and Guardian48145240119 SUCCESS.
Integration is correctly skipped for this non-SQL scope. No force/admin bypass,
direct main push, permission or branch-protection change.

Automatic Git/main Production `dpl_6a8Eif3CccWyPcHz6DezyFUDtD2D`, project
`prj_nvEdQJHTuwd1QA2KhLCshs7a9p7c`, is READY at the T0 above with www/apex
aliases. Primary exact-marker HTTP200 readback completed19:45:06.130UTC;
independent public verification passed19:50:34.949UTC and hydrated visual/
keyboard verification20:01:04.046UTC. Both approved descriptions and summaries,
title/H1/OG/Twitter/canonical/default robots, schema and tracked variant/retailer
links pass. Product schema changes only its existing description where eligible.
Each target occurs once in sitemap, with no parameter entry; all16 existing
guides and the single /guides hub entry remain present.

Independent actual Chrome:3views (both canonical URLs and exact715) x1440/768/
390/320px PASS, with no horizontal overflow or runtime exceptions. Native
Tab/ShiftTab/Enter and visible focus PASS after local non-essential-cookie
rejection. Trusted Enter switches the existing retailer selector715 to716,
updating /go/21 to /go/1513; GBP21.57+GBP3.99=GBP25.56 remains correct. No
retailer redirect/analytics or business-data write is sent. All10 protected
main texts (SEO20, six Experiment01 pages, Sprint08two and Sprint09guide) are
identical before/after; all other product/guide source remains unchanged.

At independent readback,342 has2 fresh offers/2 named retailers and17 has12/4,
all with recorded delivery. Product17's default remains unpriced; the existing
exact-flavour selection works. These are dated observations, never hardcoded
prices or counts. Missing per-tablet/serving/ingredient proof remains withheld.

Public9JS+1CSS assets retain764667bytes:8JS files are raw-byte-identical, while
the runtime and CSS differ only by the exact old/new deployment ID. Replacing
only that marker reproduces the entire prior hashes. Seven same-client warmed
full-body GETs each give medians of1069.30→732.50ms for product342 and
1683.64→1746.69ms for product17, within their predeclared1703.95/2625.46ms
guards. Together with identical compiled
assets and read traces, no material release performance regression is found.
These lab observations do not establish field CWV/INP or global DB telemetry.

Free GSC inspection confirms both submitted/indexed with matching Google/base
canonicals and allowed indexing. Last crawls remain13October17:39:01Z for342
and24September03:25:16Z for17, before T0. Recrawl of the new copy and any traffic/
revenue effect remain unconfirmed; no indexing submission is made. Final
documentation-only CI/main/deployment receipts are attached to the normal
evidence closeout PR; they do not reset T0 or change application scope.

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
