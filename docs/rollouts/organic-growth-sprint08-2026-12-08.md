# Sprint08: existing category search intent

Status: CODE COMPLETE, RELEASE PENDING. Owner-approved8December2026, based on
main83b5cc53d11560e95f07fef94dcd2cf88e86e910 and the completed read-only brief.
One coherent implementation PR; no repeat keyword/competitor research.

## Exact approved scope

`/protein-bars` title: `Cheap Protein Bars UK: Compare Pack Prices`.
Description: `Compare cheap protein bars from tracked UK retailers. Check exact singles and multipacks, recorded delivery costs, stock and when each offer was checked.`
H1 remains `Compare Protein Bar Prices UK`. Existing British-English SSR copy
now distinguishes delivered pack cost from a unit price before the product list;
the visible `Lowest delivered pack total` link uses the existing
`/protein-bars?sort=delivered_total` with prefetch=false. Its existing noindex,
follow/base-canonical contract stays intact. The short FAQ does not infer a
discount from an RRP. The historical noindex-on-coverage sentence is replaced
with the current stale-price withholding rule; lifecycle behavior is unchanged.

`/whey-protein` changes only the returned meta description:
`Compare UK whey protein prices including known delivery. Check exact packs and flavours, with cost per kg and per 25g protein where verified.`
The old description constant remains for OG/Twitter and CollectionPage schema.
Title, H1, content, ranking, nutrition and all other metadata stay unchanged.

No calculator, pack_count arithmetic, static prices, new route/dependency/client
code/component, query, source fetch, workflow, retailer, schema architecture or data change.
The implementation branch alone disables Vercel Preview using the existing map.
SEO20 `/brands/per4m` stays frozen. Product Usefulness01 treatment745/407/132 and
controls37/790/403 remain untouched through29December. Existing16 guides,
25-topic backlog and gummies#16 HOLD remain untouched. Migration baseline276;
Phase A remains paused. PR602–606 are not reopened.

## Local proof

Focused existing page suites:29 PASS. No testcase/file added, removed or renamed;
the377-file quality inventory is unchanged. Exact whey OG/Twitter/schema
preservation and bars metadata/sorted-canonical/prefetch checks are asserted.
The independent release-verifier role reviewed the actual diff and confirmed
the local boundary. It does not mark the release LIVE before public readback.

Existing isolated render benchmark reuses the retained8December15:27 read-only
catalogue snapshot, with its clock frozen. The local fixture transport accepts
the current loader's existing category.eq OR term; application queries are not
modified. Both pages retain identical cold query shapes/counts2-to-2 and client
boundary props. Bars retains11 byte-identical article fragments (including its
decision answer) and31 identical product links. Whey retains its complete
253297-byte body. Bars SSR HTML grows by917 bytes of text/link markup. Observed
warm medians: bars12.65 to13.19ms; whey13.97 to13.11ms. These are isolated static
SSR lab observations, not field CWV or production-wide database telemetry.
Quick1644/full4673 PASS, zero failures/three existing archive skips; TypeScript,
ESLint (zero errors/five existing warnings), build, inventory and Guardian PASS.
All63 production-build JS/CSS chunks retain the same filenames, sizes and hashes
(1059885bytes combined). Static SSR/browser layout checks pass both routes at
1440,768,390,320px without horizontal overflow or runtime exceptions. Hydrated
production interaction and final release receipts remain pending.

## Existing measurement contract

GSC baseline: free connected first-party API, UK/gbr, web, FINAL,
8November–5December2026. Page/date totals and separately retained visible query
rows are distinct; query-row sums are not whole-page totals. The final7-day
baseline is29November–5December. These are pre-publication observations.

| Page | Baseline | Impressions | Clicks | CTR | Weighted average position |
| --- | --- | ---: | ---: | ---: | ---: |
| /protein-bars | 7 days | 14 | 0 | 0% | 52.14 |
| /protein-bars | 28 days | 39 | 0 | 0% | 24.59 |
| /whey-protein | 7 days | 33 | 0 | 0% | 30.30 |
| /whey-protein | 28 days | 177 | 1 | 0.565% | 29.84 |

The owner's wider three-month named-query evidence remains research context,
not this28-day page-total baseline. No volumes or paid SERPs were fetched again.

Actual publication T0: pending verified Production READY/public readback.
If published8DecemberUTC, first full-day windows are9–15December2026 (7days)
and9December2026–5January2027 (28days), labelled as UK calendar dates.
GSC uses America/Los_Angeles calendar dates; its boundary differs from UK dates
by8hours in winter. GA4 uses its existing property timezone, which the retained
weekly artifact does not expose; confirm it before extracting the future window.
Fetch no earlier than19December/9January respectively, and verify
FINAL data actually reaches each window end; the dates do not guarantee it.

For each page separately, use existing free GSC inspection/performance readers:
last crawl versus T0; UK impressions, clicks, CTR, average position; visible
new shopping queries against the retained pre-release query list. Inspect does
not request indexing. No new scheduler, dashboard or monitoring is introduced.
The existing growth-analytics-report workflow/GA4 and outbound reports remain
the read paths for organic landing sessions and retailer_offer_click. Server
outbound source_page describes product_best_offer/product_offer_list, not the
original organic landing; it cannot establish that attribution alone. Existing
automated/bot classifications and operational search-referral exclusions stay
intact. Confirm commissions only from an available actual affiliate report;
parameters in offer URLs are not revenue evidence. The retained existing weekly
artifact from run47930331564 covers30November–6December: sitewide organic58
sessions/0 retailer-offer clicks, with no landing-page dimensions. Those totals
are not assigned to either category. Per-page organic sessions/outbound attribution
and confirmed commissions are currently UNKNOWN. Use the existing GA4 landing
page/session-source reports when available, filtered separately for each exact
landing path and UK/Google organic; no collector/dashboard change is included.

Google may rewrite snippets; require a post-T0 recrawl before judging the copy.
Small samples, Christmas seasonality and ordinary coverage changes prevent
attributing a movement solely to this release. No future outcome is claimed.

## Release and live verification

Pending successful local/CI gates, normal exact-head squash, correct automatic
Production and independent readback. The companion JSON and implementation PR
record the exact head, squash/deployment/timestamps and verification receipts.
No Google submission, data write, outreach, paid credits or next research task.
