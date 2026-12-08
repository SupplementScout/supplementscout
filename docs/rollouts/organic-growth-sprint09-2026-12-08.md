# Sprint09: existing protein-budget guide

Status: LIVE VERIFIED. Owner approval8December2026 covers one
existing route, normal PR/squash and automatic Production after required gates.
Base main: `5de4a0548b2f728ff8548c6a60d5dfaf8d1b01b3`. Completed Sprint09
research and its bounded British-English brief are reused without new keyword,
competitor or data-readiness research. No new page or URL.

## Approved change

Route: `/guides/protein-powder-under-30`.
Title: `Cheap Protein Powder UK: Options Under £30 Delivered`.
Description: `Compare selected cheap protein powders under £30 delivered. Check exact packs, flavours and cost per kg, then explore current offers by protein type.`
H1: `Cheap protein powder in the UK: compare packs under £30 delivered`.
Intro: `Looking for cheap protein powder in the UK? Compare the full cost of the exact pack, including delivery. Browse current offers by protein type below, or check our small selection against a £30 delivered budget.`

The six existing whey/isolate/plant delivered-total and verified-value links
appear before the selected cards, each with prefetch=false. Copy distinguishes
item price, delivered total, powder cost/kg and protein cost/25g. Cards display
the existing row.pricePerKg through formatCurrency or an explicit missing-data
fallback. There is no new arithmetic. Existing strict exact-flavour nutrition
rules continue to withhold unsupported protein values. The small selection is
not presented as the cheapest entire catalogue or UK market.

The three pinned variants949/1623/1318, selection, £30-inclusive delivered
threshold, freshness, shipping, stock, prices, checked timestamps, source facts
and six exact product links are preserved. Existing readers, cache, components,
metadata/schema architecture and lifecycle stay unchanged. Updated page title
and description flow through existing OG/Twitter and WebPage fields. Base stays
live_verified/index-follow/self-canonical/one sitemap entry; arbitrary query
parameters remain noindex/follow/base-canonical. No Product/Review/FAQ schema.

One application file, one existing test and three evidence/checkpoint files are
planned. One additional file, vercel.json, only opts this implementation branch
out of Preview using its existing deployment map. Main Production stays automatic.
No dependency, client code, new query, fetch, calculator, API, cache layer or
migration. No other guide or guide-library card is changed.

## Local evidence

Focused existing guide/control suites:33 PASS, zero failures/skips. Assertions
cover exact metadata/H1/intro, all6 links and their position/prefetch, £30 exact
boundary, variant IDs, missing weight/nutrition and unchanged schema/lifecycle.
No test file/case added, removed or renamed; inventory reseal is unnecessary.

Paired rendering reuses the existing benchmark and retained READ ONLY snapshot
from2026-12-08T17:05:07.136Z with the clock frozen. No database/network access
occurs in the pure rendering comparison. Cold query shapes/counts are identical
2-to-2, as are client-boundary props. All3 original product cards are byte-identical
after excluding only the new £/kg paragraph; all6 exact product links match.
Warm static SSR medians4.21-to-5.07ms; HTML11016-to-13982bytes. These are local
lab observations, not field CWV or production-wide query telemetry. Quick1644/
full4673 PASS, zero failures/three existing archive skips. TypeScript, ESLint
(zero errors/five existing warnings), build, inventory and Guardian PASS.
After the successful full build, all63 JS/CSS chunks retain identical filenames,
sizes and SHA256 hashes:1059885bytes before/after. Four-width static SSR layout
and keyboard checks PASS at1440/768/390/320px, with no horizontal overflow,
prefetched sort requests or browser exceptions. Independent local scope and33
focused checks PASS. Exact-head CI and hydrated Production verification also PASS.

## Existing measurement

Owner-confirmed Keyword Planner UK/English bands are context, not a new spend
or precise search volume. Similar queries are not summed. GSC UK/gbr FINAL
5September–5December: cheapest protein powder14impressions/0clicks/50.9 average.
Exact target-page date totals8November–5December:21impressions/0clicks/CTR0/
46.81 average. Nine days predate its17November publication; only19 live days
are present, not a complete28-day live baseline. Last7 dates29November–5December:
4impressions/0clicks/50.50. Query rows and page totals are distinct.

Sprint09 publication T0:2026-12-08T17:59:06.601Z (correct Production READY);
first complete public readback17:59:47.790UTC, independent readback18:02:16.838UTC.
First7/28 full-day windows are9–15December2026 and
9December2026–5January2027. Read no earlier than19December/9January and require
FINAL GSC data through the window end plus a post-T0 crawl. GSC dates use PT;
confirm existing GA4 property timezone for its own full-day series.

Use existing free GSC inspection/performance for Google canonical, last crawl,
UK impressions/clicks/CTR/position and new cheap/cheapest/budget/comparison
queries. Use existing GA4 landing/session-source reports, when available, for
the exact guide path and UK Google organic, product views and retailer_offer_click
in the same session. Existing weekly GA4 artifacts are sitewide; OpenSEO GA4 is
not connected. Per-page attribution is UNKNOWN, not zero. Existing server
outbound source_page identifies product_best_offer/product_offer_list, not
the original organic landing, so its counts cannot establish that attribution.
Recognisable referral/campaign parameters or affiliate hosts do not establish
an active agreement or a commission. Confirm revenue only in an available real
affiliate report. No new dashboard, events, collector or report schedule.

Assess observed acquisition first, then a genuinely observed landing-to-product-
to-retailer path, then confirmed commission. These are decision criteria, not
traffic/conversion forecasts. With no recrawl, insufficient observations or
missing attribution, report inconclusive. Christmas seasonality, normal offer
freshness and concurrent Sprint08 observation prevent a simple causal claim.

## Protected scope and release boundary

Sprint08 T0 remains2026-12-08T16:35:25.101Z; its two pages and existing windows
are untouched. New incoming traffic through the guide links is a separate
intervention to record, not a reset of Sprint08 or SEO23 clocks.
SEO20 stays frozen; SEO21–35 decisions, Product Usefulness01 through29December,
all15 other guides, historical snapshots and the25-topic backlog stay unchanged.
Gummies stays HOLD. Retailer/Gladiator/nutrition/PhaseA systems are untouched;
migration baseline276 and PhaseA PAUSED remain. Production business-data writes0,
new paid credits0, Google submissions0 and outreach0.

## Release and public verification

PR [609](https://github.com/SupplementScout/supplementscout/pull/609) normally
squash-merged at2026-12-08T17:58:31Z. Reviewed head
`3fd8451e37bd955f4e6c50f1e2ee860532f1d54d` and squash
`2b64a55a9248e5d5fcd109c65237081cd58c5d72` share tree
`db8c76adfc0c6904ab828181623e5b6b9efc5c02`. PR Quality Gate48123634995,
Guardian48123635259 and GitGuardian SUCCESS; squash main Quality Gate48124649422
and Guardian48124649405 SUCCESS. Integration is correctly skipped for non-SQL
scope. No direct main push, protection change or force/admin bypass.

Automatic Git/main Production `dpl_6ShVwAHjV5oQY5ediv8nAW5Y5HpB` is READY for
that squash and project `prj_nvEdQJHTuwd1QA2KhLCshs7a9p7c`, with www/apex aliases.
Independent public GETs confirm the exact deployment marker, approved metadata,
H1/intro/OG/Twitter, WebPage/BreadcrumbList, base index/follow/self-canonical and
arbitrary-query noindex/follow/base-canonical. All6 destinations return200 with
the requested sort selected, noindex/follow and their clean base canonical.
The guide and all16 guide destinations occur once in sitemap; sorted queries
are absent. Protected whey/bars and two reference-guide metadata are unchanged.
Git confirms all15 other guide sources, shared readers and protected systems
remain unchanged.

Live variants949/1623/1318 retain delivered totalsGBP19.98/25.90/29.98 and
showGBP44.01/37.87/33.31 per kg. Independent checks reconcile item+delivery,
the pinned pack weights and current check timestamps. All3 unsupported protein
costs remain withheld. Prices are observations, never new hardcoded page copy.
Actual hydrated Chrome passes1440/768/390/320px: no horizontal overflow/runtime
exceptions, all6 tab stops in order, keyboard Enter reaches verified-value sort
and no sorted route prefetch occurs before activation. Existing cookie consent
is rejected locally; no analytics or retailer outbound request is sent.

Public CSS remains82734bytes with identical normalised SHA256; only the normal
deployment-ID query tags change. Same-client warm public GET median223.64-to-
225.80ms passes the predeclared435.46ms guard. Together with identical compiled
JS/CSS and2-to-2 read proof, no material release performance regression is found.
These lab observations do not establish field CWV/INP or global DB telemetry.

Free post-release GSC inspection still reports submitted/indexed, matching Google
canonical and last crawl2026-11-17T19:41:35Z, before Sprint09 T0. A recrawl of the
new copy and its traffic effect remain unconfirmed. No indexing request is made.
Companion JSON records the implementation receipt; exact final documentation-only
closeout CI/main/deployment receipts are attached to its standard PR. Stop after
that bounded closeout; no next research task or additional implementation.
