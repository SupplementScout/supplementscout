# SupplementScout SEO Execution Plan

**17 December 2026 — SEO, GEO and AI Search Growth closeout.** The owner asked
to stop this Goal after recording the current release and the remaining gates.
[PR #711](https://github.com/SupplementScout/supplementscout/pull/711) is **LIVE
VERIFIED**. Approved head `4579cd787ec39d9f9b39e2c9f53ed0b5282c0bb2`
was squash merged at 07:44:19 UTC as
`1f444b02bea996c5fefd85db76c2fbe5f10f8a73`, with exact tree
`466afadf74d251b9182ce64ea8e0b50f852e201c`.
[Vercel Production](https://vercel.com/supplement-scout/supplementscout/FfwVi2xen1a6nWRv2VsmVsc8ihz2)
was READY at 07:44:55 UTC and remains bound to the public domain at closeout.
[Main Quality Gate](https://github.com/SupplementScout/supplementscout/actions/runs/50003394967)
passed. The existing integration job was skipped by its normal configuration.
The public base and pair returned HTTP 200, shared the /compare canonical and
kept their index/follow and noindex/follow rules respectively. The tested pair
linked to exact variants 2881 and 979. The sitemap held one base entry and
robots.txt continued to point to it. In matching 08:00–16:00 UTC windows on
16 and 17 December, function TTFB p50 moved from 11.16 s to 63 ms and p95
from 16.37 s to 175 ms. Public 5xx moved from six to zero. A few slow responses
remained around hourly cache expiry, with a maximum of 17.13 s in the
post-release window. These observations establish a performance improvement.
Conversion and revenue effects remain unmeasured.

| Existing work | Release state and exact remaining gate |
| --- | --- |
| `/creatine` list structured data | Local branch `codex/creatine-list-structured-data-main-20261217`, commit `2ae3921e37a05fa76d36ddb11165d208e837b983`, based on #711. Quick and full verification passed, including 4,855 passing tests and three existing skips in full verification. Local SSR and public baseline checks establish the expected link-only ItemList, unchanged canonical and robots, and retained Product and Offer data on the control product cards. The one closeout GSC Web `final` check returned data through 15 December. The original SEO-32 copy and metadata release remains LIVE VERIFIED. For this separate schema repair, wait for **16 and 17 December to be final**, complete the exact-URL read for **20 November–17 December** against its original baseline, recheck current main, then obtain owner approval for the exact release candidate. After the ordinary CI, merge and deployment, verify the alias, base page, sort/filter variants, sitemap and three controls using the prepared public readback. Record Google URL Inspection after its next crawl. [SEO-32 rollout](rollouts/seo32-creatine-price-intent-2026-11-19.md) |
| GYM HIGH The Stacker offer-card wrapping | Local branch `fix/retailer-offer-card-wrap-20261217`, commit `f3489780a955b4d9ca375829400a0dc3c14c49b7`. Quick and full verification passed. The 1440 px control reduced the affected text from 13 lines to three. The shared component changes the layout on all six Experiment 01 cards. Wait for the **29 December 13:45:51 UTC** end and settled read of that existing experiment. Requalify on current main, request separate exact release approval and verify The Stacker plus all six controls after deployment. |
| SEO-20 PER4M title | Closed by owner decision: **No confirmed CTR improvement**. Keep `Compare PER4M Prices Across UK Retailers \| SupplementScout`. The first qualifying 28-day comparison reached 878 page impressions and 779 branded-query impressions. Page clicks were 3 → 2 and branded-query clicks 2 → 1. [Result and evidence](rollouts/seo20-per4m-title-experiment-2026-11-03.md#17-december-2026-experiment-closeout) |
| Other growth work | Audit evidence and local trials only, including exact packs, internal offer links, sitemap dates, structured research data and agent access. Seven studies were indexed in the sampled Google inspection and 29 source files were verified. The earlier IndexNow pilot returned 202 and Bing fetched its key. Bing Webmaster Tools pilot and coverage readback, GA4 Organic Search UK and approved commissions from partner reports remain outstanding. Existing offer-click events sent `is_affiliate: false` for tested partner offers. Signed-off commercial impact requires those data sources. |

Local receipts and test outputs are retained in
`tmp/seo-growth-qualification-20261216`, including
`compare-wydanie-produkcyjne-711-2026-12-17.md`,
`compare-osiem-godzin-po-wydaniu-2026-12-17.json`,
`seo32-creatine-odczyt-26-z-28-dni-2026-12-17.json`,
`creatine-public-readback-20261217.cjs` and
`stacker-kwalifikacja-2026-12-17.md`. The next manual continuation starts
with a single settled GSC read for /creatine and the owner release decision.
The existing roadmap order, route lifecycle, protected experiment windows,
retailer automation, schedules and data remain as recorded below.

The original commits and their full history are preserved on separate GitHub
backup branches: [creatine](https://github.com/SupplementScout/supplementscout/tree/backup/seo-geo-20261217-creatine),
[The Stacker](https://github.com/SupplementScout/supplementscout/tree/backup/seo-geo-20261217-stacker)
and [the initial closeout documents](https://github.com/SupplementScout/supplementscout/tree/backup/seo-geo-20261217-documentation).
Each backup branch disables automatic deployment in its own final commit. The
qualification receipts remain in the local evidence folder above.

| Retained qualification receipt | SHA-256 |
| --- | --- |
| `creatine-kontrola-wydania-2026-12-17.json` | `5bb939bc7d09ad9c880e22611040d13db3cbcdf66dec1075ea078d4e96da9439` |
| `creatine-schema-main-20261217-full.log` | `1ebff36eb46f51500f660c63eb8be9c8488271bedc5a449302d454a97d029b8f` |
| `stacker-layout-release-20261217.json` | `1399329ca0198d702ae147895f6b9aa5ec4ee5572ed4866720f1b32438ede74f` |
| `stacker-verify-full-20261217.log` | `de592bb5fe12f8bf7a0562983cd1656f3b60b9d5b1459a0ff2853c9bb604aa0d` |
| `seo20-decyzja-28-dni-2026-12-17.json` | `d8a2cd7677722084d04a0dc42c6ace222ddde05358fc021bee534ed019a2e5b5` |

**12 December 2026 Magnesium Phase E.** The physical-unit pricing and serving provenance correction and the two-example [Magnesium shopping study](rollouts/magnesium-supplement-price-study-2026-12-12.md) are live verified. The rollout records T0, the settled measurement windows and the Vitamin D handover. Protected category metadata and earlier T0s retain their existing status.

**12 December 2026 Protein Bars Phase E.** The narrow [PER4M shopping case study](rollouts/protein-bars-single-vs-box-price-study-2026-12-12.md) is live verified. The rollout records the provenance correction, publication T0, evidence and measurement windows. Sprint08 category metadata and its previous T0 retain their existing status.

**11 December 2026 Protein Data-Led Growth.** The narrow protein powder shopping study is live verified. The broad UK flagship remains HOLD. See the [publication evidence, measurement windows and handover](rollouts/protein-price-value-study-2026-12-11.md).

**11 December 2026 Sprint 12.** The UK creatine monohydrate powder price study is live verified. See the [publication evidence and measurement windows](rollouts/creatine-powder-price-study-sprint12-2026-12-11.md).

**9 December 2026 Sprint11 — production verified; minimal closeout:**
The unchanged six-fact artifact was archived/read back, authenticated-reviewed
as3859–3864 and guardedly applied only to1798/3608 on8December21:05:38.452UTC.
Independent after-state/provenance and stale-plan rejection PASS; no legacy
nutrient/flag or product changes.9December08:17UTC confirms6 facts/4 eligible
offers. PR613 exact85338abf normally squash merged asbf1c9248 with identical
tree7c1e6f2a. PR/main Quality Gate/Guardian and PR GitGuardian SUCCESS.
Correct Productiondpl_FuHqkbSkk3YKNDdFw5U6fnXvTNqZ READY/T0=08:47:03.509UTC.
Public HTTP readback08:49:32.853 and independent hydrated8-view readback
08:53:05.853UTC PASS:17 hub links, new route once/18 guide-hub sitemap URLs,
canonical/robots/schema, table keyboard controls and no article API/resource
errors. Local quick1650/full4683 include3 existing archive skips;5 prior lint
warnings remain. One route now records live_verified without changing robots
or sitemap eligibility. Permanent strategy below is deployed with the guide.
SEO20/SEO21–35, Experiment01,16 prior guides, migration276, Sprint08/09/10 T0s
and all protected systems stay unchanged. Separate7/28 complete GSC-day windows
are10–16December2026 and10December2026–6January2027, using settled final data.
Google currently reports the new URL and hub unknown; indexability is not
indexation or traffic. No extra enrichment/retailer refresh/paid credits/Google
submission/outreach. Finish only evidence/lifecycle closeout and STOP.
Evidence: [Sprint11 rollout](rollouts/data-led-growth-sprint11-2026-12-09.json).

## Permanent Data-Led Growth editorial strategy

**Binding owner decision, 8 December 2026; canonical strategy for all future SEO,
content, Digital PR and supplement-market research.** The Operating Plan remains
the overall project authority. This section owns the editorial policy; AGENTS.md
links here rather than duplicating it. Use the existing Sprint06 backlog for topic
selection, the lifecycle registry for routes and the existing nutrition/source/
approval and research-method contracts for evidence. No second backlog or CMS.

SupplementScout must become a trusted source of original supplement market data,
not another website publishing generic supplement content. Its ambition is to be
referenced by journalists, publishers, researchers, consumers and AI search engines
discussing UK supplements, prices and purchasing decisions. Become the source of
original data that other websites cite, rather than repeating existing information.

Five permanent principles govern commissioning and publication:

1. **Data first.** Establish reliable, verified evidence before writing. Retain
   exact identities, sources, observation dates, reproducible methods and honest
   limits. Clearly distinguish approved facts, manufacturer declarations, observed
   prices, editorial judgements and hypotheses. AI supports analysis and editing;
   it never substitutes for evidence or laboratory verification.
2. **Keyword demand first.** Check real demand, intent, organic competition and
   existing content before selecting a topic. Reuse completed research unless new
   evidence warrants revisiting it. Do not invent volumes/difficulty, add overlapping
   ranges or publish to increase article counts. Original Digital PR research may
   instead justify demand through evidenced media or user interest; record that
   rationale without fabricating keyword volume.
3. **Original research.** Prefer SupplementScout's own exact-product/variant
   analyses: delivered prices, preserved history, approved nutrients, serving/kg/
   ingredient-unit costs, retailer coverage and dated market observations. Publish
   useful findings that cannot be reproduced responsibly by generating generic
   prose without the underlying data. Do not copy competitor content or structures.
4. **Customer first.** Every paragraph must answer a concrete question, explain a
   meaningful uncertainty or help a purchase decision. Separate upfront whole-pack
   cash from consumption cost, price gaps from realised savings, and declared
   compound mass from actual ingredient equivalents. No unsupported health claims,
   market-wide generalisations or unverified retailer-independence claims.
5. **Commercial value.** State the plausible business purpose: qualified organic
   traffic, exact-product visits, retailer outbound clicks, potential affiliate
   revenue, natural backlinks, editorial/AI citations or domain credibility. Selection
   must remain fair to brands/retailers and independent of commission rates. Keep
   existing affiliate disclosure. An outbound click is not confirmed revenue.

Use this proportionate process within existing mechanisms:
**Keyword demand → Search intent → Organic competition → Existing-content check →
Original-data availability → Data verification → Customer value → Commercial value →
Editorial production → Quality assurance → Publication → Measurement.**
Completed checks are reused, not converted into repeated broad audits or bureaucracy.
One active implementation, existing owner approvals and guarded writes still apply.

Assess usefulness to journalists, editors, specialist publishers, buying-guide
authors, trainers, consumer organisations and AI search engines. Prefer original
statistics with clear tables, dated observations, verifiable sources, stable
canonical URLs, explicit methodology and sample limits. Do not buy backlinks,
exchange products for links, fabricate findings or present a selective sample as
the full market. Research findings do not authorise sending outreach.

Future research may examine delivered price gaps, protein-unit value, pack-size
economics, creatine formats, delivery thresholds, real promotional value or dated
monthly/quarterly price changes. These are directions, not a new backlog or standing
permission to commission articles. Every topic still passes existing selection,
evidence/readiness and publication controls. Sprint11 is the first concrete example:
two exact gummies/two powders, six explicitly reviewed facts, a reproducible named-
monohydrate denominator and a dated same-brand result with selective-sample limits.

After actual publication record its own UTC T0 and complete7/28-day reporting windows.
Use settled final UK GSC impressions/clicks/CTR/position, existing organic sessions,
product visits, retailer events and confirmed commissions. Record natural backlinks,
editorial and AI citations only with observable sources and dates; otherwise report
NOT MEASURED. Reconcile Pacific GSC days with the analytics reporting timezone.
No new dashboard/tracker/scheduler, paid query or automatic submission is implied.
Indexing, article/PR counts and passed tests are not business-growth results.

**8 December 2026 Sprint11 — exact gummy evidence prepared; publication HOLD:**
Existing Sprint06 backlog topic16 remains HOLD. All16 named exact variants in
8 gummy families were checked against current catalogue/mapped offers;2 qualify
at20:28:40.455UTC. Official exact-flavour pack images support6 pending weight,
serving-count and declared-monohydrate candidates for1798/3608. Two older Applied
product-level approvals remain distinct from exact-variant approval. Two approved
powder source sets are reused. One sealed local review package and British-English
manuscript are prepared through existing nutrition contracts; private archive URIs
are planned only, and no candidate store/review/plan/apply occurred. No route,
lifecycle, hub, sitemap, app code, PR or deployment change. No new T0; Sprint08/09/10
windows, all16 live guides, SEO20/SEO21–35, Experiment01, migration276 and protected
systems remain unchanged. Paid credits0; production writes0. One owner decision
on the concrete six-fact package is required before controlled nutrition execution.
Evidence: [Sprint11 preparation](research/creatine-gummies-vs-powder-sprint11-2026-12-08.md).

**8 December 2026 Sprint10 — two existing product pages LIVE VERIFIED:**
Owner-approved descriptions and Product summaries change only canonical
Opti-Men342 and GoldStandardPre-Workout17 through existing exact-identity
productPresentation guards. Title/H1/canonical/robots, variants, live offers,
units, tracking and schema structure remain unchanged. No new component,
query, client JS, dependency, URL or data write. PR611 exact-head normal squash
`755a782f` preserves the reviewed tree; PR Quality Gate/Guardian/GitGuardian
and squash main gates SUCCESS. Quick1644/full4677, TypeScript/ESLint/build/
Guardian and independent local/live verification PASS; three prior archive
skips/five lint warnings remain. Compiled assets and read traces are unchanged.
Correct Production `dpl_6a8Eif3CccWyPcHz6DezyFUDtD2D` READY/T0 is19:43:05.670UTC;
independent HTTP readback19:50:34.949 and hydrated four-width/keyboard checks
20:01:04.046UTC pass. Public assets764667bytes and both HTTP lab guards pass;
all10 protected main texts and16 guide sitemap entries remain unchanged.
First complete7/28-day windows are9–15December and9December–5January; require
settled FINAL data and post-T0 recrawl. Google still reports pre-T0 crawls;
traffic attribution and commissions remain UNKNOWN. SEO20, SEO21–35 decisions,
Experiment01, Sprint08/09 pages/T0 and all protected systems stay untouched.
Only minimal evidence closeout follows; no further research or implementation.
See [Sprint10 evidence](rollouts/organic-growth-sprint10-2026-12-08.md).

**8 December 2026 Sprint09 — protein-budget LIVE VERIFIED:**
One existing guide, `/guides/protein-powder-under-30`, gets approved cheap-protein
metadata/SSR copy,6 existing non-prefetching sort links before its cards and
presentation of existing verified £/kg. Variants949/1623/1318, £30-inclusive
eligibility, prices, nutrition gates, readers/cache and lifecycle stay unchanged.
Focused33 and paired retained-source render PASS: same2 reads,3 original cards
apart from the added £/kg paragraph and6 exact product links. Quick1644/full4673,
TypeScript/ESLint/build/Guardian PASS; three existing skips/five lint warnings.
All63 JS/CSS assets are byte-identical; local four-width/keyboard checks and
independent scope review PASS. PR609 exact-head squash `2b64a55a` shares the
reviewed tree; PR Quality Gate/Guardian/GitGuardian and squash main gates PASS.
Correct Production `dpl_6ShVwAHjV5oQY5ediv8nAW5Y5HpB` READY/T0 at17:59:06.601UTC;
independent public readback18:02:16.838UTC passes metadata/schema,6 sorting
destinations, prices/kg, canonical/robots/sitemap and actual four-width keyboard
QA with zero sort prefetch. Public warm GET223.64-to-225.80ms passes; no new URL
or system. Final docs-only closeout receipts are on its normal PR.
Sprint08 pages/T0/windows, SEO20 freeze,
SEO21–35 decisions, Experiment01 through29December and all15 other guides stay
protected. Migration276, PhaseA PAUSED, retailers and backlog/gummies HOLD stay
unchanged. Separate Sprint09 T0 only after actual publication; attribution
unknowns are not zeros. [Release evidence](rollouts/organic-growth-sprint09-2026-12-08.md).

**8 December 2026 Sprint08 — owner-approved two-page change LIVE VERIFIED:**
One bounded implementation changes existing `/protein-bars` metadata/SSR buying
copy and adds a non-prefetching link to its existing delivered-total sort.
Its H1, default ranking, exact variant links, calculations and lifecycle remain
unchanged. `/whey-protein` changes only meta description; OG/Twitter, schema,
title, H1 and the complete rendered body stay unchanged. Local focused29 and
independent scope review PASS; retained-data render parity confirms identical
2-to-2 read shapes and all cards/variant links. Quick1644/full4673 PASS, zero
failures/three existing skips; TypeScript/ESLint/build/Guardian PASS. All63
clientJS/CSS chunks are byte-identical, and local1440/768/390/320 layouts pass.
PR607 exact-head squash `e7b8bd37` has approved-tree parity; PR Quality Gate,
Guardian/GitGuardian and main Quality Gate/Guardian SUCCESS. Correct automatic
Production `dpl_9fvGNRctWbahGmTDgk1ZX6FrQoww` READY at16:35:25.101UTC; independent
public readback16:39:40.696UTC passes exact metadata, HTTP200, robots/canonical,
sort link, schema/sitemap,16 unchanged guides and hydrated four-width QA.
Live prices/variant links remain unchanged; ordinary source refresh increased
whey offer coverage324-to-326 between captures. Final docs-only closeout receipts
are on its normal PR. Owner-approved normal PR/squash/Production,
not new pages, pricing/nutrition/data/retailer changes or paid research.
SEO20 stays frozen/binding; Experiment01 and its six URLs stay protected through
29December. Sixteen guides and the existing25-topic backlog, including gummies
HOLD, remain unchanged. Migration276 and paused Phase A remain unchanged.
Use the existing measurement mechanism; record actual T0 after release and
separate7/28-full-day UK outcomes, with recrawl and attribution limits.
Evidence: [Sprint08 rollout](rollouts/organic-growth-sprint08-2026-12-08.md).

**7 December 2026 PR601 — owner-approved publication LIVE VERIFIED:**
Approved ce606dbcf17341b6f189c40b3883f8baf0137331 was normally squash merged as
cea7e6a82f2201bf00172d76b13123b6ff0bd9f7, with identical tree
88f4a2cc44083d61b7567d1c1136b86632ac06e7. Git/main Production
dpl_F7PMvMBnZeuYShJ1hKWF1g53kzTY is READY at 2026-12-07T16:11:30.922Z;
first public guide200 readback completed 2026-12-07T16:13:20.125Z.
Independent public verification passes new guide/library metadata, index/follow,
canonical/schema,16 guide links,17 unique sitemap entries,30 internal links,
four widths, native keyboard/table/menu controls and no new-page errors.
All15 prior guide metadata and six protected product pages are unchanged.
Approved CI/Guardian/GitGuardian and squash main CI/Guardian/Vercel pass.
Only the verified guide now changes launch_approved to live_verified; final
closeout gates and exact final commit/deployment receipts are recorded on PR601.
Article, snapshots, prices, variants, grouping, client code and readers stay
unchanged. SEO20 remains frozen/binding; SEO21–35, Experiment01 through29December,
PR576/597/598/599/600 and all retailer/nutrition/security controls are preserved.
Initial GSC: both URLs unknown to Google; indexability is not confirmed indexing.
No Google submission, business-data write, paid tool, outreach, social activity
or further content. This release supersedes prior Draft-only limits for PR601.
Finish the bounded lifecycle/evidence closeout and STOP. Evidence:
docs/rollouts/content-growth-sprint07-2026-12-07.md and companion JSON.


**7 December 2026 Content Growth Sprint 07 — bounded owner-authorised Draft:**
The latest owner request permits free public/first-party research and one
focused Draft after reviewing the existing25-brief backlog. One matched-flavour
guide qualifies; samples, RTD and weaker alternatives remain evidence-gated.
This supersedes earlier no-next-sprint wording only for this scope. Preserve
PR600 and all15 published articles; the existing /guides index gets one link.
PR601 pre-release preparation changes only this route to launch_approved:
index/follow and one emitted sitemap entry in the prepared build. Arbitrary
parameters remain noindex with the base canonical. This is not publication
approval; PR601 stays Draft and branch deployment remains disabled. SEO20 remains
frozen/binding; SEO21–35, Experiment01 through29December, PR576/597/598/599/600
and all catalogue/nutrition/retailer/security controls retain their states.
No merge, deployment, production business-data write, offer refresh, Google
submission, paid credit, private external export, outreach, social activity or
schedule. The existing Sprint06 backlog remains the editorial source of truth;
validation and Draft handoff: docs/rollouts/content-growth-sprint07-2026-12-07.md.
Stop after the justified Draft; publication needs a later owner decision.


**7 December 2026 PR600 — owner-approved production release LIVE VERIFIED:**
Exact reviewed 1b9b21af0e1079cd4d4ce26b164a5e3ab545ad02 was ordinarily squash merged as
038d69fc12d460bccf1db2178122b57536548492; tree761c35e914c0f87b1a136aa27645fbb930985eea
is identical to the approved tree. Existing checks pass; no force/admin bypass
or branch-rule change. The owner's explicit correction confirms absent branch
protection is not a prerequisite. Automatic Git/main Production dpl_Gtgu9CvmF3rxhm2Q9iPzhNmyv9eD
is READY at 2026-12-07T12:47:45.174Z; first public hub200 readback completed
2026-12-07T12:49:10.464Z. Independent public QA verifies the three new
routes,15 guide destinations,16 unique guide/hub sitemap entries, exact735/1020
links, query noindex/base canonicals, JSON-LD and homepage desktop/mobile/footer
discovery. All13 prior guide metadata and six protected product routes pass;
four widths and keyboard/table/menu QA pass with no new-route resource errors.
Fresh focused115 and Guardian pass; approved quick1633/full4661, TS/ESLint/build
and reviewed GitGuardian pass. Squash main full/Guardian/Vercel CI pass.
Minimal lifecycle/evidence closeout is gated separately before its main push.
Only the three verified routes now become live_verified; no article, price,
nutrition, snapshot, dependency, importer or new runtime reader change.
SEO20/SEO21–34, Experiment01 through29December, PR576/597/598/599 and all
retailer/Gladiator/10Reps/WheyOkay/ReviewQueue/IndexNow/PhaseA/B controls stay
protected. Production business-data writes0, paid credits0, outreach0, social0.
T0=2026-12-07T12:47:45.174Z; complete reporting windows8–14December2026 and
8December2026–4January2027, assessed only with settled final data. Initial GSC
readback: all3 URLs unknown to Google; technical indexability is not indexation.
Existing Google OAuth and inspection tools are read-only: submission0, no
IndexNow substitution or scope expansion. AI visibility NOT MEASURED. This
release decision supersedes earlier Draft-only STOP limits for PR600 alone.
Finish the bounded closeout and STOP; no next sprint. Evidence:
docs/rollouts/content-growth-sprint06-2026-12-06.md and companion JSON.


**6 December 2026 Content Growth Sprint 06 — owner-authorised Draft preparation:**
The latest owner request authorises two substantiated new buying guides and
the absent /guides index after free research of13 existing guides and25 new
candidate intents. Monthly protein budgeting and clear/regular whey value are
distinct from existing intents. Creatine capsules and the bar-multipack fallback
remain evidence-gated. Preserve existing13 articles, SEO20/SEO21–34, Experiment01
through29December and completed PR597/598/599. Research/backlog:
docs/research/content-growth-sprint06-2026-12-06.md; validation/handoff:
docs/rollouts/content-growth-sprint06-2026-12-06.md. The three prepared routes
use launch_approved solely to meet explicitly requested indexable Draft HTML;
no release is authorised, none is live_verified. Deployment is disabled on
this branch. This owner decision supersedes prior content STOP limits only
within this scope. No production write, merge, deployment, paid credit, Google
submission, social activity, outreach or automatic retry. Stop before release.

**6 December 2026 PR599 — owner-approved production release LIVE VERIFIED:**
Exact reviewed56a25e46 was ordinarily squash merged ase7dd2bf7ab260169fd71db73540b7d602cf30445
with approved-tree parity5d1c600b, no force/admin/protection bypass. Automatic Git/main
Productiondpl_7ykox2KovkQkYGZFiGsDMCtvXQZG is READY at2026-12-06T12:30:01.664Z; public
readback2026-12-06T12:32:06.897Z confirms exact deployment,HTTP200,index/follow,self-canonical,
unchanged metadata/schema and one sitemap entry. All6 current price-bearing rows
retain20 confirmed variant links;4 unavailable rows keep safe fallback. Grenade
Caramel Chaos60g variant1763/product271/offer1769 genuinely qualifies at2026-12-06T12:30:40.772Z:
GBP2.49+GBP3.99 delivery=GBP6.48, checked6December10:27:25UTC. No historical price
was forced. Quick decision product/save, product-ID compare and four public widths
with native keyboard/focus/filter/Escape pass; no retailer GET or real saved-data write.
Prices/order/card text,JS674080B/CSS82734B and10 protected-route metadata checks
remain unchanged. Public warm median172.40->190.23ms stays within358.60ms guard;
lab observations are not field CWV; production-wide DB reads UNKNOWN. One unchanged
CNP unavailable-card image404 is retained as a pre-existing limitation. Fresh focused76,
quick1631/full4659,TypeScript/ESLint/build/baseline/Guardian PASS;3 prior skips/5 warnings.
Approved PR CI/GitGuardian and exact-squash main CI pass. Only necessary existing
evidence/checkpoints are updated after positive live verification; exact-parent
closeout CI/deployment consistency receipts are on PR599. This owner release decision
supersedes the prior Draft-only limit for599 only. SEO20/SEO21–34/Experiment01 through
29December,PR576/597/598 and retailer/Gladiator/nutrition/Review Queue/IndexNow/PhaseA/B
remain protected. No business-data write,source refresh,Google submission,schedule,
new feature,outreach or paid credit. T0=2026-12-06T12:30:01.664Z; first complete GSC
windows7–13December and7December–3January, assessed only after final settlement.
UK baseline35 impressions/0 clicks/21.0 and exact compare protein bars8/0/5.8 are
pre-release, not growth results. Close this evidence-only release and STOP.


**6 December 2026 Organic Traffic Acquisition Sprint 02 — owner-approved Draft only:**
The owner's new bounded acquisition request supersedes the prior STOP only for
read-only evidence and one justified Draft change on existing /protein-bars.
Current main36492fdc and completed PR597/598 were checked; PR598 is not reopened.
Fresh final GSC ends4December: Nov7–Dec4 all-country9644 impressions/67 clicks;
UK and exact query-page evidence are recorded separately, not monthly volume.
The bar page has35 UK impressions/0 clicks; exact compare protein bars has8 at5.8.
Six eligible price-bearing bar cards lose their confirmed variant on navigation;
reuse existing link helpers for thumbnail/name/CTA and Quick decision product/save.
No prices, order, source identity, query, cache, metadata, schema or client code change.
PhDCharge and BulkZMA have UK demand but no qualifying current offers; no invented
content fix. Twenty neutral candidate questions are mapped to existing URLs;
AI visibility and current GoogleUK SERP positions are NOT MEASURED (Google challenge).
Read-only inspection confirms the published research indexed6December; owner
reports five editorial emails already sent. This sprint sends none.
SEO20 stays frozen; SEO21–34, all six Experiment01 URLs through29December,
PR576, PR597/598, retailer automation, IndexNow, nutrition, Review Queue and
PhaseA/B remain unchanged. One Draft only; branch deployment disabled. No merge,
deployment, business-data write, retailer refresh, Google submission, paid credit,
AI API call, schedule or outreach. Focused76 PASS; final validation/CI evidence
is recorded in docs/rollouts/organic-acquisition-sprint02-2026-12-06.json and on
the Draft PR. Publication NOT STARTED; traffic/revenue uplift not established.
Complete this bounded validation and report, then STOP before release.

**6 December 2026 PR598 research — public production verified:**
Owner-approved release HEADce07fc79 squash merged as4a205bd8023ebaf7f917f85bdcce5f829bab4f56 with approved-tree
parity and standard controls. Automatic Productiondpl_FfWoUaqa6WCdVKEAUefjfVKU3VRX is READY
at2026-12-06T00:39:26.826Z; unauthenticated public readback2026-12-06T00:41:37.298Z confirms the exact build,
HTTP200, index/follow, self-canonical, approved44-variant primary/50-variant
secondary article, exact methodology, two unchanged CSV downloads, one sitemap
entry and one contextual link from each approved source. Source metadata/schema
are unchanged. Four public widths and keyboard/table QA pass with zero overflow,
runtime exceptions or tracked outbound GETs. Existing lab query/read/performance
contracts stay unchanged. Only this route now records live_verified, after that
positive readback; final exact-parent closeout CI/deployment consistency remains
pending and is recorded on PR598. No second functional change or extra PR.
Google indexed/first crawl/traffic remain UNKNOWN; indexable is not indexed.
Site baseline9797 impressions/66 clicks is site-level. First complete article
windows are7–13December and7December–3January, assessed only after settlement.
No new report schedule, submission, business-data write, retailer/source refresh,
outreach, paid service or protected-scope change. SEO20/SEO21–34/Experiment01
through29December, PR576 and retailer/Gladiator/Review Queue/IndexNow/nutrition/
PhaseA/B remain protected. Complete this evidence-only closeout, then STOP.


**6 December 2026 owner-approved PR598 research publication:**
The owner explicitly approves release of reviewed90b32522 on existing PR598:
narrow launch_approved lifecycle promotion, shared sitemap eligibility and one
contextual link each from /how-we-compare and the delivery buying guide, followed
by required gates, ready-for-review, standard exact-HEAD squash merge, automatic
main Production and independent public verification. Only after positive public
readback may the route record live_verified through the established exact-parent
closeout. This supersedes earlier Draft-only limits for this research release.
Approved editorial text, primary44/19/GBP4.89 and secondary50/21/110/GBP4.78,
both data archives, CSVs and5December snapshot remain unchanged. No new query,
pricing engine, dependency, schema mechanism or extra app route. Local focused54, quick1629/full4657, TypeScript/ESLint/
build/baseline/Guardian and four-width actual-source QA PASS; three prior skips/
five lint warnings remain. Reader fetch/DB calls stay zero; unchanged JS/CSS.
Live release verification is pending in the existing research packet.
SEO20 remains frozen; SEO21–34, Experiment01 through29December, PR576 and all
retailer/Gladiator/Review Queue/IndexNow/nutrition/PhaseA/B controls stay intact.
No business-data write, source recapture, retailer refresh, Google/IndexNow
submission, schedule, outreach or paid service. Google indexing state remains
UNKNOWN until explicitly inspected; indexable is not confirmed indexed.
After successful live closeout STOP; no further sprint or editorial contact.


**5 December 2026 PR598 final editorial revision — approved methodology only:**
The owner authorizes one final editorial change on reviewed HEADb111f887.
The primary result is the existing grouped44-variant/19-product analysis:
GBP4.89 median,22/44 gaps >=GBP5,19.9% median percentage difference;
one variant per product gives19/GBP3.73. Original50 variants/21 products/
110 observations/GBP4.78 remain secondary storefront-level research.
Use the owner's exact retailer-group methodology; the prior proposed relationship
wording below is historical and superseded for article/manuscript/outreach.
No retailer ownership or corporate relationship is asserted. The two JSON data
archives, original snapshot and both original CSV downloads stay byte-identical.
Only editorial content, existing tests and revision evidence change. Focused53,
quick1628/full4656, TypeScript/ESLint/build/Guardian and actual-source
1440/768/390/320px QA PASS; three prior skips/five lint warnings remain. SSR,
metadata/schema, downloads and keyboard access pass with zero runtime fetch/DB
reads and unchanged JS/CSS. Ready for release review; publication not started. Page remains planned/noindex/follow, outside
emitted sitemap, without new incoming links and with branch deployments disabled.
SEO20 stays frozen; SEO21–34, Experiment01 through29December2026, PR576 and all
retailer/IndexNow/Review Queue/nutrition/PhaseA/B controls remain unchanged.
No source recapture, refresh, new route/query/fetch/dependency, production write,
Google submission, outreach, merge or deployment. Stop before release.
Evidence: docs/rollouts/authority-price-research-2026-12-05.json (final revision).


**5 December 2026 PR598 editorial integrity revision — same Draft only:**
The current owner instruction narrows this work to the existing dated archive.
Original analysis A remains50 storefront-level variants/21 products/110 source
observations and GBP4.78 median. IDs do not establish independent ownership.
GYM HIGH/Whey Okay appear in42 variants, together in10, exclusively in6.
Analysis B combines that commercially connected pair at its lowest eligible
delivered price and requires two comparison groups:44 variants/19 products,
94 retained group observations, GBP4.89 median,22/44 gaps >=GBP5. One variant
per product, chosen by lowest eligible ID: A21/GBP3.01; B19/GBP3.73.
Visible methodology disclosure and both denominators, static copies of the
two original sanitized CSVs and five revised unsent pitches support owner
review. Focused53, quick1628/full4656, TypeScript/ESLint/build/Guardian
and actual-source1440/768/390/320px QA PASS; three existing skips/five warnings
remain. No runtime fetch/DB calls; unchanged JS. Ready for owner review only.
No new route or source capture. Planned/noindex/follow, sitemap exclusion,
zero new incoming links and branch deployment opt-out remain intact. No release,
merge, outreach, production writes, next SEO task or change to protected scopes.
Evidence: `docs/rollouts/authority-price-research-2026-12-05.json` (revision).

**5 December 2026 original UK price research — one Draft-only preparation:**
The owner's current sprint authorizes read-only research, editorial/distribution
drafts and one proposed page through the existing planned lifecycle. Reuse the
shared exact-offer, delivered-price and24-hour freshness rules. The immutable
17:52UTC snapshot supports50 exact variants/21 products/10 brands/8 direct
retailer IDs, with110 retailer observations; median observed delivered gap GBP4.78.
This selective, asynchronous catalogue sample is not a UK market estimate or
guaranteed saving. Marketplace sellers, unresolved identities and scope/pack/
flavour conflicts are excluded. The sole proposed route is
`/guides/uk-supplement-price-check-2026-12`, registered `planned`, noindex and
excluded by the shared sitemap adapter. No incoming links on existing pages.
Local focused115, quick1625 and full4653 PASS; three existing archive skips and
five existing lint warnings remain. TypeScript/build/Guardian and actual-source
1440/768/390/320px QA pass. New-page-only prefetch opt-out keeps archive reading
at zero runtime fetch/DB calls; existing guide defaults retain identical output.
Exact-HEAD CI is recorded on the single Draft; no launch is approved.
SEO20 remains frozen/binding, with no new SEO task ID. Preserve SEO21–34,
Experiment01 through29December, PR576, IndexNow, all retailer/source/nutrition
controls and PhaseA/B. No production writes, source dispatch, outreach send,
merge, deployment or paid credits. Evidence: the research packet in
`docs/rollouts/authority-price-research-2026-12-05.json`.

**5 December 2026 PR597 production release — LIVE VERIFIED:**
The owner's later approval authorizes the exact reviewed HEAD, squash merge,
automatic Production and this evidence-only closeout, superseding the earlier
Draft-only boundary below. Approved `2f7b181cae0bd9ecb9dc2cb6d722b11f51246702`
merged as `720077f724b80921d6c7c0bfbc9698b273b6673f`; both trees are
`b196a6a596bb13e2e03a249d242f5dfdf84c7353`. PR/main Quality Gate and Guardian,
GitGuardian and Vercel pass. Production `dpl_4neqn8vn9dU9xwiLgHPyCPvKW4LU`
is READY at `2026-12-05T16:22:10.154Z`, for the exact main SHA and custom domains.
Public asset URLs/bootstrap expose that deployment ID as the public build marker.

Independent public GET/Chrome checks pass all15 routes, including the six
Experiment01 pages and six representative protected surfaces. All107 whey cards
retain their facts/prices/ranking, metadata and canonical ItemList schema.
Current source verifies4567, Double Rich Chocolate465g, offer4564, GBP32 plus
GBP0 delivery, checked4December17:06UTC. The destination visibly distinguishes
465g from the canonical2.27kg name. Its existing pack-mismatch schema guard
continues to omit Product/Offer and preserve BreadcrumbList; no claim is added.
All36 linked active variants match their product slugs. Four-width public QA,
keyboard/focus, Quick decision product/save/compare, filters and sorting pass.
Public warm median233.77->256.40ms passes the unchanged450.66ms guard; JS/CSS
sizes are unchanged. Two generated asset hashes differ only in the expected
deployment ID. Existing query/cache/read contracts remain unchanged; production
per-request DB read counts are not exposed. [Live evidence and screenshots](rollouts/organic-growth-whey-continuation-2026-12-05.json).

First complete reporting dates are6–12December and6December–2January, assessed
only after settlement using the existing reporting definitions. Landing-to-
retailer attribution, transactions/commissions and field CWV remain UNKNOWN.
No schedule/submission, retailer job, data write, protected-clock change or next
sprint. Frozen SEO20 remains the binding task. The minimal documentation closeout
uses the established exact-parent ordinary fast-forward procedure; final main,
CI, automatic deployment and public recheck are recorded on PR597.

**Historical 5 December 2026 Organic Growth audit — Draft preparation:**
Owner authorizes read-only investigation and one buyer-useful Draft, with no merge
or production release. Verified main is `6d796a134ea66fc434a216179b87dfeb212ab36d`.
The existing authenticated report confirms final GSC through3December: the latest
complete28days have9797 impressions/66 clicks versus8906/67 previously. Returned
page/query exports are capped; unknown attribution and affiliate revenue stay unknown.
Current public `/deals` has86 qualifying products, not the older three-product view;
the separate canonical read and its cache timing are recorded in the evidence.

The sole bounded implementation preserves the existing price-bearing variant in
`/whey-protein` product-card and Quick decision product/save continuations, using
the existing confirmed-identity/link helpers. Public proof: ON's base product opens
an unavailable default, while the currently mapped4567 selection preserves465g,
GBP32 delivered and offer4564. Cached rows, displayed facts/prices, canonical,
robots, ItemList URLs, sitemap, query/cache contracts, analytics and affiliate
redirects are unchanged. Three new regressions extend the existing covered test
file; inventory377 is reviewed and unchanged. Focused82, quick1620 and full4648
PASS; quick/full retain three historical skips. TypeScript, ESLint, build and
Guardian PASS. Four-width local QA, actual captured variant ownership, metadata/
schema, JS/CSS and offer-continuation parity PASS. This is CODE COMPLETE for Draft
review, not a live release or growth claim. Exact-HEAD CI belongs on the single PR.

No new route/task ID or roadmap reorder. SEO20 remains frozen/binding;
Experiment01's six product pages and29December boundary, SEO17/21–34, PR576,
Stage3OFF, IndexNow, retailer automation and PhaseA/B remain protected.
Record an actual separately approved publication before7/28-complete-day windows;
current GA4 cannot prove a landing-specific retailer conversion rate. Evidence:
[bounded audit and local validation](rollouts/organic-growth-whey-continuation-2026-12-05.json).

**1 December 2026 IndexNow Phase 1 — owner-approved Draft only:**
Base main `70107b7fc516751f0bad7221b245223458900b34`; one root UTF-8 plain-text
ownership asset through the existing Next public directory, required validation/
standard CI and one Draft PR. No prior integration was found in bounded code,
configuration or Vercel route checks; the expected production file returns404.
The owner-provided verification value lives only in its intended public file.
No API client, submission script, workflow, dependency, environment variable,
middleware/Vercel change, sitemap/navigation entry or application query is added.
Production readback remains pending a separately approved release; no ownership
verification or IndexNow submission success is claimed by this Draft.
PR584 is COMPLETED and Experiment01 is ACTIVE; preserve its six URLs/cohort and
ordinary automation until29December2026. The corrected baseline (indexed1/3
treatment versus0/3 controls; recovery-eligible2 versus3), actual publication
time and release evidence remain on PR584 and its existing experiment evidence.
SEO20 remains frozen/binding, with no new SEO task ID. PR576, Predators Gear,
twelve guides, Stage3 off and all deferred scope remain unchanged. No merge,
production deployment, data/Google/retailer action or Phase2 is authorized.
Local production GET/HEAD200, UTF-8 text/plain, exact32-byte body, no auth/redirect;
quick1483/full4409 PASS,0 FAIL,3 historical SKIP; final-head CI is recorded on the Draft PR.

**1 December 2026 Product Usefulness Experiment 01 — owner-approved Draft only:**
Base main `f2bdf1cf528b02d0eacc33456067b95f30c595e1`; one bounded body-content
experiment, required tests, standard CI and one Draft PR. This is the sole active
implementation exception; SEO20 remains frozen/binding, with no new task ID.
Treatment exact identities: CNP Loaded EAA300g745 (`cnp-loaded-eaa-300g`, CNP,
Amino Acids, powder); CNP Creatine Monohydrate250g407
(`cnp-creatine-monohydrate-250g`, CNP, Creatine, powder); Applied Nutrition
Critical Mass Lean Mass Gainz2.4kg132
(`applied-nutrition-critical-mass-lean-mass-gainz-24kg`, Applied Nutrition,
Mass Gainer, powder). Existing reviewed catalogue/guide identities provide pack
evidence, not permission to infer ingredient amounts or copy variant nutrition.

Unchanged controls from the remaining Priority A products, paired by category:
Applied Nutrition BCAA Amino Hydrate450g37
(`applied-nutrition-bcaa-amino-hydrate-450g`); PER4M Creatine Sherbet310g790
(`per4m-creatine-sherbet-310g`); GYM HIGH Mass Gainer2100g403
(`gym-high-mass-gainer-2100g`). The available controls are imperfect: creatine
crawl dates differ and ordinary retailer coverage, including10Reps, can change.
These controls do not reopen frozen brand surfaces or owner-deferred work.

Before implementation, all six public HTML responses, metadata and existing
offer/nutrition readiness were retained in the ignored task evidence. Discovery
readback at12:28UTC: treatment offers/retailers11/3,2/2,10/2; controls10/2,6/2,8/2.
All six belong to the owner's1December Crawled-currently-not-indexed export;
last known crawl dates in the same order:17July,16September,21July;
17July,18July,29June. Existing28November URL Inspection separately confirms
the GYM HIGH control remained unindexed then. Latest available24–30November
GSC topPages has no exact row for these URLs: impressions/clicks UNKNOWN,
never zero. Attributable per-product GA4 retailer clicks are also UNKNOWN.
The existing protected workflow cannot inspect an arbitrary six-URL cohort
without a broader report; no workflow or credentials are changed. All six
canonical URLs require a one-off owner URL Inspection readback as close as
practicable before publication, without Request Indexing. Missing current
inspection does not block this Draft, but remains a publication baseline gate.

Treatment adds only short British-English SSR buying explanations through the
existing summary function with explicit body-only context. Exact ID/slug/name/
brand/category/format/weight guards scope it to these three identities. Existing
selected-pack metrics and calculated value gates choose available/missing-value
wording; no prices, servings or ingredient amounts are invented. Metadata calls
retain the old summary; eligible Product schema description follows visible
copy, with eligibility/types unchanged. No links, public queries, client logic,
cache, pricing/nutrition rules, controls or other products change.

Measurement starts only on a separately approved production publication:
28days, primary indexed treatment count versus unchanged control count;
secondary recrawl and absolute organic impressions/clicks, plus existing
attributable retailer clicks where available. Record crawl dates alongside
indexation: no post-change crawl is not treatment failure, and indexation before
recrawl is not evidence of treatment success. Incomplete evidence is INCONCLUSIVE;
three pairs cannot support strong statistical claims or automatic rollout505.
No new monitoring, Google submissions, sitemap/lastmod change, enrichment,
data write, retailer job, merge, production deployment or next audit is authorized.
Local Draft validation: focused73/quick1483/full4409 PASS,0 FAIL,3 historical
SKIP in quick/full; TypeScript, lint (five existing warnings), build, migration
baseline and Guardian PASS. Inventory remains373 files; the existing test file
is covered without a manifest membership change. Paired local production builds
reuse retained GET/HEAD inputs for all six pages and exact variants822/2015/1803.
All nine preserve metadata/H1/canonical/robots, links, offer cards, schema types/
eligibility, read counts and681382 bytes of identical client JavaScript. Only
eligible Product descriptions follow the changed visible summary: creatine base
and2015, EAA822, Critical Mass1803. All other schema fields remain identical.
The three canonical warm medians are34.64->36.40ms,24.86->21.49ms and
35.31->28.96ms; all nine pass the unchanged baseline*1.5+100ms guard.
Responsive18 views (treatment1440/768/390/320, controls1440/390) have no overflow
or runtime exceptions; retailer links are keyboard-focusable, with no outbound
clicks or analytics. Existing505-product source replay proves only IDs745/407/
132 receive new body copy; metadata/default summaries/key facts505/505 remain
identical, and controls remain unchanged. Raw local evidence stays ignored under
`tmp/product-usefulness-experiment-20261201/`; exact-head CI is recorded on the
single Draft PR. These are local results, not a production or indexation claim.

**1 December 2026 PR583 production postflight — LIVE VERIFIED:**
Reviewed HEAD `6dd71bff7cc2d103e4ab6c3f6c2c61b35aa3ee40`; final release HEAD
`1f9b358e681ddc095062d2361695570b6eb7354d`; guarded squash/main release
`236c02decd425543486fe6f2c4d01d2039955793`, exact approved tree
`ceb77d851d7aada0daa3b28890e67b541071278e`. Release focused98/quick1483 and
full test phase4400 PASS,0 FAIL,3 historical SKIP; inventory373 unchanged.
Release Quality Gate46631360337/Guardian46631360558, GitGuardian and Vercel
SUCCESS. Main Quality Gate46632642013/Guardian46632642012 SUCCESS.
The local full command stopped only on its final build's Google Fonts fetch;
the isolated build retry passed without source changes or repeated tests.
Automatic Production `dpl_EibxStmsEiVUdgrViS39hygkE8b9` is READY, git/main
at the exact merge SHA; www/apex/default domains are bound correctly.

Public postflight at11:04–11:08 UTC confirms clean guide HTTP200, index/follow,
correct title/H1/self-canonical, one emitted sitemap entry and factual
WebPage/BreadcrumbList schema. Parameter URLs HTTP200/noindex/follow retain
clean canonical. Pre-workout metadata is unchanged and its one incoming link
works with the keyboard. Exact links215/1672 Baddy Berry315g and481/763 Tigers
Blood500g and compare left=215&right=481 with its variant-selection caveat pass.
Both product pages and comparison return200; no retailer outbound click occurs.

The guide shows its own approved-and-applied facts: ABE200mg caffeine,
2000mg beta-alanine,4000mg citrulline malate2:1 and3250mg creatine monohydrate
per10.5g; Pump caffeine explicitly absent,25g serving,3000/10000/3000mg
respectively per25g. Own numeric bases and declared compound/form masses are
preserved; no serving count/cost, pure-ingredient conversion or efficacy/health
winner. Qualifying eBay offers2673/2631 remain GBP21.95/29.95 including known
zero delivery, checked30November17:29Z. These are dated readbacks, never fixed
application prices. Expired prices remain excluded independently of valid facts.

Production1440/390px and keyboard exact-link QA pass, with no overflow/runtime
exceptions. The previously documented unrelated /search RSC prefetch429 is
observed; the guide itself and required purchase links return200. Existing
public six-warm-sample guard passes: pre-workout399.603 ->587.312ms within
699.4045ms; new guide330.692ms against caffeine-free reference321.488ms within
582.232ms. The reference is not a historical baseline for the new URL.
Reviewed three-cold/zero-warm reads,3600s cache and unchanged client logic/JS
remain valid; release/closeout change no guide runtime, query or pricing logic.

Only after this positive postflight, the owner-approved minimal closeout
records live_verified in the existing registry/tests/three authority ledgers,
without changing public indexability. It follows PR581's ordinary exact-parent
fast-forward procedure, with a fresh protection/rules check, final local gates,
main CI/Guardian and automatic exact-SHA deployment/public readback. Final
commit/CI/deployment results are recorded on PR583; no bypass or extra PR.
Twelve guides are published. Google indexation and field CWV remain unverified;
future absolute organic clicks use existing reporting/attribution. No Google
action, data/history write, refresh, protected-scope change or next task.

**1 December 2026 PR583 controlled publication — owner authorized:**
Reviewed HEAD `6dd71bff7cc2d103e4ab6c3f6c2c61b35aa3ee40`, expected main
`dcceaeb76d73dc854cd304a35aa74cd741ec06cd`, complete13-file diff+511/-1
and reviewed Quality Gate46625155362/Guardian46625155411/GitGuardian/Vercel
SUCCESS match preflight. PR583 is unmerged; current Production is READY at
`dpl_2TMZwojM6ydifrw9nNJnJZPyKZie`, exact expected main and a rollback candidate.
Existing recovery is to stop closeout on a real regression and use a guarded
revert plus automatic production deployment; no manual alias/configuration
change. Current main has no branch protection or active repository rulesets;
recheck before the ordinary exact-parent fast-forward closeout, as for PR581.

The actual GET-only guide loader confirms active exact identities215/1672
Baddy Berry315g and481/763 Tigers Blood500g. Its strict applied-facts reader
still returns both own five-fact profiles: ABE200mg caffeine,2000mg beta-alanine,
4000mg citrulline malate2:1 and3250mg creatine monohydrate per10.5g;
Pump caffeine explicitly absent,25g serving,3000/10000/3000mg respectively
per25g. Current qualifying eBay offers2673/2631 are GBP21.95/29.95 with known
zero delivery, checked30November17:29Z. Prices may expire without suppressing
valid facts; no refresh, enrichment or data write is authorized or performed.

The release amendment changes only this route planned -> launch_approved,
necessary existing test expectations and these three authority ledgers.
Preserve independent facts/prices, own serving bases, declared form masses,
unavailable-price/caffeine states, strict errors, exact links, comparison caveat,
3600s cache and missing serving-count/cost gates. All other lifecycle entries
and eleven published guides stay unchanged. Clean URL becomes index/follow,
self-canonical and emitted once through the existing sitemap adapter;
parameters stay noindex/follow with the clean canonical.

Fresh final release gates and exact-HEAD CI precede ready-for-review and guarded
squash merge. Verify approved-tree equivalence, main CI/Guardian and automatic
Production SHA/domains, then targeted HTTP/SEO/data/responsive/keyboard and
existing public performance checks. A bounded current pre-workout baseline and
caffeine-free reference use the existing curl method, not a historical baseline
for this new URL. Only successful live postflight authorizes live_verified.
The existing minimal closeout needs its own exact commit gates, ordinary
fast-forward safeguards and automatic deployment; final evidence is on PR583.
No Google/GSC/submission, new analytics/reporting, protected-scope change or
next audit/implementation. Primary future measure remains absolute organic
clicks; secondary impressions/queries/users and attributable existing offer
clicks. Field CWV and Google indexation are not established by release checks.

**1 December 2026 PR583 final pre-publication correction — Draft only:**
The owner authorizes a bounded correction of reviewed HEAD
`3ef21e4eaaeb494c03a2c4467431b3c5d4f54295` on the existing branch/PR583,
regressions and standard gates; no new task, research, PR or release.
`selectGuideExample` already preserves an active, resolved exact variant when
offers are stale, OOS or lack known delivery. Reuse that contract to batch
approved-and-applied fact reads independently of price eligibility. Invalid
identity still withholds facts and prices; missing/conflicting caffeine
withholds that claim without removing independently valid ingredient facts
or a valid commercial price. Reader errors still abort rather than cache an
empty success. No historical fact/price fallback or variant substitution.

Each displayed ingredient retains its own verified numeric serving value/unit;
free-text pack-count claims are omitted, and an amount with an ambiguous basis
is withheld. The shared ReviewedPreWorkoutFacts component and all resolvers
remain unchanged. Declared citrulline malate/creatine monohydrate masses are
preserved. The existing protein gate is inappropriate here: no suitable
independent serving-count proof gate is available in this guide's shared read
path. Serving count and cost per serving remain unavailable, without deriving
counts or requiring synthetic protein evidence. No new gate is introduced.

Validation:98 focused PASS; quick1483 PASS; full test phase4400 PASS,0 FAIL,
3 historical SKIP, preserving the prior4399 and adding one serving-basis test.
TypeScript/ESLint/Guardian PASS;373-file inventory unchanged. The first local
full command stopped only at its build's Google Fonts network fetch, after
all tests passed. Retrying that isolated production build with network access
PASS, without code changes or repeating the tests. Final exact-HEAD standard
Quality Gate/Guardian/GitGuardian results are recorded on existing PR583.

The existing reviewed build was reused for a current bounded baseline; no
baseline rebuild/Preview or new harness. Same-input production replay gives
35.9614 ->24.2626ms, within the unchanged153.9421ms guard. Three cold reads
and zero warm reads; initial JS byte/hash-identical666762bytes, unchanged SEO
metadata/schema. Replay with a TEST ONLY future clock also confirms both own
five-fact profiles and no prices using three reads when offers are stale.
Regressions cover OOS/unknown delivery, invalid identity, missing/conflicting
caffeine, own serving bases, no counts/old prices/cross-variant borrowing and
strict failures. Desktop1440/mobile390, no overflow/runtime/HTTP errors,
keyboard exact links and parameter canonical/noindex PASS.

Lifecycle remains planned/noindex/follow, self-canonical and absent from the
emitted sitemap. Eleven published guides, shared resolvers, pricing contracts,
frozen/deferred scope, all production data/history, Vercel configuration and
automation remain untouched. Cache query version advances to v2 for the changed
fact-selection semantics, retaining the existing3600-second contract. This is
pre-publication preparation only; no merge or production deployment.

**30 November 2026 ABE vs ABE Pump — owner-approved Draft implementation:**

One guide at `/guides/abe-vs-abe-pump`, from main
`dcceaeb76d73dc854cd304a35aa74cd741ec06cd`; no new SEO ID or sequence change.
Readiness A–D passes. There is no dedicated comparison of this pair in the
current app. The existing caffeine-free guide compares Pump with Nutrend,
while this guide answers the choice between caffeinated ABE and Pump using
their own reviewed serving bases, declared ingredients and purchase totals.
It is not a ranking of effectiveness or a general pre-workout landing page.

Current read-only evidence at 20:45–20:57 UTC:

- ABE product215/variant1672, Baddy Berry315g, powder, one pack; Pump
  product481/variant763, Tigers Blood500g, powder, one pack. The ordinary
  30November Whey Okay feed names both exact flavours and weights, stock=true:
  source1358:3958, GBP26.73 +3.99 =30.72; source3727:3730,
  GBP37.81 +3.99 =41.80. Offer1678/mapping1864 and1550/mapping1736 were checked
  at11:40:09Z. GTIN/SKU are absent in that feed; none are inferred.
- The current existing selector chooses eBay2673/mapping2859 for ABE,
  GBP21.95 +0 =21.95, checked17:29:29Z, native
  `v1|142287167642|444141486013`, GTIN5056555202968. Ordinary run46473135568
  retains a live exact-GTIN source at17:41Z. Pump eBay2631/mapping2817 is
  GBP29.95 +0 =29.95, checked17:29:13Z, native
  `v1|134686134724|434197535546`, GTIN5056555204313; the same run uses its
  existing sealed owner-reviewed exact-GTIN metadata-continuity path. The
  generic semantic UNIT_COUNT_MISMATCH is not a new approval: the existing
  authorized refresh plan retains the reviewed500g Tigers Blood identity.
  The independently captured exact Whey Okay feed corroborates that pack.
  These are dated readbacks, never static application prices.
- The actual `loadAppliedPreWorkoutFacts` reader currently returns five own
  facts for each exact variant, matched to approved candidates and applied
  overrides. Candidate2706 is approved: ABE200mg caffeine/10.5g serving;
  source `https://connect.appliednutrition.uk/product/abe-all-black-everything-pre-workout-copy/`,
  archived source SHA256
  `e242cc7c050308824ba469ce392ce2feda4621d7a60e7f3eaec48c8349a20c19`.
  ABE also has beta-alanine2000mg, citrulline malate2:1 4000mg and creatine
  monohydrate3250mg per10.5g. Candidate752 is approved: Pump caffeine explicitly
  absent; source `https://appliednutrition.uk/products/abe-pump-pre-workout-500g-caffeine-free`,
  archived label SHA256
  `77e37094d9f5eb4cb2f4b75a4e55d50cf22d6de8ed065d3a4fc8e565ba542513`.
  Pump's own approved label facts are25g serving, beta-alanine3000mg,
  citrulline malate2:1 10000mg and creatine monohydrate3000mg per25g.
  Compound/form masses are preserved; no pure-ingredient conversion.
- Neither exact variant currently passes the existing serving-count/unit-cost
  gate. Counts and cost per serving are withheld; free-text serving claims
  do not replace that gate. No facts transfer to another flavour or375g ABE.

Research reuses SEO27/33 and the four existing complete weekly GSC artifacts
44166511050/44166516255/44166520996/44166526954 (19Oct–15Nov). Their capped
rows do not establish exact-pair demand: guide impressions/clicks/queries,
organic users and attributable retailer clicks are UNKNOWN, not zero.
Generic ABE keyword volume is not assigned to this pair. The three permitted
UK searches (`"ABE vs ABE Pump" UK`, `"ABE or ABE Pump" UK`,
`"Does ABE Pump contain caffeine" UK`) were used once. Returned manufacturer
range and individual retailer product answers support a bounded editorial
opportunity for exact-pack, reviewed-basis and delivered-cost comparison;
they do not prove absence of competitors or a search-volume forecast.
No report workflow or further research cycle was started.

Implementation reuses BuyingGuide, GuidePriceBreakdown, exact guide selection,
the strict applied-facts reader and existing ReviewedPreWorkoutFacts display.
Three bounded reads: products, grouped exact identities and approved facts;
no new facts
resolver, pricing formula or client business logic. Each fact keeps its numeric
serving basis while unverified free-text pack counts are omitted. Lifecycle
cache/error/schema/robots/sitemap contracts are shared; route planned,
noindex/follow, self-canonical and excluded from emitted sitemap. One incoming
link from `/pre-workout`; eleven published guides and product metadata untouched.

The existing local production capture/replay was confirmed and run before
implementation against the unchanged main tree. `/pre-workout` baseline:
92.4055ms, one cold read; caffeine-free guide reference:21.4483ms, three cold
reads. Six warm samples each made zero reads. The reference is not a historical
baseline for the new URL. Existing guard stays before*1.5+100ms; no threshold
changes.

Local implementation validation at21:10 UTC:71 focused PASS; quick1482 PASS;
full4399 PASS,0 FAIL,3 historical SKIP. TypeScript, ESLint, isolated production
build, baseline migration validation and Project Guardian PASS. Five existing
lint warnings remain; test inventory373 unchanged. The HTML-parity regression
requires exactly the one approved incoming paragraph and still compares all
remaining HTML, metadata, client props and read shapes with its released base.

Paired replay uses the unchanged captured inputs. `/pre-workout` is
92.4055 ->94.044ms, within238.60825ms; new guide23.9213ms against the
caffeine-free reference21.4483ms, within132.17245ms. Category cold reads1/1;
reference/new-guide cold reads3/3; six warm samples each make zero reads.
Pre-workout initial JS is byte/hash-identical673521bytes. Reference/new guide
both use666762bytes; the only asset difference is the route module ID in the
identical947-byte shared retry boundary. No client business logic is added.
Desktop1440/mobile390, no horizontal overflow/runtime exceptions/HTTP errors,
keyboard incoming-link activation, exact links, clean/parameter noindex and
self-canonical all PASS. Existing local Chrome/replay blocks analytics and
unrelated product/comparison RSC prefetch. Public `/pre-workout` readback is
HTTP200 with its existing title/H1/canonical/indexability and no new link yet.
This is CODE COMPLETE, Draft-only evidence, not publication or LIVE VERIFIED.
Standard exact-HEAD CI is recorded on the single Draft PR. No merge or
production deployment; field CWV and Google indexation remain unverified.

After a separately approved future release, the primary outcome is absolute
organic clicks to the guide, with impressions/relevant queries/organic users
and existing attributable offer clicks as secondary measures. Use existing
reporting periods and attribution; no events, dashboards, submissions or
forecast. SEO20 frozen, Stage3 off, PR576/Predators Gear, completed releases,
all data/history and deferred tasks remain protected. Stop after this Draft.

**30 November 2026 PR581 production postflight - LIVE VERIFIED:**
Reviewed HEAD `31aa7d695b6b2335df8d9349ea0c6ed3f142780b`; final release HEAD
`88dc4cfc6172335ddc8e6425cc958bc56da441e5`; guarded squash/main release
`f2614c01e9193abfa66f4408f3cca1b07c0a4172`, exact approved tree
`bd16f28cc3d21efd0969cf3045cb9399f494e00c`. Release quick1474/full4391 and
47 focused pass, 0 FAIL, 3 historical SKIP in broad gates; inventory373 unchanged.
Release CI46424807414/Guardian46424807644 and main
CI46425963197/Guardian46425963086 SUCCESS. Automatic Production
`dpl_2Lf4yr3YffojWVE1VfKTiq2iFhiV` is READY at the exact main SHA and public
domains; public HTML carries that deployment ID. No manual redeploy or alias change.

Public postflight at 13:13-13:17 UTC confirms the clean guide HTTP200,
index/follow, self-canonical, exactly one emitted sitemap entry, one H1 and
existing WebPage/BreadcrumbList schema. Parameter HTTP200 is noindex/follow
with the clean canonical. Salted Caramel 2000g variants1126/808 retain exact
product links and the existing comparison handoff/caveat. Current prices are
PER4M GBP59.99 +3.99 =63.98 (offer1053, checked29Nov13:51:47Z) and Critical
Whey GBP49.87 +3.99 =53.86 (offer1556, checked30Nov11:40:09Z).
Only Critical Whey has approved GBP26.93/kg. PER4M unit cost and both nutrition
metrics remain withheld. Methodology/affiliate links and no unsupported winner
claims are preserved. These are dated evidence, not static application prices.

Whey has one incoming link and unchanged title/H1/description/canonical/robots
and schema contracts. The same104 ItemList members follow the current visible
catalogue ordering; live offer updates changed rank, not the schema definition.
Desktop1440/mobile390, no overflow/runtime errors and keyboard incoming link
pass. One pre-existing search RSC prefetch429 occurred during the first browser
control, as at reviewed implementation; the completed guide/journey pass had
no HTTP errors. No retailer click was generated. Scoped production error/fatal
log scan returns no records for this deployment.

Existing public six-warm-sample guard passes: whey462.111 ->538.554ms within
793.1665ms; new guide387.975ms against existing guide reference445.590ms,
limit768.385ms. The reference is not a historical baseline for the new URL.
Reviewed two-cold/zero-warm read and3600s cache/client evidence remains valid:
release/closeout change no guide runtime, query, pricing, nutrition or client logic.
The owner-approved minimal closeout records `live_verified` without changing
public indexability. Final closeout exact commit/CI/deployment/public readback
is recorded on PR581 under the existing procedure. Google indexation and field
CWV remain unverified; future organic-click measurement uses standard periods.
No Google action, new report/system, next audit or next implementation.

**30 November 2026 PR581 controlled publication - owner authorized:**
Reviewed HEAD `31aa7d695b6b2335df8d9349ea0c6ed3f142780b` and expected main
`4dac46ca8cf6f05fbd7fead27109cb47fcc2fc5f` match the independent preflight.
The only implementation amendment is this guide's central lifecycle transition
to `launch_approved`; necessary existing test expectations and these authority
records accompany it. Earlier Draft-only/no-release wording is historical.
Fresh final-HEAD gates, guarded squash merge, main/tree equivalence, main CI,
automatic production deployment and targeted public postflight are required.
Only then may the existing closeout record `live_verified`. No other route,
guide implementation, pricing, nutrition, tracking or configuration changes.

GET-only actual-loader readiness at 12:55 UTC confirms exact Salted Caramel
2000g variants1126/product12 and808/product743 still qualify. PER4M1053 is
GBP59.99 +3.99 =63.98 (Jon's; checked29Nov13:51:47Z). Critical Whey1556 is
GBP49.87 +3.99 =53.86 (Whey Okay; checked30Nov11:40:09Z), with approved
GBP26.93/kg. PER4M unit cost and both exact nutrition metrics remain withheld.
These are dated observations, not fixed live prices; no refresh job was run.
Production remains READY at main4dac46ca/deployment
`dpl_Sk6jmkT34gGdgzAW4ho5rgqfKzUx`. Existing recovery is to stop closeout
on a real regression and revert the release through GitHub safeguards and
automatic deployment, then verify the prior public build and route behavior.
The previous deployment is an available rollback candidate; no recovery,
alias/protection/credential or production-data change is performed preflight.

**30 November 2026 Organic Acquisition — one comparison guide candidate:**
Owner-approved implementation, tests, standard CI and one Draft PR only;
no merge, production deployment or new SEO task number. Base main
`4dac46ca8cf6f05fbd7fead27109cb47fcc2fc5f` includes completed PR579/580.
The ten existing guides remain untouched; Protein Bars and Myprotein/ON are
deferred. SEO20/frozen PER4M surfaces and the binding sequence are unchanged.

No dedicated editorial comparison exists in those ten guides. The earlier
customer-search rollout already implements this pair's search-to-compare
handoff; reuse it. Existing report run `46173768623`, artifact `15275026562`,
and the preceding three complete weekly artifacts show Critical Whey 2kg at
1 click/26 impressions across 30 October–26 November. PER4M 2kg appears with
1 click/10 impressions in the earliest week; absent rows in later capped
exports are unknown, not zero. Pair-specific query volume is unproved.
No report workflow was dispatched and no keyword volume or difficulty is claimed.
Four bounded UK comparative searches found commercial answers. WheyWise's
[Critical Whey review](https://www.wheywise.co.uk/protein-reviews/applied-nutrition-critical-whey)
already compares cost per 25g with PER4M, but its compared price table does not
identify an exact flavour or separate delivery. This is a limited observed gap,
not a claim that competitors lack unit pricing or that future traffic is assured.

Read-only use of the existing bounded guide loader on 30 November at 11:21 UTC
confirmed product12/variant1126 and product743/variant808: both Salted Caramel,
one recorded 2000g powder pack, with fresh mapped offers and known delivery.
The first capture showed GBP63.98 delivered for PER4M and GBP55.95 for Critical
Whey; these are dated readiness observations, not prices embedded in the guide.
The shared weight-cost mechanism approves Critical Whey only: PER4M's exact
weight override lacks its own unit-pricing approval, which cannot be borrowed
from the base record. Its price/kg stays hidden. Neither exact variant passes
the existing guide's complete nutrition-provenance gate, so servings,
protein amounts and protein/serving costs remain withheld. No enrichment,
identity decision, database write or weakening of nutrition checks is authorized.

Implement only `/guides/per4m-whey-vs-applied-nutrition-critical-whey`, using
the shared guide shell, loader, pricing, freshness, cache, schema, robots,
sitemap adapter and error boundary. Register it as `planned`; it stays noindex
and absent from the emitted sitemap pending separate release approval.
One contextual incoming link comes from `/whey-protein`. Exact product links
retain variants1126/808. Existing `/compare?left=12&right=743` selects its own
current variants; disclose that distinction instead of inventing variant params.

Before implementation, build unchanged main with the isolated quality-gate
environment. Reuse the existing SEO34 GET/HEAD-only capture/replay harness:
six warm samples and unchanged `after <= before * 1.5 + 100ms` guard for the
changed `/whey-protein`. For the new URL, use the existing whey-type guide as a
template reference, not a nonexistent historical baseline: two bounded cold
read batches, zero warm catalogue reads, shared 3600-second cache and no added
guide client logic. Compare its response budget to that reference using the
same guard. No baseline Preview, alias change, new harness or threshold change.
Focused tests, quick/full, Guardian, standard Quality Gate CI, responsive and
keyboard QA plus targeted diff review are candidate gates; exact-head results
belong in the single PR, not a separate report. Existing test files are extended;
review the unchanged inventory seal. No live or field-CWV verification is claimed.

Primary outcome after a future approved release: organic clicks to this new
guide, which has no historical traffic baseline. Use existing GSC impressions
and returned queries, GA4 organic users, comparison completions and retailer
clicks only where current attribution supports them. No new events, reporting
workflow, dashboard, Google submission or promised growth.

**29 November 2026 Organic Growth Execution Sprint 01 — implementation candidate:**
Owner-approved bounded implementation and one PR only; no merge or production
release. No new SEO number, roadmap reorder or reopening of completed work.
Current owner confirmation supersedes older pending-release checkpoints for
SEO17/34 and PR579; frozen surfaces and the binding SEO20 sequence are unchanged.

Target: `https://www.supplementscout.co.uk/product/applied-nutrition-iso-xp-1kg`.
Only three existing landing candidates were assessed: homepage, magnesium and
ISO-XP. The homepage already supplies exact-variant/delivered comparisons and
purchase links. Magnesium's query alignment is already live and its documented
freeze is preserved. No guide, ranking or URL is added or edited.

Existing report run `46173768623`, artifact `15275026562`, generated 28 November,
provides the complete final 20–26 November window: GSC 14 clicks/2,353 impressions;
GA4 Organic Search 6 users/35 sessions/263 views/2 retailer-offer clicks. ISO-XP
has 1 click/5 impressions and a submitted-and-indexed inspection. Query rows
for that URL are absent from the capped 250 page-query results, not proved zero.
These small counts do not establish a CTR problem. Newer run `46173187514`
covers 21–27 November but final GSC rows end on the 26th; later generated runs
are historical backfills. No report workflow was dispatched for this sprint.

Public GETs on 29 November at 21:33–21:34 UTC returned HTTP200 for all three
candidates. ISO-XP had 13 fresh offers from two retailers and nine variant
choices, while its unresolved-selection hero said Price unavailable, availability
being rechecked and No offer available. Explicit Choco Caramel2075 and Choco
Bueno2073 selections both show GBP44.98 delivered in the captured local baseline.
The confirmed gap is the misleading dead end before selection, not missing
pricing logic or missing nutrition. The shared product page now uses its existing
resolved/fresh offer collection and price validator for this one continuation:
Prices by variant, a short instruction and a native anchor to the existing
flavour/pack chooser. Invalid selections retain their warning; stale, out-of-stock,
unresolved or unpriced offers do not create a priced-variant continuation.
No variant is selected automatically. Selected product pages retain their output.

Before implementation, main `517b2755fc3ac3e8f2be23034420396a67b05ec3` was built
with the existing isolated quality-gate environment. Reuse the existing SEO34
GET/HEAD-only local Next harness and capture script with only checkout, port and
target-path configuration: capture once, replay identical inputs after, compare
catalogue read shapes/counts, JS bytes/hashes, SEO/schema and selected controls.
Keep its six warm HTTP samples and unchanged `after <= before * 1.5 + 100ms`
guard. No extra baseline Preview, fixture system, harness or threshold change.
Focused regressions, quick/full verification, Guardian, standard CI, responsive
and keyboard QA plus targeted diff review remain review gates for the candidate;
their exact-head results belong in the single PR. No live or field-CWV claim.
Test files are not added, removed or renamed; review the existing inventory seal.

Primary business metric: absolute GSC organic clicks to this exact URL over
complete, settled comparable windows after a separately approved release;
baseline 1 click/5 impressions on 20–26 November. Use existing impressions,
returned queries and position as context. Use existing GA4 organic users and
retailer_offer_click only at attribution detail actually present in the existing
reports: the two-click baseline is site-wide, not ISO-XP-specific. No new event,
parameter, report file or dashboard. Refresh the pre-release baseline from an
already generated standard report when release is approved. A retailer click
is not a sale; implementation is not evidence of traffic or conversion growth.

**29 November 2026 SEO-34 CODE COMPLETE / owner-approved Draft only:**
Content Growth exception: SEO-34 beside frozen SEO-20; Draft PR only.
Only the existing /mass-gainer approved SSR serving-cost answer, verified
serving fields and confirmed exact-variant card links are authorized.
Necessary tests and evidence are in scope; SEO-20 remains frozen/binding,
SEO-17/21-33 and Stage3 off are preserved. No merge, Preview/Production
deployment, data/automation/credentials write, Google submission or SEO-35.
[Exact scope and evidence](rollouts/seo34-mass-gainer-serving-value-2026-11-29.md).

**28 November 2026 SEO-17 CODE COMPLETE / owner-approved v2:** exact shorter
`seo17-whey-switching-20261128-v2`, approved at `2026-11-28T15:11:00Z`, is a
literal SSR section below all whey offers and methodology, before FAQs. One
existing comparison link, corporate attribution and approval date; no new
component/query/dependency. Focused89, quick1453/full4331 PASS, 0 FAIL and three
historical SKIP; paired local builds preserve reads/client JS/SEO and pass
1440/390/320px QA and the existing warm-response guard. One Draft only; exact
final SHA needs separate release approval. No merge, Preview, Production or
business write. SEO-20 remains frozen/binding, SEO-21–33 LIVE VERIFIED, Stage3
off and SEO-34 unstarted. [Approval and evidence](rollouts/seo17-whey-editorial-decision-notes-2026-11-28.md).

**19 November 2026 SEO-33 LIVE VERIFIED:** owner-approved PR#555 squash
`044d6a5da9abd42f720bd60223d7507f10eaf14c` equals approvede30b283c tree.
PR/main CI,Guardian and exact Production/Vercel SUCCESS pass. Public build
`k7pJ6kBckaZlc_Hfxs5Zs`, independent six-variant/nine-offer current-source proof,
17-route parity,1440/768/390/320px QA, keyboard links and existing warm-response
guard pass. Title/H1/schema/sitemap,standard ABE and data mechanisms remain intact.
Earlier Draft-only limits are superseded by explicit release approval. SEO-20 stays
frozen IN PROGRESS;SEO-21–32 stay LIVE VERIFIED;Stage3 off. No production-data/Google
write,Product Intelligence change or SEO-34. [Evidence](rollouts/seo33-abe-pump-intent-2026-11-19.md).

**Historical 19 November 2026 SEO-33 CODE COMPLETE:** owner-approved exact ABE Pump481 Draft
adds a buying-intent description through productPresentation/generateMetadata and
one SSR contextual paragraph below offers. Standard ABE215 and the existing
comparison remain unchanged. Current-source six-variant/nine-offer proof, paired
production builds,1440/768/390/320px QA,quick/full and unchanged warm-response guard
pass. No merge,Production,data/Google write or SEO-34. This later instruction
supersedes earlier no-SEO-33 wording only for this Draft. SEO-20 stays frozen
IN PROGRESS; SEO-21–32 stay LIVE VERIFIED; Stage3 stays off. No Guardian exception
or binding-sequence change. [Evidence](rollouts/seo33-abe-pump-intent-2026-11-19.md).

**19 November 2026 SEO-32 LIVE VERIFIED:** owner-approved PR#554 squash
`90a2931cb216e81d5a5cd4401b04dde13d857043` equals the approved0b043b71 tree. PR/main CI,Guardian and exact
Production/Vercel SUCCESS pass;public build`cd-0UX-s_6rpH1XgNejd7` confirms the
approved title/description/intro,unchanged H1 and SEO/data contracts. Independent
current-source86-row/65-schema validation,seven-width public QA,under£20,protected
routes and existing warm guard pass. This supersedes earlier Draft-only limits
for SEO-32. SEO-20 stays frozen,SEO-21–31 LIVE VERIFIED,Stage3 off. No data/Google
write,reporting schedule change or SEO-33. [Evidence](rollouts/seo32-creatine-price-intent-2026-11-19.md).

**Historical 19 November 2026 SEO-32 Draft checkpoint:** owner-approved existing /creatine
price-comparison intent is CODE COMPLETE for publication review. Concise title,
shared description/OG/Twitter/CollectionPage identity and one shorter opening
paragraph change;H1,data,ranking,under£20 and PR553 mobile containment stay intact.
Actual-source paired builds,seven-width QA and quick/full gates pass. This later
owner instruction supersedes earlier no-SEO-32 wording only for this one Draft.
No merge,Production,data/Google write or SEO-33. SEO-20 stays frozen IN PROGRESS;
SEO-21–31 stay LIVE VERIFIED;Stage3 off. Guardian/binding sequence unchanged.
[Evidence](rollouts/seo32-creatine-price-intent-2026-11-19.md).

**19 November 2026 Creatine mobile repair LIVE VERIFIED:** owner-approved
PR#553 squash5f42239e15131a2676404ca3b73b0cb0421dc531 equals tested0fcaf1c3 tree. PR/main CI,Guardian
and exact Production/Vercel SUCCESS pass. Public build`XvzanNudUjSsz1P5zkpTa`
proves document/body containment at eight widths with native touch/keyboard
table scroll,nine accessible columns,filters/sorts/drawer and unchanged under£20.
Independent actual-source86-row readback and20-route SEO/data parity pass;
existing public warm guard passes. No data write or new JS/query. SEO-20 frozen,
SEO-21–31 LIVE VERIFIED,Stage3 off. Only a short read-only next-priority selection
from existing evidence follows;no SEO-32 implementation or registration.
[Evidence](rollouts/creatine-mobile-overflow-repair-2026-11-19.md).

**19 November 2026 Creatine mobile repair CODE COMPLETE:** owner authorizes
one separate bounded repair after live SEO-31/Whey releases. The absolute sr-only
action-column label escaped the static table scroll wrapper and expanded root
scrollWidth to1050px at320px. A local containing block fixes this; the redundant
main overflow hiding is removed. Nine columns,table minimum width and all data/SEO
logic remain. The labelled native scroll region supports keyboard and touch.
Eight widths,14 control cases,32 focused tests and quick/full pass. Conditional
owner approval permits normal protected release after green exact-head CI and
requires public readback. No data write or SEO-32;SEO-20 frozen,SEO-21–31 live,
Stage3 off. [Evidence](rollouts/creatine-mobile-overflow-repair-2026-11-19.md).

**18 November 2026 targeted whey technical repairs LIVE VERIFIED:** owner-approved
separate PR#552 squashc956a41408922d7857fd3894ccacaf7c580a10ff preserves exact reviewedaff1de66 tree.
PR/main CI,Guardian and Production/Vercel SUCCESS pass. Public build
`-WNI_hOBwKQEIJtIlfYR3` confirms eight-width document/body containment,
real133404 fallback and healthy743 image,filters/sort/drawer/focus,14 shared
cases and18-route SEO/data/link parity. Existing warm-response guard passes.
The external133 URL remains404; the app handles it without substituting a photo
or writing catalogue data. SEO-20 frozen,SEO-21–31 LIVE VERIFIED,Stage3 off.
No unrelated repair,Google action or SEO-32. [Evidence](rollouts/whey-mobile-thumbnail-repair-2026-11-18.md).

**18 November 2026 targeted whey technical repairs CODE COMPLETE:** after
SEO-31 LIVE VERIFIED, the owner separately authorizes only the existing narrow
filter/sort overflow and failed Critical Whey2.27kg thumbnail. The shared control
row now wraps; a small thumbnail client boundary handles real load failures while
preserving exact source/name/link and frame. No catalogue or SEO change.
Eight-width actual-source before/after QA,14 representative cases,quick/full and
the existing response guard pass. One separate repair PR may release under the
owner's stated gates; no SEO-32. SEO-20 frozen;SEO-21–31 LIVE VERIFIED;Stage3 off.
[Repair evidence](rollouts/whey-mobile-thumbnail-repair-2026-11-18.md).

**18 November 2026 SEO-31 LIVE VERIFIED:** explicit owner approval authorized
PR#551 squash merge and automatic Production. Approved headd2bf2275 merged as
`b3891dc1b952b5badf3e0361198e4cb5368343aa` with exact tree parity. Fresh quick/full, TypeScript/ESLint/build,
PR/main CI and Guardian pass. Exact latest GitHub Production/Vercel SUCCESS plus
public build`jZ4U_EKZhqscdpdH1M1SI` confirm deployment.18 public routes,
actual current-source cards/prices/links, SEO/schema/sitemap parity, four-width
QA and the existing warm-response guard pass. Existing320px overflow and external
image404 remain documented baseline issues, not SEO-31 regressions. SEO-20 stays
frozen;SEO-21–30 stay LIVE VERIFIED;Stage3 off. Separate owner-authorized targeted
technical repairs may follow; no SEO-32, data write or Google submission.
[Production evidence](rollouts/seo31-whey-search-intent-2026-11-18.md).

**18 November 2026 SEO-31 Draft checkpoint:** the owner-approved existing
`/whey-protein` improvement is CODE COMPLETE for publication review. Only two
existing SSR paragraphs clarify exact flavour/pack continuation and the different
denominators/evidence for delivered pack price, powder/kg and protein/25g.
Title/description/H1, coverage-first ranking, cards, controls, data, cache and SEO
contracts stay unchanged. Actual-source paired builds and quick/full gates pass;
existing320px overflow and one external image404 are recorded without concealment.
One Draft PR only: no merge, Production, catalogue write or Google submission.
SEO-20 stays frozen IN PROGRESS; SEO-21–30 stay LIVE VERIFIED; Stage3 stays off.
Guardian needs no exception: SEO-31 is CODE COMPLETE; no SEO-32 begins.
See [SEO-31 evidence](rollouts/seo31-whey-search-intent-2026-11-18.md).

**18 November 2026 SEO-30 LIVE VERIFIED:** the later explicit owner approval
authorized PR #550 squash merge and automatic Production. Approved head
`baba83569aa467c1be9bf3cd0d55a0d460c21d8f` merged as
`72e0502e1182c7af4a5967a2b0a4c18fb88a9705` with exact tree parity. Fresh local gates,
PR/main CI and exact GitHub Production/Vercel SUCCESS pass. Public build
`fVwqxt_Y5IFtN7dg--vcx`, independent current-source nutrition/offer
readback, all 10 guides plus 6 control pages, parameter/sitemap/schema contracts,
1440/768/390/320px QA and the existing warm-response guard pass. SEO-30 is
LIVE VERIFIED; earlier Draft-only restrictions are historical for this release.
SEO-20 remains frozen, SEO-21–29 remain LIVE VERIFIED and Stage3 stays disabled.
No data, nutrition approval, mapping, importer, workflow, analytics schedule,
Google submission or SEO-31 change. Final documentation main SHA/CI/Production
proof is recorded on [merged PR #550](https://github.com/SupplementScout/supplementscout/pull/550).
[Production evidence](rollouts/seo30-protein-guide-pair-2026-11-18.md).

**18 November 2026 SEO-30 Draft checkpoint:** the owner-approved improvement
to the existing `/guides/cost-per-25g-protein` is CODE COMPLETE for publication
review. ISO-XP Vanilla735 and Efectiv Strawberry Milkshake1196 now demonstrate
two distinct whey isolates using their own existing reviewed nutrition and fresh
delivered offers. A small SSR summary compares unrounded protein costs only when
both qualify; ties, partial/empty states and changing prices remain safe.
This later owner instruction supersedes earlier no-SEO-30 wording only for this
bounded Draft scope. One Draft PR; no merge, Production or data write is approved.
SEO-20 stays frozen; SEO-21–29 stay LIVE VERIFIED and Stage3 stays disabled.
No SEO-31 or analytics schedule/Google action. Guardian remains unchanged:
the completed Draft task is CODE COMPLETE, with only SEO-20 IN PROGRESS.
See [SEO-30 evidence](rollouts/seo30-protein-guide-pair-2026-11-18.md).

**18 November 2026 SEO-29 LIVE VERIFIED:** the later explicit owner release
approval authorizes PR #549 squash merge, automatic Production and closeout.
Final reviewed head3a2e2d8a403b0f837baedfb22c0863bf56a3b937 adds only a
deterministic test-clock correction to approved592960a9; runtime code is identical.
Squash645d6c51698c524185cfc9d9e48cdda40391bbd3 preserves that complete tree. Fresh local gates,
PR/main Quality Gate and Guardian, exact GitHub Production/Vercel SUCCESS and
changed public build6jOjXHHkhMo4PGIhR-a3i pass. Public source-bound HTML,
exact metadata/variants/delivery arithmetic,16-route SEO/sitemap readback,
nine1440/390/320px layouts and unchanged warm-response/read guards pass.
Earlier Draft-only restrictions are historical for this approved release.
SEO-20 stays frozen, SEO-21–28 stay LIVE VERIFIED and Stage3 stays disabled.
No catalogue/nutrition/mapping/history, Google, analytics schedule or SEO-30
change. Final documentation main SHA/CI/deployment proof is recorded on
[merged PR #549](https://github.com/SupplementScout/supplementscout/pull/549).
[Production evidence](rollouts/seo29-clear-whey-intent-2026-11-18.md).

**18 November 2026 SEO-29 Draft checkpoint:** exact Myprotein Clear Whey
product1470 buying clarity is CODE COMPLETE after full gates and actual-source
paired local production-build QA. One owner-approved Draft PR only; no merge,
Production deployment, data write or SEO-30. The existing summary/offer models
are reused. The later owner correction changes only product1470's meta/OG/
Twitter description; title/H1/canonical/body/schema and query/cache/tracking
contracts remain unchanged.
SEO-20 stays frozen, SEO-21–28 LIVE VERIFIED and Stage3 disabled.
[Evidence and screenshots](rollouts/seo29-clear-whey-intent-2026-11-18.md).

**18 November 2026 SEO-28 LIVE VERIFIED:** the later explicit owner approval
authorized PR #548 exact-head squash merge, automatic Production and closeout.
Squash2b48c4b73bbb0aa17814f92dfcd749ea37002606 preserves approved10dfa02d.
Fresh local gates, PR/main Quality Gate/Guardian, exact Production/Vercel
SUCCESS, changed public build and public homepage/18-route readback pass.
Responsive QA, real offer/variant arithmetic, unchanged SEO/tracking/cache,
cold12→12/warm3→3 and the existing warm-response guard pass. Earlier Draft-only
wording is historical. SEO-20 stays frozen; SEO-21–27 remain LIVE VERIFIED;
Stage3 stays disabled. No production-data/Google write or next implementation.
[Production evidence](rollouts/seo28-homepage-protein-intent-2026-11-18.md).

**18 November 2026 SEO-28 Draft checkpoint:** owner-approved homepage-only
protein-comparison decision copy is CODE COMPLETE, ready for publication
review. One static SSR block, existing destinations, existing test harness;
no new data read/client component/dependency or cache/metadata change.
Full gates, four-width local production-build QA and paired source/cache
verification pass. No merge, Production deployment or SEO-29 is authorized.
SEO-20 stays frozen; SEO-21–27 stay LIVE VERIFIED; Stage3 stays disabled.
[Evidence and before/after screenshots](rollouts/seo28-homepage-protein-intent-2026-11-18.md).

**18 November 2026 SEO-27 LIVE VERIFIED:** the later explicit owner decision
authorized exact-head squash merge, automatic Production and verified closeout
of PR #547. Squash `5e483e94fd6d044f162512d4d92a314338e448e5` has tree parity
with approved `a321fc1a931c0ec6ed58a9a80185b23a72017d21`. PR/main checks,
GitHub Production/Vercel SUCCESS, changed public build and public readback,
actual-source arithmetic/facts, unchanged SEO contracts, 1440/390px QA and
warm-response guard pass. Earlier Draft-only checkpoints are historical.
SEO-20 remains frozen; SEO-21–26 remain LIVE VERIFIED. No next task, data,
workflow, schedule or Google change. [Production evidence](rollouts/seo27-abe-product-intent-2026-11-18.md).

**18 November 2026 SEO-27 owner-approved Draft checkpoint:** one existing
standard ABE315g card is CODE COMPLETE for publication review. The owner
authorizes its copy, exact-identity guard, regression tests, minimal evidence
and one Draft PR only. Generic ABE search ownership remains unresolved, so
title/description and Pump remain unchanged. This supersedes earlier
no-next-task wording only for SEO-27; no merge, production deployment, data
write or further implementation follows. Frozen SEO-20 remains binding and
SEO-21–26 remain LIVE VERIFIED. [Evidence](rollouts/seo27-abe-product-intent-2026-11-18.md).

**18 November 2026 SEO-26 LIVE VERIFIED closeout:** owner-approved PR #546
released head `339c5472367c8377e49d84fc0a11cccd8a9a43bf` as squash
`318bff37157e1f02e40fdc5b8168b7b025a3644d` with exact tree parity. PR/main Quality Gate and
Guardian pass. Exact GitHub Production deployment SUCCESS and Vercel commit
SUCCESS, a changed public build `x6d6M-h4ZO-FddB0fktZ5`,
and source-bound public HTML prove the custom domain release. API403/SSO
protections remain intact. Both guides pass HTTP200, index/follow, self-canonical,
one sitemap URL each, parameter noindex/follow, factual schema, actual dynamic
exact-variant delivered budgets and verified unit costs, links and1440/390px QA.
Both routes now record live_verified without changing public indexability.
Earlier Draft/CODE COMPLETE checkpoints are historical. SEO-20 remains frozen/
binding and SEO-21/22/23/24/25 LIVE VERIFIED; Stage3 stays disabled. No data/
nutrition/mapping/history/importer/workflow/schedule write, Google action or
Sprint7. Google inclusion UNKNOWN; the owner handles submissions. Evidence:
`docs/rollouts/content-growth-sprint-6-2026-11-17.md`.

**18 November 2026 SEO-26 production-release approval:** the owner explicitly
authorizes PR #546, reviewed head3d5ccc21, the two prepared guide lifecycle
transitions to launch_approved, necessary existing tests/docs, full gates,
Ready for Review, guarded squash merge and automatic Vercel Production.
Only `/guides/pre-workout-under-30` and `/guides/mass-gainer-under-40`
are in scope. Earlier Draft-only/no-launch wording is historical for this
approved release. SEO-26 stays CODE COMPLETE until positive public readback
permits live_verified/LIVE VERIFIED closeout. Preserve frozen SEO-20, live
SEO-21/22/23/24/25 and Stage3 disabled. Prices remain dynamic; dated snapshots
are not values to force. No product/nutrition/mapping/history/importer/schema/
migration/workflow/schedule or production-data write, Google submission or
Sprint7. Retain API403/SSO protections and use the authorized exact GitHub/
Vercel deployment plus public build/content proof if direct API is unavailable.

**Sprint6 checkpoint:** SEO-26 is CODE COMPLETE after166 focused tests,
quick1,330/full4,054, actual-source production-build HTTP/cache and1440/390px
QA. One Draft PR is publication-review material only. Both routes remain
planned/noindex. SEO-20 stays frozen/binding and SEO-21/22/23/24/25 live.
See `docs/rollouts/content-growth-sprint-6-2026-11-17.md`.

**17 November 2026 Content Growth Sprint6 owner approval:**
Content Growth exception: SEO-26 beside frozen SEO-20; Draft PR only.
The single bounded implementation covers `/guides/pre-workout-under-30`
and `/guides/mass-gainer-under-40`, necessary existing mechanisms/tests/docs
and one natural incoming category link per guide. SEO-21/22/23/24/25 remain
LIVE VERIFIED; older Content Growth active-pair exceptions are retired.
SEO-20 remains frozen and binding. New routes stay planned/noindex. No merge,
production deployment/indexing, data/nutrition/mapping/history/importer or
workflow change, Google submission, GYM HIGH hub or Sprint7 is authorized.
This latest owner decision supersedes earlier no-next-sprint wording only
for this Sprint6 Draft scope.


**17 November 2026 SEO-25 LIVE VERIFIED closeout:** owner-approved PR #545
squash merged release head `f6ef6f44759da7546bda22daffac2c0cc4328043` as
`65983f24aadee1ec7e0f5f700800f6a10661ccb7` with identical tree. Main Quality Gate and Guardian pass.
Vercel commit SUCCESS and exact GitHub Production deployment SUCCESS,
a changed public build `9_WVqN0zBGLZhUxucMStg`, and source-bound
public readback prove release on the custom domain. Direct Vercel API403
and generated-URL SSO protections are retained. Both guides pass HTTP200,
index/follow, canonical, sitemap, factual schema, six exact variant links,
delivered/kg arithmetic and1440/390px QA. Only existing1196 approved
nutrition supports a protein metric. Both routes now record live_verified
without changing public indexability. Earlier Draft/CODE COMPLETE checkpoints
are historical. SEO-20 remains frozen/binding; SEO-21/22/23/24 stay live.
Stage3 remains disabled; no production-data write, Google action or Sprint6.
Google inclusion is UNKNOWN; the owner handles submissions. Evidence:
`docs/rollouts/content-growth-sprint-5-2026-11-17.md`.

**17 November 2026 SEO-25 production-release approval:** the owner explicitly
authorizes PR #545's two prepared guide lifecycle transitions to
`launch_approved`, necessary existing tests/docs, quality gates, Ready for
Review, guarded squash merge, automatic Vercel Production and public readback.
Only `/guides/mass-gainer-vs-whey-protein` and
`/guides/creatine-pack-size-value` are in scope. Earlier Sprint5 Draft-only/
no-launch wording below is historical and superseded for this release.
SEO-25 remains CODE COMPLETE until positive production evidence; verified
lifecycle state and LIVE VERIFIED closeout require that readback. Preserve
SEO-20 frozen/binding, SEO-21/22/23/24 LIVE VERIFIED and Stage3 disabled.
No catalogue/nutrition/mapping/history/importer/migration/workflow or schedule
write, Google submission, GYM HIGH hub or Sprint6. If direct Vercel API403
persists, retain protections and use authorized GitHub deployment evidence
plus public readback; never claim deployment without reliable verification.

**17 November Sprint5 implementation checkpoint:** SEO-25 is CODE COMPLETE.
140 focused tests, quick/full4,039, actual-source HTTP/cache and1440/390px QA
pass. Both new routes remain planned/noindex and await publication review in
one Draft PR. No merge/deployment, data/nutrition or Google write was performed.

**17 November 2026 Content Growth Sprint 5 owner approval:**
Content Growth exception: SEO-25 beside frozen SEO-20; Draft PR only.
The single bundle is `/guides/mass-gainer-vs-whey-protein` and
`/guides/creatine-pack-size-value`, selected after authenticated settled GSC
and bounded data-readiness checks. Necessary code/tests/docs and minimal
contextual links are authorized. SEO-21/22/23/24 stay LIVE VERIFIED; previous
active-pair exceptions are retired. New routes stay planned/noindex.
No merge, production deployment/indexing, data/nutrition/mapping/history or
importer/workflow change, Google submission or Sprint 6 is authorized.

**17 November 2026 SEO-24 LIVE VERIFIED closeout:** owner-approved PR #544
squash merged release head `b8bfcf7bc167edb7529c02bcda8fe3e61de3e275` as
`cd9a9d312c03db71c07e99f8c2a7b1cbaf4b5636` with identical tree.
Main Quality Gate/Guardian pass. Vercel Production
`dpl_Ch1Hdj63RwBgzVVeQ4xWHyeyjwWx` is READY on the public domain.
Both guides pass public HTTP, actual-source HTML/variant/arithmetic equality,
indexability/sitemap/schema, links and1440/390px QA. Both lifecycle entries
now record `live_verified` with unchanged public indexability. Earlier Draft/
CODE COMPLETE checkpoints below are historical. This closes the bounded
SEO-24 exception; only frozen SEO-20 remains active/binding. SEO-21/22/23
stay LIVE VERIFIED; Stage3 stays disabled. Google inclusion is UNKNOWN;
no GSC action or next sprint was performed.

**17 November 2026 SEO-24 production-release approval:** the owner explicitly
authorizes PR #544's two prepared guide lifecycle transitions to
`launch_approved`, necessary existing tests/docs, quality gates, Ready for
Review, guarded squash merge, automatic Vercel Production and public readback.
Only `/guides/whey-isolate-vs-concentrate` and
`/guides/protein-powder-pack-size-value` are in scope. The earlier Sprint 4
Draft-only/no-launch wording below is historical and superseded for this
release. SEO-24 remains CODE COMPLETE until positive production evidence;
`live_verified` and LIVE VERIFIED closeout require that readback.
SEO-20 stays frozen/binding; SEO-21/22/23 stay LIVE VERIFIED and SEO-15 Stage 3
stays disabled. No catalogue, nutrition, mapping, history, importer or workflow
write, Google submission or next sprint is authorized.

**Status date:** 18 November 2026<br>
**Owner:** SupplementScout  
**Scope:** Organic search traffic, indexation, internal discovery, search landing
pages, structured data, measurement and authority building.  
**Parent authority:** `docs/SupplementScout-Operating-Plan-2026-07-15.md`

**17 November 2026 Content Growth Sprint 4 checkpoint:** one owner-approved
SEO-24 bundle prepares two guides in a single Draft PR. Fresh main5ac0e802 and
open PR checks find no overlap. Bounded source reads plus manufacturer
ingredient/size checks qualify both topics; protein costs remain withheld
where exact approved nutrition is absent. Both routes stay planned/noindex.
No broad research, merge, production indexing/deployment, data/nutrition write,
workflow change or Google submission is authorized. SEO-20 stays frozen and
binding; SEO-21/22/23 stay live verified.
SEO-24 is now `CODE COMPLETE`: both topics have real qualified examples;
54 focused checks, quick/full (4,021 safe tests), actual-source HTTP/cache and
1440/390px QA pass. Both routes remain planned/noindex for the single Draft PR.

**17 November 2026 SEO-23 production closeout:** PR #543 released approved
head `1fb5316ff5a6c704bc29cb24d2c78223d8e30f89` as squash
`9fe3d000ea958a938af02945023be1400c6f8bd1` with tree parity. Main CI and
Vercel Production pass; public HTTP, actual-source content/arithmetic/facts,
indexability/sitemap/schema, links and1440/390px QA pass. SEO-23 is
`LIVE VERIFIED`; both routes record verified state without changing public
indexability. Google inclusion is UNKNOWN; no GSC action ran. SEO-20 stays
frozen/binding, SEO-21/22 live and Stage3 disabled. No next sprint follows.

**17 November 2026 SEO-23 production-release approval:** the owner approves
PR #543, last reviewed head `1c0fe408da4ab687c78805da99f649f0d7c773bb`,
the two guide lifecycle changes to `launch_approved`, necessary tests/docs,
guarded squash merge and automatic Vercel release. SEO-23 remains
`CODE COMPLETE` until successful public readback permits LIVE VERIFIED.
Earlier Draft-only restrictions are historical for this approved release.
SEO-20 stays frozen; SEO-21/22 remain live. No production data write, GSC
submission or next sprint is authorized.

**17 November 2026 Sprint 3 checkpoint:** the owner approves SEO-23 as one
bundle for the protein-budget and caffeine-free pre-workout guides, with
necessary tests/docs and a single Draft PR. Bounded read-only data checks
qualify both topics. No broad research, production/nutrition write, merge,
publication or GSC submission is authorized. SEO-20 remains frozen and
binding; SEO-21 and SEO-22 stay live verified.
SEO-23 is now `CODE COMPLETE`: actual-source, production-build HTTP/cache,
1440/390px browser checks and quick/full gates pass. Both routes remain
planned/noindex, awaiting a separate owner launch decision; see section 11.

**17 November 2026 SEO-22 production closeout:** PR #542 squash merge
`53d933f1bb0d263ad27b0ea4f92edaa639adf8b6` preserves approved release head
`504d854c42d23aeb3750f404944c864353d6679d`'s tree. Vercel Production is READY;
public HTTP, indexability, sitemap, actual-source calculations, links and
desktop/mobile checks pass. SEO-22 is `LIVE VERIFIED`; both route lifecycle
entries record verified state with unchanged public indexability. Google
indexing is `PENDING`: GSC successfully inspected both and reports unknown
URLs. Publication/indexability are proven; Google inclusion is not claimed.
SEO-20 remains frozen and binding; SEO-21 remains live. No next implementation
or production-data write follows.

**17 November 2026 SEO-22 production-launch approval:** the owner explicitly
authorizes PR #542, reviewed head `375c3da84eb55ceafd8d3dccfbd902e71578e7ae`,
the two guide lifecycle transitions to `launch_approved`, necessary tests/docs,
guarded squash merge, automatic Vercel release, read-only GSC checks and closeout
only after public verification. SEO-22 stays `CODE COMPLETE` pending that proof.
This supersedes earlier Draft-only restrictions for this release. No product,
nutrition or mapping write, SEO-20 change, Stage 3 activation or next sprint.

**17 November 2026 final content-quality follow-up:** the owner authorizes
bounded example replacement, a scoped protein-evidence fix and two contextual
incoming links in existing Draft PR #542. SEO-22 is `CODE COMPLETE` after this
revision's local and actual-source checks. No new project, nutrition approval/write, merge, lifecycle launch or
production deployment is authorized. SEO-20 remains frozen; SEO-21 stays live.

**17 November 2026 Sprint 2 checkpoint:** one owner-approved SEO-22 bundle
prepares the two buying guides in a single Draft PR. SEO-21 stays live verified
and SEO-20 remains frozen. No merge or production publication is authorized.
SEO-22 is now `CODE COMPLETE` with local actual-source, browser and quality-gate
evidence below; the two routes remain planned and unapproved for launch.

**17 November 2026 Content Growth production checkpoint:** the owner's later
instruction authorized PR #541's exact head, squash merge, automatic Vercel
production release and SEO-21 closeout. SEO-21 is `LIVE VERIFIED`; SEO-20
remains `IN PROGRESS`, frozen and the binding next task. The earlier
Draft-only statements describe their dated approval scope and do not negate
the subsequent explicit release authorization. No guide or next sprint is
authorized by this closeout.

**3 November 2026 SEO-19 production closeout:** SEO-19 is `LIVE VERIFIED`.
PR `#439` merged approved head
`50ffa635a7989ee7707205792b9befad1c9429f7` as final production `main`
`4bb719091cc762e806e96c097a49251ff756212d`; tree equivalence passed. Main
Project Guardian run `41623541134`, Quality Gate run `41623540890` and Vercel
production deployment passed.

Read-only public checks returned HTTP `200` for `/vitamins` and
`/multivitamins`, exactly one reciprocal link in each approved existing section
with the exact anchors, and no visible/runtime error. Canonical, robots, title,
description and schema baselines were unchanged. SEO-20 is now `IN PROGRESS`
and remains the next executable task; the title experiment is live and it is
the only SEO task `IN PROGRESS`.
SEO-18 and SEO-15 remain `LIVE VERIFIED`; SEO-17 remains `PLANNED`; SEO-02B
remains `BLOCKED`; public Stage 3 remains `DEFERRED / NOT READY` behind the
unchanged `12 / 30 / 4` gate. See the
[SEO-19 implementation record](rollouts/seo19-vitamins-multivitamins-links-2026-11-03.md)
and the [SEO-20 experiment record](rollouts/seo20-per4m-title-experiment-2026-11-03.md).

**3 November 2026 owner-authorized SEO-15 closeout:** ordinary scheduled run
`41488694982` completed successfully on `main` and captured the final read-only
evidence at `2026-11-02T17:11:40.345677Z`. Artifact `13162932296`,
`seo15-accrual-audit-41488694982-1`, digest
`sha256:6000829a0d2ddb6b48fd3b234aab6bfdb1df134e73663ea5a269ec94e89c33fb`,
reports zero database writes, `813/813` 60-day-mature identity series, `41,675`
proven and `312` quarantined observations, `461` current eligible offers and
five threshold-qualified drops. The automatic inventory has one released
candidate for one product from one represented candidate retailer; two
retailer sources are released. GYM HIGH passes its 60-day evidence gate at
`50/50` series, `2,848` proven observations, zero quarantined observations,
`25` current eligible offers and zero qualifying drops or candidates.

The owner selected `COMPLETE_WITH_STAGE3_DEFERRED`; the official ledger status
is therefore `SEO-15 = LIVE VERIFIED`. Public Stage 3 remains disabled and
`DEFERRED / NOT READY`: current breadth is `1 product / 1 candidate / 1
represented retailer` against the unchanged `12 products / 30 candidates / 4
retailers` gate. The verified bounded canary is evidence, not public readiness.
The existing scheduled read-only SEO-15 Accrual Audit continues as an
operational monitor, not an active implementation. `SEO-18` is now the next
executable task but remains `PLANNED`; no SEO task is automatically `IN
PROGRESS`. See the
[dated closeout record](rollouts/seo15-60-day-closeout-2026-11-03.md).

**2 November 2026 historical owner-approved post-SEO-15 order:** this
documentation-only governance decision changed the binding future sequence,
effective only after formal SEO-15 closeout, to `SEO-18` (homepage
self-canonical plus one clean
Help Me Choose sitemap entry), then `SEO-19` (reciprocal Vitamins and
Multivitamins links), then the `SEO-20` PER4M title-only experiment. At that
checkpoint, `SEO-15` remained the sole `IN PROGRESS` SEO task. `SEO-17`
remained `PLANNED` and returned
to owner review only when an exact, non-duplicative `/whey-protein`
owner-reviewed decision-note payload is supplied. This roadmap approval does
not authorize feature implementation, a production merge, a PER4M title
deployment, a database write or public SEO-15 Stage 3 activation. See the
[dated alignment record](rollouts/phase5-seo-roadmap-alignment-2026-11-02.md).

**15 October GYM HIGH source release:** a fresh repeatable-read,
read-only production audit confirms `50` mature non-quarantined GYM HIGH series,
`1,966` proven observations, `26` currently eligible series and zero qualifying
drops. The exact existing-gate migration passed focused tests, quick/full gates
and a production rollback rehearsal. PR `#347` merged as `a7ff61e1`; guarded
apply and independent read-only readbacks passed at production ledger `237`,
fingerprint `1272bbbbca81609d1278bc31dd9015710d0dffc2fa5c48fa8345bb5e63010747`,
with unchanged catalogue counts `1337/3632/3758/3758/34823`. GYM HIGH is the
second released retailer source, while candidates remain exactly two Jon's rows
and zero awaiting approvals. It adds no route, table, RPC, importer or executor.
Public Stage 3 remains off. See the
[release evidence](rollouts/seo15-gym-high-source-release-2026-10-15.md).

**15 October post-release readiness audit:** the latest ordinary scheduled run
`38736679434` passed, but its payload was captured at `12:42:48Z`, immediately
before the GYM HIGH release at `12:43:02Z`; it is not natural post-release
proof. A fresh read-only production audit at `13:00:45Z` confirms two released
sources, but still only two released Jon's offer candidates for one canonical
product and zero awaiting approvals. GYM HIGH and Fit House contribute no
threshold-qualified drop. The constraint is genuine candidate breadth, not
infrastructure or an approval queue. Keep the public flag off and inspect the
next ordinary run expected after `07:23Z` on 16 October. See the
[readiness audit](rollouts/seo15-post-gym-high-readiness-audit-2026-10-15.md).

**14 October GYM HIGH owner decision:** the standing `owner_deferred` decision
is ended. RA-STAB-02 completed its natural-run and correlated-watchdog
verification on 15 October, so GYM HIGH may now proceed through the existing
SEO-15 source-release gate. This is
not a public launch: no route, release-registry write or Stage 3 flag is changed
by the decision alone, and all existing freshness, identity, anomaly, readiness
and live-evidence gates remain binding.

**9 October SEO-15 monitoring activation:** the variable-gated daily audit and
authenticated read-only monitor are now active. Scheduled run `37948016384`
passed with 813 series, 26,007 linked observations and zero writes. A shared
SQL optimization removed repeated history work without changing the result;
production is now ledger `236`, fingerprint
`30c5be960a05c77a710cead483dfb84812e758c7872b0b9a6abd938021d72a5b`.
PR `#325` fixed shared delivered-price arithmetic to exact pennies and full CI
run `37954720951` passed. Authenticated production postflight shows exactly two
verified and released Jon's candidates (`1337`, `1339`), zero awaiting retailer
approval and no inventory error. Public `/deals` remains HTTP `200` without the
price-drop section because `SEO15_STAGE3_ENABLED` remains off. No offer,
catalogue, identity or price-history write occurred.

**9 October SEO-15 production checkpoint:** both exact migrations passed a
rollback rehearsal, applied successfully and passed independent read-only
postflight at ledger `235`, fingerprint
`396018525843a13082b1db09377e1469f2efc8f41bb2adfe252d0818634bcbe3`.
Catalogue counts remained `1337/3632/3758/3758/30146`. The final repeatable-read
inventory returned exactly released Jon's offers `1337` and `1339`, one exact
Jon's source release, no awaiting retailer approvals, the intended private ACL
matrix and zero writes. Monitor, schedule and public-release flags remain off.

**9 October SEO-15 staging checkpoint:** the exact bounded-evidence and
automatic-candidate migrations passed rollback rehearsal and were applied only
to staging. Independent readback passed at ledger `102`, fingerprint
`39f6e622120b0002a0019eb6f535eb303e7b58269705d0ae9ec2e89de5176a14`,
with unchanged catalogue counts `974/1981/1974/1973/1984`. The inventory RPC
returned a valid zero-candidate staging envelope, exact private ACLs and zero
writes. Production schema, monitor, schedule variable and public release remain
off and separately controlled.

**9 October SEO-15 and measurement checkpoint:** the overdue 30-day read-only
audit is complete. Production has 813 identity series and 26,007 linked
observations. Five Jon's price decreases pass the historical amount and
continuity screen; two offers (`1337`, `1339`) also remain fresh, in stock and
identity-matched. Public Stage 3 remains disabled pending its required separate
owner decision. Authenticated GSC/GA4 run `37925170969` reports 1,535 GSC
impressions and 15 clicks for 30 September-6 October, but GA4 still contains a
45-session one-user referral pattern. See the
[9 October audit](rollouts/seo15-accrual-and-growth-audit-2026-10-09.md).

**9 October bounded Stage 3 decision:** the owner approved implementation for
only the two currently qualifying Jon's offers (`1337`, `1339`), with no new
producer, history backfill or public release before final verification. SEO-15
is now the single `IN PROGRESS` SEO implementation. The shared `/deals`
selector, exact-scope read-only evidence function and UI remain behind the
default-off `SEO15_STAGE3_ENABLED` release gate.

**9 October automatic candidate follow-up:** the bounded implementation was
merged in PR `#319` as commit `a8de52515a88af55e4414c9b43cbc0ef0fcff792`;
required PR/main checks passed and the live `/deals` page remained unchanged.
The owner then approved one automatic, fail-closed candidate inventory instead
of maintaining offer IDs. Jon's is the only source-level public release; other
already enabled eligible producers are discovery-only until a separate owner
decision. Prepare the central release registry, read-only inventory RPC,
default-off admin monitor and variable-gated daily read-only audit. Do not
deploy either migration to production or enable either flag before the staged
schema and readback controls. Those staging controls subsequently passed as
recorded above.

**10 September measurement correction:** read-only run `34491056108` re-read
2–8 September with daily completeness and traffic-quality evidence. GSC settled
at 1,276 impressions/2 clicks; all seven dates are present and final/all totals
agree. Of 71 GA4 Organic Search sessions, 67 came from one user via
`search.google.com / referral`. Use 4 sessions as the conservative external
search signal. Retailer clicks and Better-value actions lack source attribution,
so no growth or conversion claim is supported. See the
[traffic-quality audit](rollouts/growth-traffic-quality-audit-2026-09-10.md).

**9 September SEO-15 follow-up:** the read-only continuity investigation is
complete. Failed scheduled runs explain all ten missing whole dates. GYM HIGH
used September 8 fallback evidence after an identity discrepancy; fresh source
recovery remains unverified. Next inspect ordinary daily runs and actual UTC
observation dates. SEO-15 remains BLOCKED, with September 16 and conditional
September 24–25 gates unchanged. See
[continuity evidence](rollouts/seo15-producer-continuity-2026-09-09.md).

## 1. Purpose

This is the live execution ledger for SEO work. The Operating Plan remains the
overall project authority; this file is its detailed SEO workstream.

Every SEO task must start by reading:

1. the current checkpoint at the top of the Operating Plan;
2. this file, including the active task and completed evidence;
3. the relevant current Next.js documentation before changing framework code.

Every SEO task must end by updating this file with:

- the final status;
- the exact evidence;
- the production verification state;
- the next active task.

Do not restart a completed task unless production evidence shows a regression.

Use the role handoff in `docs/Agent-Operating-Model.md`: Roadmap Steward,
Growth Analyst, SEO/Decision-Page Builder and Independent Release Verifier.
Role separation does not create a second ledger or grant production-data write
authority.

Run `npm run verify:project` before and after changing this ledger. Its
structural pass does not replace task-specific tests or public verification.

## 2. Status rules

| Status | Meaning |
|---|---|
| `PLANNED` | Approved roadmap item, not started. |
| `IN PROGRESS` | The active SEO task, subject only to the dated bounded Content Growth exception below. |
| `CODE COMPLETE` | Code and local tests pass, but production is not yet verified. |
| `LIVE VERIFIED` | Deployed and checked on the public site or in Search Console. This is the only completed state. |
| `BLOCKED` | Cannot progress without a named external input or decision. |
| `DEFERRED` | Deliberately postponed with a recorded reason. |

Only one SEO implementation item may be `IN PROGRESS` at a time, except the
17 November owner-approved SEO-20/SEO-21 pair in section 6. Measurement,
content research and legitimate outreach may continue in parallel when they do
not change the same files or data.

## 3. Baseline audit

Read-only audit completed on 29 July 2026:

- 1,111 active, unmerged canonical products;
- 2,106 positive-price in-stock offers;
- 920 products with at least one such offer;
- 112 products with at least two in-stock retailers;
- public sitemap returned 1,011 URLs: 11 static URLs and exactly 1,000 product
  URLs;
- therefore 111 active product URLs were absent from the sitemap because the
  product query did not paginate beyond the Supabase 1,000-row response limit;
- 191 active products had no positive-price in-stock offer and require an
  explicit index-eligibility policy rather than automatic inclusion or removal;
- GA4 is present in production behind consent;
- DNS contains Google site verification, and Search Console performance plus
  submitted-sitemap state are captured by automation; full indexed/ excluded
  page totals remain unavailable via the current authenticated API path;
- public search results show indexed home, category and product pages, and the latest
  Search Console export captured 794 indexed vs 181 not indexed pages (last update
  24 July 2026);
- the cached Google home result observed during the audit still contained an
  older heading and zero-product/zero-retailer statistics;
- existing broad landing-page matching exposes irrelevant products on some
  category pages;
- product pages have canonical metadata and useful price data but no Product
  JSON-LD or breadcrumb trail;
- discoverable external authority/backlinks appear minimal; a dedicated
  backlink tool or Search Console Links export has not yet been captured.

This baseline is evidence, not a permanent target. Refresh the counts after
material catalogue growth and before each monthly SEO review.

## 4. Objectives

The order of objectives is:

1. make every approved indexable page technically discoverable;
2. prevent irrelevant or weak pages from diluting catalogue quality;
3. create strong internal paths from home to categories to products;
4. publish data-backed high-intent comparison pages;
5. earn external references and links to those useful resources;
6. improve organic impressions, clicks and retailer click-through without
   unsupported health or marketing claims.

No traffic or ranking number is guaranteed. Decisions must be driven by Search
Console evidence and user value.

## 5. Active execution ledger

| ID | Priority | Task | Status | Definition of done |
|---|---:|---|---|---|
| SEO-00 | P0 | Establish this controlled SEO ledger and bind it into the Operating Plan. | `LIVE VERIFIED` | Both documents cross-reference the process, the active task and the completion rule. |
| SEO-01 | P0 | Remove the 1,000-product sitemap truncation. | `LIVE VERIFIED` | Pagination is tested, build passes, production sitemap contains every product allowed by the current index policy, and no duplicate URL exists. |
| SEO-02A | P0 | Replace fabricated sitemap modification dates with truthful evidence. | `LIVE VERIFIED` | Product URLs use the latest valid product-creation or offer-check timestamp; static pages omit the field until they have a truthful source; production XML is verified. |
| SEO-02B | P0 | Define sitemap/index eligibility for products without a current offer. | `BLOCKED` | Written policy covers products with no current offer and representative URLs are evaluated in Search Console before any broad noindex action. Blocker: Search Console evidence has not been captured. |
| SEO-03 | P0 | Correct category landing-page relevance. | `LIVE VERIFIED` | Magnesium, Glucosamine, Vitamins, Vitamin D and Omega 3 use reviewed inclusion logic; irrelevant audit examples are absent; regression fixtures pass. |
| SEO-04 | P0 | Build crawlable category pagination and internal product links. | `LIVE VERIFIED` | Indexable category pages expose stable anchor links to every eligible product, with canonical pagination and no indexable filter explosion. |
| SEO-05 | P1 | Server-render authoritative home statistics and freshness. | `LIVE VERIFIED` | Initial HTML contains current approved counts and freshness; no loading or zero-value placeholder becomes the search snippet. |
| SEO-06 | P1 | Add product breadcrumbs and valid Product snippet structured data. | `LIVE VERIFIED` | Markup matches visible canonical data, passes automated and external structured-data validation, and never represents SupplementScout as the direct seller. |
| SEO-07 | P0 | Capture the baseline from the already-configured Search Console property and verify the submitted sitemap. | `LIVE VERIFIED` | Authenticated Performance, GA4, Sitemaps, Index Coverage, Core Web Vitals and Links evidence are recorded, including the latest baseline and manual coverage exports. |
| SEO-08 | P1 | Launch the Whey Protein comparison landing page. | `LIVE VERIFIED` | Reviewed data-backed page covers current eligible products/offers, methodology, limitations, update time, internal links, analytics and a Search Console inspection record when authenticated report access is available. |
| SEO-09 | P1 | Launch the Pre Workout comparison landing page. | `LIVE VERIFIED` | Same quality contract as SEO-08; no unsupported formulation or medical claims. |
| SEO-10 | P1 | Publish comparison methodology and data-freshness pages. | `LIVE VERIFIED` | Delivered-price, price-history, unit-value, source and limitation rules are publicly explained and linked from priority pages. |
| SEO-11 | P2 | Normalize brand identities before brand SEO pages. | `LIVE VERIFIED` | Case/alias splits such as `PER4M` and `Per4m`, plus `Unknown`, are reviewed; uncertain identities stay unchanged for owner review and only sufficiently covered brands may proceed to indexable pages. |
| SEO-12 | P1 | Begin legitimate authority and backlink acquisition. | `PLANNED` | Priority retailer/brand/community outreach uses useful live resources; earned links and outcomes are recorded monthly; no bulk or paid-link scheme is used. |
| SEO-13 | P1 | Deliver the controlled ten-page high-intent cluster. | `LIVE VERIFIED` | Protein Bars shipped in commit `c1f97bc7cb783bca9d0edf28a7aeed6eb2bdfc2f`, production deployment `6048852742` succeeded, and public HTTP, canonical, robots, sitemap, schema, exact-pack, delivered-price and internal-link checks passed. |
| SEO-14 | P1 | Launch eligible brand and retailer landing pages. | `LIVE VERIFIED` | Applied Nutrition, Per4m, BioTech USA and eBay UK are individually gated and live verified. The GYM HIGH owner defer ended on 14 October, but any new page still requires a fresh gate, route registration and the complete indexability lifecycle; no dynamic page generator exists. |
| SEO-15 | P1 | Launch a data-backed deals and price-drops page. | `LIVE VERIFIED` | Stage 1/P0, approved Stage 2A producers, the bounded default-off canary and the automatic read-only monitor are production verified. Final ordinary scheduled run `41488694982` proves `813/813` 60-day maturity and zero writes. Owner closeout decision: `COMPLETE_WITH_STAGE3_DEFERRED`. Public Stage 3 remains disabled and not ready at `1 product / 1 candidate / 1 represented retailer` against the unchanged `12 / 30 / 4` gate; monitoring continues operationally with no backfill or automatic producer approval. |
| SEO-16 | P1 | Launch guarded two-product comparison. | `LIVE VERIFIED` | Commit `7eec604` deployed the owner-approved lifecycle launch on 26 August 2026. Public base and pair checks passed HTTP, robots, canonical, exact-pack and delivered-price contracts; the homepage link and exactly one sitemap entry were verified. |
| SEO-17 | P2 | Add owner-reviewed expert decision notes. | `CODE COMPLETE` | Exact v2 `/whey-protein` switching note approved at `2026-11-28T15:11:00Z`; literal SSR below offers/methodology, before FAQs, with dated editorial judgement and provenance. Local exact-copy/SEO/data-read/JS/layout/performance checks and quick/full pass. One Draft only; separate exact-final-SHA release approval, merge, deployment and public postflight remain required before LIVE VERIFIED. No unsupported medical/formulation claims or new component/query. See `docs/rollouts/seo17-whey-editorial-decision-notes-2026-11-28.md`. |
| SEO-18 | P1 | Add the homepage self-canonical and one clean Help Me Choose sitemap entry. | `LIVE VERIFIED` | PR `#437` merged as production `75097fc49deeb1e9dfce582d7602c6b6c5b107c3`; tree equivalence, main Quality Gate `41614046140`, Vercel deployment and public homepage, Help Me Choose base/parameter and sitemap contracts all passed with no title, description, robots, behavior, schema or lifecycle-registry regression. |
| SEO-19 | P1 | Add reciprocal Vitamins and Multivitamins contextual links. | `LIVE VERIFIED` | PR `#439` merged as production `4bb719091cc762e806e96c097a49251ff756212d`; tree equivalence, main Project Guardian `41623541134`, Quality Gate `41623540890`, Vercel deployment and public HTTP, link-placement, anchor, canonical, robots, metadata and schema checks passed. No loader, pagination, indexability, data or generic link-system regression occurred. |
| SEO-20 | P1 | Run the PER4M title-only CTR experiment. | `LIVE VERIFIED` | Experiment closed by owner decision with **No confirmed CTR improvement** after the 28-day, 500-page-impression and 300-brand-query gates were met. PR [#441](https://github.com/SupplementScout/supplementscout/pull/441) and the public readback verify the deployed title, which remains in effect. [Final measurement and retained title](rollouts/seo20-per4m-title-experiment-2026-11-03.md#17-december-2026-experiment-closeout). |
| SEO-21 | P1 | Content Growth: expand `/creatine#under-20` using exact-variant delivered prices. | `LIVE VERIFIED` | Owner-authorized PR #541 squash merge `e1d9a6d34ad41351822b8907cac045bac7f3cb52` preserves the approved tree. Main Guardian and Quality Gate pass; Vercel production `dpl_2ZHgzALoSDsz9Yu1YfMQeVSEuriB` is READY. Public HTTP/data and metadata contracts, real exact-variant links, desktop/390px responsive layout and warm-response performance checks pass. SEO-20 is untouched. Two guide drafts and seven briefs remain review material only. |
| SEO-22 | P1 | Content Growth Sprint 2: /guides/supplement-prices-including-delivery and /guides/cost-per-25g-protein. | `LIVE VERIFIED` | PR #542 released as53d933f1 with tree parity; Vercel Production READY. Public200, base index/follow, parameter noindex/follow, canonicals, one sitemap URL each, schema, actual-source arithmetic, links and1440/390px QA pass. GSC inspections succeed but both URLs remain unknown to Google: indexing PENDING. No data writes; SEO-20 frozen and SEO-21 live verified. |
| SEO-23 | P1 | Content Growth Sprint 3: /guides/protein-powder-under-30 and /guides/caffeine-free-pre-workout. | `LIVE VERIFIED` | Owner-approved PR #543 squash9fe3d000 preserves the reviewed tree; main CI and Vercel Production READY. Public200, base index/follow, parameter noindex/follow, canonicals, one sitemap URL each, factual schema, actual-source HTML/calculations/applied caffeine facts, links and1440/390px QA pass. Performance follow-up passes unchanged guard; cold DNS traces retained. Google inclusion UNKNOWN; no GSC/data writes. SEO-20 frozen; SEO-21/22 live. |

| SEO-24 | P1 | Content Growth Sprint 4: /guides/whey-isolate-vs-concentrate and /guides/protein-powder-pack-size-value. | `LIVE VERIFIED` | Owner-approved PR #544 squash cd9a9d312c03db71c07e99f8c2a7b1cbaf4b5636 preserves the reviewed tree. Main Quality Gate/Guardian pass; Vercel Production dpl_Ch1Hdj63RwBgzVVeQ4xWHyeyjwWx READY. Public HTTP/source-bound exact variants, delivered arithmetic, indexability/canonical/sitemap/schema, links and1440/390px QA pass; warm response guard passes. Missing nutrition remains withheld. No production-data or Google write. SEO-20 frozen; SEO-21/22/23 live. |

| SEO-25 | P1 | Content Growth Sprint5: /guides/mass-gainer-vs-whey-protein and /guides/creatine-pack-size-value. | `LIVE VERIFIED` | Owner-approved PR #545 squash 65983f24aadee1ec7e0f5f700800f6a10661ccb7 preserves the reviewed tree. Main Quality Gate/Guardian and exact GitHub Production/Vercel commit statuses pass; changed public build 9_WVqN0zBGLZhUxucMStg proves domain promotion without bypassing API403/SSO. Public HTTP200, indexability/canonical/sitemap/schema, actual-source initial HTML, six exact variants, delivered/kg/protein arithmetic, links,1440/390px QA and unchanged warm-response guard pass. Missing nutrition stays withheld. Google inclusion UNKNOWN; no data/GSC write. SEO-20 frozen; SEO-21/22/23/24 live. |

| SEO-26 | P1 | Content Growth Sprint6: /guides/pre-workout-under-30 and /guides/mass-gainer-under-40. | `LIVE VERIFIED` | Owner-approved PR #546 squash 318bff37157e1f02e40fdc5b8168b7b025a3644d preserves the reviewed tree. PR/main Quality Gate and Guardian pass. Exact GitHub Production/Vercel commit SUCCESS plus changed public build x6d6M-h4ZO-FddB0fktZ5 prove custom-domain deployment without API403/SSO bypass. Public HTTP200, indexability/canonical/sitemap/schema, current-source initial HTML, exact variants, delivered budgets/unit costs, links,1440/390px QA and unchanged warm-response guard pass. No unverified nutrition or production-data/Google write. SEO-20 frozen; SEO-21/22/23/24/25 live. |

| SEO-27 | P1 | Improve buying-intent clarity on existing /product/applied-nutrition-abe-ultimate-pre-workout-315g only. | `LIVE VERIFIED` | Owner-approved PR #547 squash5e483e94 preserves approved tree. PR/main Quality Gate and Guardian pass; exact GitHub Production/Vercel SUCCESS and new public build cUA2uOSFCTHL4PrKVYSEZ prove release. Public200, actual-source variant/delivered-price/date/caffeine and SEO/tracked-link contracts,1440/390px QA and unchanged warm-response guard pass. No product-data/Google write; SEO-20 frozen and SEO-21–26 live. Evidence: docs/rollouts/seo27-abe-product-intent-2026-11-18.md. |

| SEO-28 | P1 | Homepage protein-comparison search intent: compact decision copy and contextual navigation. | `LIVE VERIFIED` | Owner-approved PR #548 squash2b48c4b7 preserves approved10dfa02d tree. Fresh local gates, PR/main Quality Gate/Guardian and exact GitHub Production/Vercel SUCCESS pass. Public buildGcAMDDlZE-2hHGYdLaWvx, initial HTML,18-route SEO/sitemap readback, actual variant/pricing/unit arithmetic and1440/768/390/320px QA pass. Cold reads12→12, warm3→3; unchanged cache, initial client assets and warm-response guard. EKM image works publicly; local NAT64 limitation remains separate. No data/Google write; SEO-20 frozen, SEO-21–27 live. Evidence: docs/rollouts/seo28-homepage-protein-intent-2026-11-18.md. |

| SEO-29 | P1 | Improve existing Myprotein Clear Whey product1470 buying clarity. | `LIVE VERIFIED` | Owner-approved PR #549 squash645d6c51698c524185cfc9d9e48cdda40391bbd3 preserves final3a2e2d8a tree and approved runtime implementation. Fresh quick/full gates and PR/main Quality Gate/Guardian pass; exact GitHub Production/Vercel SUCCESS and public build6jOjXHHkhMo4PGIhR-a3i prove deployment. Public200, exact description/OG/Twitter, initial summary, current-source variants/delivery/date/arithmetic, unchanged canonical/robots/schema/sitemap/tracking and nine1440/390/320px layouts pass. Warm guard and runtime reads7→7/9→9 pass. No production-data/Google write; SEO-20 frozen, SEO-21–28 live, Stage3 off. Evidence: docs/rollouts/seo29-clear-whey-intent-2026-11-18.md. |

| SEO-30 | P1 | Improve existing /guides/cost-per-25g-protein with two distinct reviewed whey isolates. | `LIVE VERIFIED` | Owner-approved PR #550 squash 72e0502e1182c7af4a5967a2b0a4c18fb88a9705 preserves exact approved baba8356 tree. Fresh local quick/full, PR/main CI and Guardian pass; exact GitHub Production/Vercel SUCCESS and public build fVwqxt_Y5IFtN7dg--vcx prove deployment. Public200, real exact735/1196 nutrition provenance and current delivered arithmetic, dynamic comparison/partial-state rules, metadata/canonical/robots/schema/sitemap parity,16-route readback and1440/768/390/320px QA pass. Warm guard passes; existing instrumented cold2→2/warm0→0 and cache contracts remain unchanged. No production-data/Google write; SEO-20 frozen, SEO-21–29 live, Stage3 off. Evidence: docs/rollouts/seo30-protein-guide-pair-2026-11-18.md. |

| SEO-31 | P1 | Clarify existing Whey Protein buying intent and delivered/unit-price evidence. | `LIVE VERIFIED` | Owner-approved PR#551 squashb3891dc1b952b5badf3e0361198e4cb5368343aa equals approvedd2bf2275 tree. Fresh quick1337/full4074PASS,3 historical skips; TypeScript/ESLint/build,PR/main CI and Guardian pass. Exact Production/Vercel SUCCESS and public buildjZ4U_EKZhqscdpdH1M1SI;18 routes,real current-source cards/prices/links,canonical/robots/schema/sitemap parity,four-width QA and warm guard pass. Existing320px overflow/image404 retained as baseline; separately approved repairs follow without data writes. SEO-20 frozen,SEO-21–30 live,Stage3 off. Evidence:docs/rollouts/seo31-whey-search-intent-2026-11-18.md. |

| SEO-32 | P1 | Clarify existing /creatine UK price-comparison intent with bounded metadata and opening copy. | `LIVE VERIFIED` | Owner-approved PR#554 squash90a2931c equals approved0b043b71 tree. PR/main CI and Guardian pass;exact Production/Vercel SUCCESS plus new public build cd-0UX-s_6rpH1XgNejd7 bind deployment. Public metadata/social/CollectionPage,indexability/sitemap/current-source86-row and65-Product/Offer checks,seven-width QA,under-20/protected routes and existing warm guard pass. No production-data/Google write;SEO-20 frozen,SEO-21–31 live,Stage3 off. Evidence: docs/rollouts/seo32-creatine-price-intent-2026-11-19.md. |

| SEO-33 | P1 | Improve exact existing Applied Nutrition ABE Pump481 product buying intent. | `LIVE VERIFIED` | Owner-approved PR#555 squash044d6a5d preserves approvede30b283c tree. PR/main CI,Guardian and exact Production/Vercel SUCCESS pass; public buildk7pJ6kBckaZlc_Hfxs5Zs confirms approved description/social/SSR links. Independent six-variant/nine-offer source, own approved-applied caffeine facts,17-route SEO/schema/sitemap/tracking parity,four-width QA and existing warm guard pass. Runtime cold7/warm7 and initial client assets unchanged. No data/Google write;SEO-20 frozen;SEO-21–32 live;Stage3 off;no SEO-34. Evidence: docs/rollouts/seo33-abe-pump-intent-2026-11-19.md. |

| SEO-34 | P1 | Complete verified-serving buying answer on /mass-gainer using existing card metrics and confirmed variant links. | `CODE COMPLETE` | Owner-approved exact copy, existing fields and confirmed variant links pass focused67/full4361,0FAIL,3 historical SKIP,inventory373. Paired local builds prove SEO/read/client-JS parity, both control cards, four-width QA and existing performance guard. Draft only; final-head CI and separate release approval remain required. No merge/deployment/data write. Evidence: docs/rollouts/seo34-mass-gainer-serving-value-2026-11-29.md. |

| SEO-35 | P1 | Prepare two substantiated UK protein buying guides and the missing /guides index under the owner's Sprint06 decision. | `LIVE VERIFIED` | Owner-approved PR600 squash038d69fc, tree parity761c35e9; automatic Productiondpl_Gtgu9CvmF3rxhm2Q9iPzhNmyv9eD READY2026-12-07T12:47:45.174Z. Three public routes200/index/follow/self-canonical,15 guide links,16 sitemap entries, four widths/keyboard PASS. Fresh focused115, reviewed quick1633/full4661 and main CI PASS. No business-data writes; source/pricing/nutrition/protected systems unchanged. Evidence: docs/rollouts/content-growth-sprint06-2026-12-06.md. |

| SEO-36 | P1 | Publish the substantiated matched-flavour guide under the owner-approved Sprint07 release. | `LIVE VERIFIED` | PR601 approved ce606dbc normally squash merged as cea7e6a8 with tree parity88f4a2cc. Production dpl_F7PMvMBnZeuYShJ1hKWF1g53kzTY READY 2026-12-07T16:11:30.922Z; public readback 2026-12-07T16:13:20.125Z and independent 30-address/16-guide-link/17-sitemap-entry/four-width/keyboard verification PASS.15 prior guide metadata and six protected products unchanged. PR/main CI and Guardian, reviewed GitGuardian PASS. Article/source snapshots/prices unchanged; no business-data writes. Evidence: docs/rollouts/content-growth-sprint07-2026-12-07.md. |

## 6. Current active task

Content Growth exception: SEO-34 beside frozen SEO-20; Draft PR only.
The owner's 29 November decision authorizes only the existing /mass-gainer
serving-value answer and exact-variant card continuation. SEO-20 remains
frozen and the binding next measurement task. Previous active-pair exceptions
below are historical; no other implementation or release is authorized.

**18 November SEO-27 closeout:** the subsequent owner production approval has
been executed and publicly verified. SEO-27 is LIVE VERIFIED; no implementation
remains active. SEO-20 remains the frozen/binding IN PROGRESS measurement task.
SEO-21–26 retain LIVE VERIFIED status. Earlier Draft/sprint permissions below
are historical, not authority to reopen them or start another task.

**17 November 2026 Content Growth Sprint6 owner approval:**
Content Growth exception: SEO-26 beside frozen SEO-20; Draft PR only.
The single bounded implementation covers `/guides/pre-workout-under-30`
and `/guides/mass-gainer-under-40`, necessary existing mechanisms/tests/docs
and one natural incoming category link per guide. SEO-21/22/23/24/25 remain
LIVE VERIFIED; older Content Growth active-pair exceptions are retired.
SEO-20 remains frozen and binding. New routes stay planned/noindex. No merge,
production deployment/indexing, data/nutrition/mapping/history/importer or
workflow change, Google submission, GYM HIGH hub or Sprint7 is authorized.
This latest owner decision supersedes earlier no-next-sprint wording only
for this Sprint6 Draft scope.


**Sprint5 owner decision (17 November 2026):**
Content Growth exception: SEO-25 beside frozen SEO-20; Draft PR only.
Only /guides/mass-gainer-vs-whey-protein and /guides/creatine-pack-size-value
form the implementation. SEO-21/22/23/24 remain LIVE VERIFIED; their former
implementation exceptions are retired. New routes stay planned/noindex and
publication requires a separate decision. No data write, workflow change,
Google submission or Sprint6 follows.

SEO-20 alone remains active/binding and frozen. SEO-24 is LIVE VERIFIED after
PR #544 production/readback; its bounded implementation exception is retired.
SEO-21/22/23 stay LIVE VERIFIED. No next implementation follows.
Earlier Draft-only approvals below are historical.

**Sprint 4 owner approval (17 November 2026):**
Content Growth exception: SEO-24 beside frozen SEO-20; Draft PR only.
The single implementation is `/guides/whey-isolate-vs-concentrate` and
`/guides/protein-powder-pack-size-value`. Both remain planned/noindex.
SEO-21/22/23 stay live verified; previous active-pair exceptions are retired.
No other active pair, reopened completed work, changed binding next task,
missing authority, production release/data write, workflow or Google action.

**Sprint 3 owner approval (17 November 2026):**
Content Growth exception: SEO-23 beside frozen SEO-20; Draft PR only.
The one implementation bundle is `/guides/protein-powder-under-30` and
`/guides/caffeine-free-pre-workout`. Both start planned/noindex. SEO-21 and
SEO-22 remain live verified; their former active-pair exceptions are retired.
No other active pair, reopened completed task, changed binding next task,
missing authority, release, production write or GSC submission is permitted.

**Sprint 2 owner approval (17 November 2026):**
Content Growth exception: SEO-22 beside frozen SEO-20; Draft PR only.
The one bundle contains only `/guides/supplement-prices-including-delivery`
and `/guides/cost-per-25g-protein`, with necessary tests and documentation.
SEO-21 remains `LIVE VERIFIED`; its earlier active-pair exception is retired.
SEO-20 remains frozen and the binding next task. Guardian permits no different
active pair, missing authorization, reopened SEO-21 or additional implementation.
The later owner approval authorized launch and release; SEO-22 and its two
routes are now live verified. The earlier Draft-only marker is historical,
not authority for reopening work or starting another implementation. No
nutrition, offer, mapping, history, retailer automation, Stage 3 or GYM HIGH
change follows from closeout.

**Next executable task:** SEO-17 is the existing successor for documentation
reconciliation only, pending a separate owner decision on
[#576](https://github.com/SupplementScout/supplementscout/pull/576). The feature
was already released in [#575](https://github.com/SupplementScout/supplementscout/pull/575).
The ledger retains its previous formal status pending that reconciliation.
This pointer authorizes no implementation or redeployment. SEO-20 is closed
with **No confirmed CTR improvement**. The SEO/GEO Goal remains paused.

**17 November 2026 owner decision:** Content Growth exception: SEO-21 beside frozen SEO-20; Draft PR only.
SEO-21 is the one independent Content Growth implementation: existing
`/creatine#under-20` plus tests and supporting documentation. SEO-20 retains
its exact title, meta, H1, body, schema, direct anchors, data presentation,
measurement start, schedule and 28-settled-day / 500-page / 300-brand-query gates.
No parallel PER4M or Magnesium experiment is permitted. Code and governance
are reviewable in the same Draft PR; the Guardian remains enabled and rejects
any other active pair or missing authorization. The two guide drafts and seven
briefs authorize no new route. Merge, deployment and publication require a
separate owner decision. Supporting scope and evidence are in
[the sprint review record](rollouts/content-growth-sprint-1-2026-11-17.md);
this table remains the sole SEO status ledger.

The owner's subsequent explicit release instruction approved squash merge
of exact head `d8bb5e3c7cad547353de445740b74fe1374f0376`, automatic Vercel
production deployment and evidence-based SEO-21 closeout. Those actions have
passed; SEO-21 is now `LIVE VERIFIED`, with only SEO-20 still `IN PROGRESS`.
The earlier Draft-only restriction is historical for this scope. This grants
no next implementation, guide route, production data write or experiment change.

SEO-15 is `LIVE VERIFIED`. Owner-authorized closeout used ordinary scheduled
run `41488694982` and artifact `13162932296`: `813/813` series pass 60-day
maturity, the bounded canary and monitoring contract are production verified,
and the audit made zero database writes. Public Stage 3 is deferred, disabled
and not ready at current breadth `1 / 1 / 1` versus the unchanged `12 / 30 / 4`
gate. The scheduled read-only audit continues operationally after closeout.

Stage 3 may return for owner review only when an ordinary scheduled audit
simultaneously shows at least 12 distinct eligible products, 30 released
candidates and 4 separately owner-released represented retailers while all
identity, freshness, stock, known-delivered-total, continuity, maturity,
latest-state, source-release and conflict/quarantine gates pass. No backfill,
threshold weakening, automatic producer approval, manual evidence manufacture
or legacy/incomplete publication is permitted. Even then, Stage 3 remains off
until separate explicit owner authorization.

The latest weekly GSC/GA4 read inspected is scheduled run `43933467205`,
artifact `14259172592`, for 9-15 November. Six settled dates (9-14 November)
have 2,205 impressions, 21 clicks, 0.95% CTR and average position 32.77.
The 15 November row is non-final and excluded. GA4 reports 79 Organic Search
sessions, 13 users and 3 retailer clicks; the small sample does not establish
conversion uplift or a reliable AI acquisition channel. The 17 November owner
decision authorizes bounded Content Growth independently of interim SEO-20
results. See the dated measurement evidence below.

The SEO-15 technical plan remains the bounded design and evidence reference;
this execution ledger remains the sole SEO status and ordering authority. The
bounded canary and automatic-candidate records remain historical implementation
evidence; the 3 November closeout record governs current completion state.

**Blocked evidence task:** SEO-02B — capture Search Console evidence before
changing index eligibility for products without a current offer.

The 2 November owner decision explicitly supersedes the former post-SEO-15
ordering after review of the Phase 4 overlap and Phase 5 evidence. Future
priority changes still require named evidence, explicit owner approval and a
Roadmap Steward alignment across the authoritative documents.

Follow the binding sequence in Operating Plan section 0.0.7: SEO-15, SEO-16,
SEO-18 and SEO-19 are complete and `LIVE VERIFIED`. `SEO-20` is the next
executable task and is `IN PROGRESS`. The PER4M title-only experiment is live
in production and its measurement clock started at `2026-11-03T11:54:34Z`.
SEO-20 is not `LIVE VERIFIED` and cannot be evaluated until at least 28 settled
post-deployment days, 500 page impressions and 300 brand-navigational query
impressions have accrued.
`SEO-17` is `CODE COMPLETE` after the owner's exact v2 approval on 28 November
at 15:11 UTC and bounded local validation. Its single Draft requires separate
exact-final-SHA release approval; it does not replace frozen SEO-20 as the
binding next measurement task. SEO-13 and SEO-14 are complete, and the 250-product
multi-retailer checkpoint is independently verified complete.
SEO-07 measurement and SEO-12 legitimate authority work are continuous evidence
tracks, not permission to run a second implementation or send outreach email
while the owner's no-email decision remains in force.

## 7. Content rollout order

Current catalogue evidence supports this initial order:

| Page | Products with in-stock offer | In-stock offers | Products with 2+ retailers | State |
|---|---:|---:|---:|---|
| Creatine | 53 | 103 | 12 | Live; verify indexation and improve through the shared quality contract. |
| Whey Protein | 65 | 409 | 12 | First new high-intent landing page. |
| Pre Workout | 88 | 339 | 11 | Second new high-intent landing page. |
| Amino Acids / BCAA / EAA | 51 | 173 | 12 | Research taxonomy before page implementation. |
| Protein Bars | 4 | 27 | 3 | Exact-pack boundary passes `3 / 2 / 20`; `LIVE VERIFIED` in production. |
| Mass Gainer | 8 | 44 | 3 | Lower-volume page; publish only if query evidence supports it. |

New pages must reuse one controlled category/decision-page system. Do not create
one independent implementation per category.

The table below preserves SEO-13's reviewed cluster order and historical gate
contract. SEO-13 is complete and `LIVE VERIFIED`; completed pages must not be
rebuilt and no readiness gate may be weakened.

| Order | Candidate page | Evidence gate before implementation |
|---:|---|---|
| 1 | Amino Acids / BCAA / EAA | Reviewed taxonomy separates genuine amino-acid products from unrelated names. |
| 2 | Protein Bars | Product/box pack identity and sufficient current offers are verified. |
| 3 | Whey Isolate | Inclusion rules separate isolate, blends and misleading retailer labels. |
| 4 | Vegan Protein | Protein source and current offer coverage support a useful comparison. |
| 5 | Mass Gainer | Search evidence and current multi-retailer depth justify an indexable page. |
| 6 | Electrolytes | Relevant hydration/electrolyte products pass reviewed inclusion rules. |
| 7 | Magnesium Glycinate | Form-specific identity is reliable and does not include unrelated magnesium forms. |
| 8 | Multivitamins | Taxonomy and serving/value data support a meaningful comparison. |
| 9 | Ashwagandha | Product identity is reliable and content avoids unsupported health claims. |
| 10 | Creatine Monohydrate | The page adds distinct decision value beyond the existing `/creatine` page and avoids keyword cannibalisation. |

The Growth Analyst records the gate evidence; the Builder implements only the
active eligible page; the Verifier checks it independently; the Roadmap Steward
then records `LIVE VERIFIED` and advances the order.

## 8. Page quality contract

An indexable category or decision page requires:

- a stable canonical URL;
- a direct answer and clear purpose near the top;
- reviewed, relevant product inclusion;
- current offer and retailer coverage;
- delivered-price treatment and visible limitations;
- source/freshness explanation and last-updated evidence;
- stable anchor links to eligible product pages;
- useful headings based on real user decisions;
- server-rendered primary content;
- valid structured data appropriate to the page type;
- analytics and a Search Console inspection record;
- no unsupported health, dosage, safety or superiority claims;
- no thin text created only to target keyword variations.

## 9. Measurement cadence

### At every production SEO release

Record:

- commit and deployment;
- affected URLs;
- local test/build result;
- live HTTP, canonical, robots and structured-data checks;
- sitemap URL count and duplicate count;
- Search Console inspection state when account access is available.

### Weekly

Record from Search Console and GA4:

- organic impressions;
- organic clicks;
- click-through rate;
- average position;
- indexed and excluded page counts (full aggregate totals remain outside current Search Console API coverage and still require UI/export evidence);
- top queries and landing pages;
- organic retailer-offer clicks;
- newly detected technical issues.

### Monthly

Review:

- pages gaining or losing impressions;
- query gaps worth a useful page;
- content that needs improvement or consolidation;
- products and categories with stronger multi-retailer coverage;
- earned external links and referring sites;
- competitor page types only as evidence, not as templates to copy.

### Measurement evidence log

Add one row only from authenticated GSC/GA4 evidence. Do not use estimates or
invent a date to silence the Guardian.

| Date | Type | Evidence | State |
|---|---|---|---|
| 2026-10-12 | Weekly GSC/GA4 | Authenticated scheduled read-only workflow run `38289200062`, artifact `11764014630` (GitHub artifact digest SHA-256 `597b3f16c5dec6c2e3eebec9fd20230ec24f1237e4a71e8a6aeb109ea914ae64`; report SHA-256 `30dbea289d20934ec681fe16e5ba80cf19f813324abf7cdc7898b78d89ac351b`), covering 2026-10-05 through 2026-10-11. GSC final totals: 1,479 impressions, 6 clicks, 0.41% CTR and position 38.95 across 5-10 October; 11 October remained non-final with 220 impressions/1 click and is excluded from headline totals. GA4: 82 Organic Search sessions/7 users, including 70 sessions from one `search.google.com / referral` user; conservative external signal 12 sessions. One retailer click; Better-value 7 impressions/0 clicks. Sitemap 1,322 submitted URLs and 0 warnings/errors; URL Inspection 6/6 without error. Versus the previous full weekly report, impressions increased but clicks, CTR and average position worsened; no growth or conversion-uplift claim is supported. | `CAPTURED; ONE GSC DATE NON-FINAL; TRAFFIC CONTAMINATION ISOLATED; NO GROWTH CLAIM` |
| 2026-10-09 | Weekly GSC/GA4 | Authenticated read-only workflow run `37925170969`, artifact `11613338938`, report SHA-256 `698e8c154f992de529b4a8aeb1276a22ee16f49a1ecf5a4ec955f4ec20a37245`, covering 2026-09-30 through 2026-10-06. GSC: 1,535 impressions, 15 clicks, 0.98% CTR, position 36.59; all seven dates final and present. GA4: 59 Organic Search sessions/11 users, with 45 sessions from one `search.google.com / referral` user; conservative external signal 14 sessions. Zero retailer clicks; Better-value 8 impressions/0 clicks. Sitemap 1,322 submitted URLs and 0 warnings/errors; URL Inspection 6/6 without error. | `CAPTURED; TRAFFIC CONTAMINATION ISOLATED; NO CONVERSION CLAIM` |
| 2026-09-10 | Weekly GSC/GA4 | Authenticated read-only workflow run `34491056108`, artifact `10157749027`, report SHA-256 `846ff030418a4460e288f0b6ea1fbd774b914d62f31d07e104bee39974f42d3a`, covering 2026-09-02 through 2026-09-08. GSC settled at 1,276 impressions, 2 clicks, 0.16% CTR and position 54.54; all seven dates have final activity, final/all totals agree and no incomplete date is reported. GA4 reports 71 Organic Search sessions/4 users, but 67 sessions belong to one `search.google.com / referral` user; the remaining Google/Bing rows contain 4 sessions. Seven retailer clicks and the one-user Better-value funnel lack source attribution. Zero Google configuration writes. | `CAPTURED; TRAFFIC CONTAMINATION ISOLATED; NO GROWTH CLAIM` |
| 2026-09-03 | Better-value measurement validation | Authenticated read-only workflow run `33743176950` on commit `562ed4b`, artifact `9888548236` (ZIP SHA-256 `118b1122401fc307a99be1be5625d27140f4cc205fc6fbff0446b266e3edc118`; report SHA-256 `bb6bacbef5cd39798efc2d6b47c9d3b843bf2f213b147bf965da041e19139947`). Schema v3 successfully queried the existing Better-value impression/select events and the closed select-to-retailer-click user funnel with a 30-minute downstream window. The report covers 2026-08-27 through 2026-09-02 and correctly contains zero Better-value observations because the period ends before the 3 September release; this validates the reporting contract only and is not post-launch CTR evidence. URL Inspection completed 6/6 and the sitemap returned 0 warnings and 0 errors. | `VALIDATED; KPI PENDING POST-LAUNCH DATA` |
| 2026-08-31 | Weekly GSC/GA4 | Authenticated read-only workflow run `33413636032`, artifact `9766122662` (ZIP SHA-256 `982775ba4eba0d7fd191bd521e0bd929f034578e6a7cb443d658c2bd80e99355`), covering 2026-08-24 through 2026-08-30: GSC 1,076 impressions, 5 clicks, 0.46% CTR and average position 64.55; GA4 Organic Search 20 sessions, 5 users, 115 views and 0 organic retailer-offer clicks. Sitemap reported 1,115 submitted URLs with 0 warnings and 0 errors. URL Inspection completed 6/6 targets with 0 errors: five canonical `www` URLs were submitted and indexed, while the apex hostname was correctly reported as a redirect to the indexed `www` homepage. The sitemap API's `indexed: 0` remains excluded from aggregate Page-indexing evidence. This period predates the 3 September Better-value release and cannot measure its CTR. | `CAPTURED` |
| 2026-08-17 | Weekly GSC/GA4 | Authenticated read-only workflow run `32014837584`, artifact `9283110120`, covering 2026-08-10 through 2026-08-16: GSC 736 impressions, 9 clicks, 1.22% CTR and average position 61.68; GA4 Organic Search 12 sessions, 4 users, 107 views and 3 organic retailer-offer clicks. Sitemap reported 1,090 submitted URLs with 0 warnings and 0 errors. URL Inspection completed 6/6 targets with 0 errors; the five canonical `www` URLs were submitted and indexed, while the apex hostname correctly resolved as a redirect to the indexed `www` homepage. | `CAPTURED` |
| 2026-08-10 | Weekly GSC/GA4 | Authenticated read-only workflow run `31377198053`, artifact `9058392768`, covering 2026-08-03 through 2026-08-09: GSC 582 impressions, 3 clicks, 0.52% CTR and average position 61.03; GA4 Organic Search 4 sessions, 3 users, 2 views and 2 organic retailer-offer clicks. Sitemap reported 1,089 submitted URLs with 0 warnings and 0 errors. URL Inspection completed 6/6 targets with 0 errors; the five canonical `www` URLs were submitted and indexed, while the apex hostname correctly resolved as a redirect to the indexed `www` homepage. | `CAPTURED` |
| 2026-08-03 | Weekly GSC/GA4 | Authenticated read-only workflow run `30812538721`, covering 2026-07-27 through 2026-08-02: GSC 772 impressions, 1 click, 0.13% CTR and average position 59.56; GA4 43 total sessions, 3 users and 486 views (Direct), and 0 organic sessions with 0 organic retailer-offer clicks; sitemap 1,088 submitted URLs, 0 warnings and 0 errors. | `CAPTURED PARTIAL`; SEO-07 remains blocked on aggregate indexed/excluded totals, Core Web Vitals and Links evidence. |
| 2026-08-06 | Search Console manual export | Coverage export (updated 2026-07-24): 794 indexed pages, 181 not indexed pages. Major exclusion reasons: 27 noindex, 6 404, 5 robots.txt blocked, 4 redirect, 1 alternate canonical, 133 discovered not indexed, 5 crawled not indexed. | `CAPTURED PARTIAL`; SEO-07 remains blocked on Core Web Vitals and Links evidence. |
| 2026-08-04 | Search Console manual export | Core Web Vitals: last 90 days shows “Not enough usage data in the last 90 days” for device types; use PageSpeed Insights for page-level diagnostics. Links: External total 0 with no external top linked pages/sites/text; Internal total 25 with top linked pages `/affiliate-disclosure` (9), `/contact` (4), `/glucosamine` (2), `/magnesium` (2), `/omega-3` (2), `/privacy` (2), `/vitamin-d` (2), `/cookies` (1), `/vitamins` (1). | `CAPTURED` |
| 2026-08-01 | Weekly GSC/GA4 | Authenticated read-only workflow run `30702954910`, artifact `8819405398`, covering 2026-07-25 through 2026-07-31: GSC 559 impressions, 0 clicks, 0% CTR and average position 58.21; GA4 0 Organic Search sessions and 0 organic retailer-offer clicks; sitemap 1,120 submitted URLs, 0 warnings and 0 errors. The sitemap API's `indexed: 0` is not accepted as the Page indexing total because GSC already records impressions. | `CAPTURED PARTIAL`; SEO-07 remains blocked on aggregate indexed totals, Core Web Vitals and Links evidence. |

### SEO-07 manual evidence queue

SEO-07 manual evidence queue is now complete:

- [x] Search Console **Index Coverage**: total indexed/excluded pages and major exclusion reasons for the last 28 days.
- [x] Search Console **Core Web Vitals**: aggregate trend/state and top affected URLs where available.
- [x] Search Console **Links**: top internal/external linking pages and major new domains.

## 10. Guardrails

- SEO work must not modify product identity, retailer mappings, prices or offer
  automation unless a separately approved data task requires it.
- Do not index internal search/filter combinations.
- Do not create mass programmatic pages before the page-quality contract is
  automated and proven on a small set.
- Do not publish medical advice or unsupported supplement claims.
- Do not mark a task complete without live evidence.
- Do not buy bulk links, use link farms or create misleading retailer/brand
  endorsements.
- Preserve the existing catalogue, merge, import and automation safety rules.

## 11. Execution evidence

### SEO-20 - 17 December 2026 - LIVE VERIFIED experiment closeout

PR [#441](https://github.com/SupplementScout/supplementscout/pull/441) passed
the local focused title and metadata tests and the production readback on
`4930dd541629ef06a919abe78992e52db5c8e97e`. The first eligible settled
28-day period used 4 November–1 December against 6 October–2 November.
GSC Web page CTR was 0.53% → 0.23%, and matched brand-navigation CTR was
0.48% → 0.13%. The owner closed the measurement with **No confirmed CTR
improvement** and retained the deployed title. No application change was
required. [Measurement evidence](rollouts/seo20-per4m-title-experiment-2026-11-03.md#17-december-2026-experiment-closeout).

### SEO-36 — 7 December 2026 LIVE VERIFIED / production release

**7 December 2026 PR601 — owner-approved publication LIVE VERIFIED:**
Approved ce606dbcf17341b6f189c40b3883f8baf0137331 was normally squash merged as
cea7e6a82f2201bf00172d76b13123b6ff0bd9f7, with identical tree
88f4a2cc44083d61b7567d1c1136b86632ac06e7. Git/main Production
dpl_F7PMvMBnZeuYShJ1hKWF1g53kzTY is READY at 2026-12-07T16:11:30.922Z;
first public guide200 readback completed 2026-12-07T16:13:20.125Z.
Independent public verification passes new guide/library metadata, index/follow,
canonical/schema,16 guide links,17 unique sitemap entries,30 internal links,
four widths, native keyboard/table/menu controls and no new-page errors.
All15 prior guide metadata and six protected product pages are unchanged.
Approved CI/Guardian/GitGuardian and squash main CI/Guardian/Vercel pass.
Only the verified guide now changes launch_approved to live_verified; final
closeout gates and exact final commit/deployment receipts are recorded on PR601.
Article, snapshots, prices, variants, grouping, client code and readers stay
unchanged. SEO20 remains frozen/binding; SEO21–35, Experiment01 through29December,
PR576/597/598/599/600 and all retailer/nutrition/security controls are preserved.
Initial GSC: both URLs unknown to Google; indexability is not confirmed indexing.
No Google submission, business-data write, paid tool, outreach, social activity
or further content. This release supersedes prior Draft-only limits for PR601.
Finish the bounded lifecycle/evidence closeout and STOP. Evidence:
docs/rollouts/content-growth-sprint07-2026-12-07.md and companion JSON.


### SEO-36 — 7 December 2026 PR601 pre-release preparation

The owner authorised a bounded correction of reviewed b733e0db on the existing
Draft. Only the new route becomes launch_approved; clean HTML is index/follow,
query URLs remain noindex/base-canonical and the emitted sitemap contains the
route exactly once. Fresh focused67, quick1636/full4664, TS/ESLint/build/baseline/
Guardian and actual-build HTTP checks pass. All content, sources, the15 prior
guides,16-link index and protected states remain unchanged. Final exact-head CI
is recorded on PR601. No publication approval, merge, deployment or Google
submission; SEO20 remains frozen/binding and solely IN PROGRESS.
[Preparation evidence](rollouts/content-growth-sprint07-2026-12-07.md).

### SEO-36 — 7 December 2026 CODE COMPLETE / Draft only

The owner's bounded Sprint07 request authorises one distinct matched-flavour
guide after review of all25 existing briefs. Fifteen published guides remain
unchanged; the existing library gains one link. Eight retained observations
for seven variants distinguish within-storefront price ties from a508p
cross-storefront/date/coverage gap. Samples/RTD and weaker alternatives remain
HOLD for their exact evidence gaps; no quota article or new nutrition task.
Focused59, quick1636/full4664, TS/ESLint/build/baseline/Guardian and actual-build
four-width/keyboard/17-link QA pass. Existing CSS/client-source/read contracts
and protected systems are preserved. Route planned/noindex/outside sitemap;
branch deployment disabled. Exact-head CI receipts are on the Draft PR.
Only SEO20 remains IN PROGRESS and frozen/binding. No publication, deployment,
production business-data write, paid credit, Google submission or outreach.
[Evidence](rollouts/content-growth-sprint07-2026-12-07.md).

### SEO-35 — 7 December 2026 LIVE VERIFIED / production release

**7 December 2026 PR600 — owner-approved production release LIVE VERIFIED:**
Exact reviewed 1b9b21af0e1079cd4d4ce26b164a5e3ab545ad02 was ordinarily squash merged as
038d69fc12d460bccf1db2178122b57536548492; tree761c35e914c0f87b1a136aa27645fbb930985eea
is identical to the approved tree. Existing checks pass; no force/admin bypass
or branch-rule change. The owner's explicit correction confirms absent branch
protection is not a prerequisite. Automatic Git/main Production dpl_Gtgu9CvmF3rxhm2Q9iPzhNmyv9eD
is READY at 2026-12-07T12:47:45.174Z; first public hub200 readback completed
2026-12-07T12:49:10.464Z. Independent public QA verifies the three new
routes,15 guide destinations,16 unique guide/hub sitemap entries, exact735/1020
links, query noindex/base canonicals, JSON-LD and homepage desktop/mobile/footer
discovery. All13 prior guide metadata and six protected product routes pass;
four widths and keyboard/table/menu QA pass with no new-route resource errors.
Fresh focused115 and Guardian pass; approved quick1633/full4661, TS/ESLint/build
and reviewed GitGuardian pass. Squash main full/Guardian/Vercel CI pass.
Minimal lifecycle/evidence closeout is gated separately before its main push.
Only the three verified routes now become live_verified; no article, price,
nutrition, snapshot, dependency, importer or new runtime reader change.
SEO20/SEO21–34, Experiment01 through29December, PR576/597/598/599 and all
retailer/Gladiator/10Reps/WheyOkay/ReviewQueue/IndexNow/PhaseA/B controls stay
protected. Production business-data writes0, paid credits0, outreach0, social0.
T0=2026-12-07T12:47:45.174Z; complete reporting windows8–14December2026 and
8December2026–4January2027, assessed only with settled final data. Initial GSC
readback: all3 URLs unknown to Google; technical indexability is not indexation.
Existing Google OAuth and inspection tools are read-only: submission0, no
IndexNow substitution or scope expansion. AI visibility NOT MEASURED. This
release decision supersedes earlier Draft-only STOP limits for PR600 alone.
Finish the bounded closeout and STOP; no next sprint. Evidence:
docs/rollouts/content-growth-sprint06-2026-12-06.md and companion JSON.

Public production readback and local tests are recorded in the release evidence.


### SEO-35 — 6 December 2026 CODE COMPLETE / Draft only

The owner's Content Growth Sprint06 strategy decision permits bounded new
content beside the frozen SEO20 measurement, without reopening SEO21–34.
Two verified exact variants support monthly protein budgeting and a clear/
regular whey format/value comparison. A third guide is withheld because the
creatine capsule ingredient/form basis and matched bar multipack remain
insufficient. The independently missing /guides index links all13 existing
guides and the two prepared guides. Old articles and price archives are intact.

Draft PR#600, code commit e029ed1bd6c68c255169a46c51f036367999c4e9:
focused64/64; quick1633 PASS,3 existing SKIP; full4661 PASS,3 existing SKIP;
TypeScript, ESLint (5 prior warnings), build, baseline migrations and Guardian
PASS. Local production-build QA covers1440/768/390/320, native keyboard/table
focus,29 internal links, query-parameter noindex, clean canonicals, WebPage/
BreadcrumbList schema and one sitemap entry per new route. Existing CI on
that code commit passes full/Guardian/GitGuardian; the documentation closeout
head is verified separately on the PR. No public production verification is
claimed for new routes. Their branch-only launch_approved state implements
explicitly requested indexable Draft HTML; release remains withheld. Evidence:
docs/rollouts/content-growth-sprint06-2026-12-06.md. No merge, deployment,
production write, paid credit, Google submission, social activity or outreach.

### SEO-34 — 29 November 2026 CODE COMPLETE / Draft only

The owner's exact serving-value copy is SSR on existing /mass-gainer, with
existing verified count/declared grams beside the unchanged serving price.
The winning resolved active product-bound variant supplies every main-card
product link and the existing Quick decision product continuation.
Canonical/schema URLs and all shared loaders/pricing/nutrition/cache stay
unchanged. Focused67/full4361 PASS,0 FAIL,3 historical SKIP,inventory373;
paired local production builds show cold2-to2/warm0-to0 reads, identical
673525B initial client JS and metadata/schema, four-width QA and the existing
warm-response guard29.09-to42.21ms (limit143.64ms). This is local evidence,
not deployment, field CWV, Google indexing or organic uplift.
Final exact-head CI and the separate owner release decision remain gates.
Only frozen SEO20 remains IN PROGRESS; SEO34 is CODE COMPLETE. No merge,
deployment/data/Google/automation write or next task.
See [scope and evidence](rollouts/seo34-mass-gainer-serving-value-2026-11-29.md).

### 28 November 2026 - SEO-17 owner-approved decision notes CODE COMPLETE

- Owner approval `2026-11-28T15:11:00Z` binds exact payload v2, corporate
  attribution, approval date, three bold-labelled tips and one `/compare` link.
  The unapproved v1 is not implemented. Source facts and editorial judgements
  were checked separately against the six specified live pages on 28 November.
- One SSR section reuses the existing whey page layout below all offers and
  the complete methodology section, before FAQs; no new component, data read,
  API call, dependency, content registry or cache. Existing data/SEO/affiliate
  contracts remain unchanged.
- Focused89, quick1453/full4331 PASS; 0 FAIL, three unchanged historical SKIP;
  TypeScript, ESLint, production build, baseline, inventory373 and Guardian pass.
  Paired reads2/2 cold,0/0 warm; client JS673528/673528 bytes; HTML+4112 bytes;
  warm median67.56/71.33ms passes the unchanged guard. Local1440/390/320px QA
  confirms no overflow and preserves controls/offers. This is not live evidence.
- One Draft PR only, with the exact branch's Vercel deployment disabled before
  first push. No merge/Production/public-postflight claim. The final SHA needs
  a separate owner release decision; SEO-17 is not LIVE VERIFIED.
- SEO-20 frozen and binding, SEO-21–33 LIVE VERIFIED, SEO-15 public Stage3 off,
  SEO-34 unstarted; no production business or Google write, automation change
  or Predators Gear access. [Approval, provenance and validation](rollouts/seo17-whey-editorial-decision-notes-2026-11-28.md).

### 19 November 2026 - SEO-32 production release LIVE VERIFIED

- Explicit owner approval executed PR#554 normal squash90a2931c with full tree
  parity to approved0b043b71. PR/main local/full checks and Guardian pass;
  exact Production/Vercel SUCCESS plus changed public build prove deployment.
- Public HTTP200,approved metadata/social/CollectionPage/intro,one H1,canonical/
  robots/parameters/sitemap,current-source variants/prices/delivery/schema,
  seven-width responsive/native-scroll QA and existing performance guard pass.
- SEO-32 LIVE VERIFIED after public readback. Under£20 and PR553 containment
  preserved;SEO-20 frozen,SEO-21–31 live,Stage3 off. No production-data/Google
  write,schedule change or SEO-33. Final documentation main SHA/CI is on PR#554.
  [Production evidence](rollouts/seo32-creatine-price-intent-2026-11-19.md).

### 19 November 2026 - SEO-32 existing Creatine comparison CODE COMPLETE

- Owner approves one bounded Draft PR from9c4b527b. Title/shared metadata and
  one shorter SSR paragraph clarify broad UK price-comparison intent. H1,Product/
  Offer data,under£20,mobile scroll region and protected routes remain unchanged.
- Local quick/full,TypeScript,ESLint,Next build,seven-width actual-source QA,
  source-bound prices/variants,SEO contracts and existing warm-response guard pass.
  Existing GSC projections and UNKNOWN attribution are separated in the evidence.
- SEO-32 CODE COMPLETE,not LIVE VERIFIED. No merge,Production,data/Google write
  or SEO-33. SEO-20 frozen IN PROGRESS;SEO-21–31 live;Stage3 disabled.
  [Evidence](rollouts/seo32-creatine-price-intent-2026-11-19.md).

### 19 November 2026 - Creatine mobile repair LIVE VERIFIED

- Owner-approved PR#553 exact head0fcaf1c3b0b3e317deb1857e361b945258f94ccd
  squash5f42239e15131a2676404ca3b73b0cb0421dc531,merged2026-11-19T09:02:13Z;full tree parity confirmed.
  Local quick1341/full4078PASS,3 unchanged archive skips,32 focused cases,
  TypeScript/ESLint/build,Guardian and PR/main CI pass.
- Latest Production7908660373/Verceldpl_DvNYm2bUHYKrk94zK7yNUBSDZDQVSUCCESS,
  public buildXvzanNudUjSsz1P5zkpTa;readback2026-11-19T09:04:39.485Z.
- All eight public widths keep root/body scrollWidth<=clientWidth. Relative
  scroll wrapper contains absolute accessibility labels;main clipping removed.
  Native touch/keyboard scroll,nine named headers/caption,last-column access,
  both sorts,brand/retailer/empty states,drawer/Escape/focus and14 controls pass.
- Independent GET-only source2026-11-19T09:04:17.300Z matches86 table rows and exact
  under£20 variants/prices/check dates.20 public routes,sitemap1487,canonical,
  robots,schema,links and analytics remain unchanged. Public warm guard passes;
  unchanged loaders/cache plus local cold2→2/warm0→0 evidence prove no new query.
  No Production DB telemetry,field CWV or traffic-uplift claim.
- SEO-20–31 ledger rows unchanged;Stage3 off,no data write/retailer test click.
  Only the owner-requested short read-only next-opportunity selection follows,
  without SEO-32 registration,implementation or another PR.
  [Evidence](rollouts/creatine-mobile-overflow-repair-2026-11-19.md).

### 19 November 2026 - owner-approved Creatine mobile repair CODE COMPLETE

- Base366d0687474392beb1d4fc0cb781cb7b3014eee4; no competing repair PR. Root/non-task worktrees untouched.
- Local/public mobile and desktop320px confirm real root1050px overflow despite
  meta viewport width=device-width/initial-scale1 and body320px. The absolute
  sr-only action label atx1049.48px used BODY as containing block. Wrapper itself
  was correctly286px with1142px internal table; its static position leaked labels.
- Relative wrapper contains labels;main overflow-x-hidden is removed. Native
  focusable labelled scroll region preserves all nine columns/caption/headers.
  No shared component,client JS,query,cache,pricing,nutrition or SEO change.
-32 focused tests,quick1341/full4078PASS,3 existing archive
  skips,TypeScript/ESLint/build and Guardian pass. Eight widths,actual native
  touch/keyboard scrolling,both sorts,brand/retailer/empty states,AX tree and14
  shared control cases pass. Actual-source86-row and exact under£20 readback
  matches;local cold2→2/warm0→0 and existing response guard pass.
- Separate conditional owner-approved PR only;public evidence required before
  LIVE VERIFIED. SEO-20 frozen,SEO-21–31 rows unchanged,Stage3 off;no data writes,
  retailer test click or SEO-32. [Evidence](rollouts/creatine-mobile-overflow-repair-2026-11-19.md).

### 18 November 2026 - targeted whey technical repairs LIVE VERIFIED

- Owner-approved separate PR#552 merged2026-11-18T21:22:09Z as
  c956a41408922d7857fd3894ccacaf7c580a10ff,exact approvedaff1de66 tree. Local quick1341/full4078PASS,
  3 unchanged archive skips,TypeScript/ESLint/build,Guardian and PR/main CI pass.
- Exact Production7896626787/Verceldpl_Cr2TPErP7rbJo7zVDK2qpeRJLLxbSUCCESS,
  build-WNI_hOBwKQEIJtIlfYR3;public readback2026-11-18T21:24:30.557Z.
- All eight viewports satisfy document.scrollWidth<=clientWidth and the body
  equivalent. Filters/sort/drawer/focus,empty results and14 shared cases pass.
  Real1332.27kg404 now has an identity-specific app message;healthy7432kg image
  stays visible. Source URL is still404;no catalogue/image substitution/write.
- Independent actual source2026-11-18T21:24:13.946Z verifies104 cards/order/prices,
  delivery/arithmetic/check dates/nutrition display and product links.18 routes,
  canonical/robots/schema/sitemap1487 and analytics source retain parity.
  Existing public warm guard passes;instrumented local reads2→2 cold/0→0 warm
  and unchanged loaders/cache confirm no added reads;no Production DB telemetry
  or field CWV claim. SEO-20–31 rows unchanged;Stage3 off,no SEO-32.
- [Production evidence](rollouts/whey-mobile-thumbnail-repair-2026-11-18.md).

### 18 November 2026 - owner-approved targeted whey technical repairs CODE COMPLETE

- SEO-31 release is already verified/closed before this separate repair branch.
  Basedfd0049b24531a118f9506fa18ca12a17c4892eb; no competing repair PR exists. No SEO-32 task is created.
- Public DOM diagnosis: nowrap filter/sort group331.25px over254px available,
  right364.25px at320px viewport. Existing row now wraps within its parent.
- Product133 is Critical Whey2.27kg,products.image points to external404.
  Product743/2kg has a different valid200 image and is not a replacement.
  A small original-source thumbnail client handles real/cached load errors with
  an identity-specific message; same frame,URL validation,keyed source,no retries.
-38 focused tests,quick1341/full4078PASS,3 unchanged archive
  skips,TypeScript/ESLint/build and Guardian pass. Eight viewports and14 shared
  cases pass;local cold2→2/warm0→0,TTFB guard and repeated lab LCP guards pass.
  SEO/data/cache/analytics and SEO-20–31 rows stay unchanged;Stage3 off.
- One separate repair PR is conditionally owner-approved for normal protected
  release after green exact-head checks. No data write or unrelated repair.
  [Evidence](rollouts/whey-mobile-thumbnail-repair-2026-11-18.md).

### 18 November 2026 - SEO-31 production release LIVE VERIFIED

- PR#551 approved exact headd2bf227598bd9b8637fe23044fdef7025bc30235,
  squashb3891dc1b952b5badf3e0361198e4cb5368343aa,merged2026-11-18T20:41:44Z; full tree parity confirmed.
- Fresh quick1337/full4074PASS,3 existing archive skips,
  TypeScript/ESLint/Next16.2.9 build,Guardian and PR/main CI pass.
- Production7895673477,Verceldpl_CJzaE533AP8K7KjtXeg4TUiwFHM5SUCCESS,
  public buildjZ4U_EKZhqscdpdH1M1SI,readback2026-11-18T20:43:32.330Z.
  Both paragraphs occur in initial HTML;oneH1 and all SEO contracts remain.
- Independent GET-only source2026-11-18T20:45:03.805Z verifies104
  real cards in coverage-first order,prices/delivery/check times and product links.
 18 public routes,sitemap1487,parameters,filters/sort/drawer/focus and four
  widths pass; warm guard passes. Unchanged loader/cache code and instrumented
  local2→2 cold/0→0 warm proof remain valid; no Production DB telemetry claim.
- Existing320→364px overflow and external image404 remain baseline observations.
  Separate owner-authorized technical repairs follow only after this verified
  publication. No production-data/Google write,retailer test click or SEO-32.
  SEO-20 frozen and SEO-21–30 LIVE VERIFIED unchanged. [Evidence](rollouts/seo31-whey-search-intent-2026-11-18.md).

### 18 November 2026 - SEO-31 existing whey comparison CODE COMPLETE

- Latest owner instruction authorizes one Draft PR for existing /whey-protein,
  based on main8ec90b4b09e79c7cd38678b120524e350dfd35b2; older no-SEO-31 wording is historical.
  No competing whey PR exists; unrelated Drafts#532/#33 and root changes stay intact.
- Two existing paragraphs correct the buyer-facing powder-versus-protein unit
  distinction and explain the exact flavour/pack product continuation. The
  existing pricing/verification engine, ranking, DecisionPanel and controls stay.
- Existing authenticated GSC reports confirm111/1,97/1,137/3 page impressions/clicks
  for26Oct–1Nov,2–8Nov,9–15Nov. First weekly row, full28-day page total, exact
  page-query groups, attributable organic sessions/retailer clicks remain UNKNOWN.
  No usable local authorized exact-page API credential; no integration changes.
-16/16 focused tests, quick1337PASS/full4074PASS with the same3
  skips, TypeScript/ESLint/Next16.2.9 build and Guardian negative contracts pass.
  Paired actual-source builds preserve SEO/schema/sitemap/cards/values/links and
 13 control routes. Four widths retain layout/functionality; existing320px
  overflow and external image404 are explicitly recorded. CLS0 both; warm guard
  and cold2→2/warm0→0 read counts pass. These are local lab diagnostics.
- SEO-31 CODE COMPLETE, not LIVE VERIFIED. No merge, Production, data write,
  retailer test click, Google action, schedule change or SEO-32. SEO-20 frozen;
  SEO-21–30 LIVE VERIFIED and Stage3 disabled. [Evidence](rollouts/seo31-whey-search-intent-2026-11-18.md).

### 18 November 2026 - SEO-30 production release LIVE VERIFIED

- Explicit owner release approval authorizes Ready for Review, exact-head squash,
  automatic Production and closeout. PR #550 merged at 2026-11-18T16:57:27Z
  as 72e0502e1182c7af4a5967a2b0a4c18fb88a9705, identical to approved baba8356 tree.
  Fresh quick1336/full4073 PASS,3 existing legacy skips,0 FAIL; TypeScript,
  ESLint, production build,27 guide cases and PR/main Guardian/Quality Gate pass.
- GitHub Production 7890185474 and Vercel dpl_46hbtGXN2JkvWjn82yrr4MV1ZubS
  SUCCESS at 2026-11-18T16:58:33Z. Public build changes from
  5G92xxzNghw0hh9d8E9nM to fVwqxt_Y5IFtN7dg--vcx; first proof
  2026-11-18T16:58:49.547Z, complete public readback 2026-11-18T17:00:14.436Z.
  API403/Preview SSO protections are retained; exact webhook/public proof is used.
- Independent GET-only source at 2026-11-18T16:59:23.865Z matches both exact
  nutrition overrides to their existing reviewed records. Public initial HTML
  confirms735 Vanilla/1800g and1196 Strawberry Milkshake/2000g, verified
  protein1584g/1782g, current eligible delivered totals/unit costs/check times,
  dynamic comparison, exact product links and nutrition sources. No data write.
- All10 public guides and6 controls return200 with preserved metadata, oneH1,
  canonical/robots/schema,1,487 unique sitemap URLs and parameter noindex/follow.
  Frozen PER4M body/direct links/schema retain parity; creatine, whey, delivery,
  ABE, Myprotein Clear Whey, homepage and every other published guide pass.
- Public1440/768/390/320px QA4/4 passes: no clipping, overlap, new overflow,
  runtime/HTTP errors or focus failure. Existing public warm-response guard
  passes on7 routes. Instrumented paired local cold2→2/warm0→0 remains valid
  for the identical released application tree; batching/cache tests pass fresh.
  No Production DB telemetry or field CWV improvement is claimed.
- [Dated public source, metrics and screenshots](rollouts/seo30-protein-guide-pair-2026-11-18.md).
  SEO-30 is LIVE VERIFIED. SEO-20 frozen fields/clock/thresholds and SEO-21–29
  rows stay unchanged; Stage3 off. Keep existing7/28 complete-day measurement
  after release, without analytics schedule changes, Google submission or SEO-31.

### 18 November 2026 - SEO-30 existing protein guide CODE COMPLETE

- Owner authorizes one Draft PR for the existing protein-unit-cost guide only,
  from main77a9472f7eb4ceecd6fad7ee4fc8c043dc09a50a. No open competing guide PR exists;
  old Drafts #532/#33 are unrelated. No merge or Production release is approved.
- Existing PROTEIN_PRODUCTS now pins Vanilla735/product178/1800g and
  Strawberry Milkshake1196/product746/2000g. The shared nutrition/pricing and
  exact mapping gates are unchanged. The batched loader uses one call for both
  products; the existing route's payload key moves v2→v3, with unchanged hourly
  cache/freshness/error contracts. No new route, resolver, API, dependency or JS.
- GET-only proof at2026-11-18T15:51:26.264Z matches both live overrides to
  the existing reviewed manifest. Protein totals72×22=1584g and66×27=1782g
  use verified servings, not powder mass. Current known delivered observations
  are85.52GBP at Whey Okay and64.99GBP at eBay UK; unrounded protein costs
  display1.35GBP and0.91GBP, difference0.44GBP. These are dated observations,
  never constants in the application. Stale/OOS offers are excluded.
- 1336 quick/4073 full PASS,3 existing legacy skips,0 FAIL;
  TypeScript, ESLint, production build,27 focused guide cases and Guardian pass.
  Eight before/after1440/768/390/320px layouts, actual-source SSR, parameter
  noindex, unchanged metadata/canonical/schema/1,487-URL sitemap, internal links
  and four unchanged control pages pass. Warm local TTFB22.3→20.8ms;
  cold GETs2→2, warm0→0. This is local build evidence, not Production release
  or field CWV/organic-growth evidence. [Dated proof/screenshots](rollouts/seo30-protein-guide-pair-2026-11-18.md).
- Exact-guide GSC impressions/clicks/CTR/position/query and attributable GA4
  landing sessions/retailer clicks remain UNKNOWN in existing capped reports,
  not zero. Preserve7/28 complete-day follow-up after future approved deployment;
  no new job/schedule or Google submission. SEO-20 frozen and SEO-21–29 statuses
  unchanged; Stage3 disabled. SEO-30 is CODE COMPLETE, not LIVE VERIFIED.

### 18 November 2026 - SEO-29 production release LIVE VERIFIED

- Owner-authorized PR #549 merged at2026-11-18T15:15:58Z as645d6c51698c524185cfc9d9e48cdda40391bbd3;
  exact tree parity with reviewed3a2e2d8a. The only follow-up to approved592960a9
  freezes the existing caffeine-loader TEST clock to its dated fixture: the
  failure reproduced on original main when its24h fixture expired.17/17 focused
  cases,45 product-presentation cases, quick1,328 pass/3 existing skips and
  full4,065 pass/3 same skips pass; no new skips or runtime change.
- TypeScript, ESLint, production build, manifest seal, Project Guardian and
  PR/main CI pass. Production7887440889, Verceldpl_7XbCxA3ZBp3nTUdMxEvXUGEcxuUB
  SUCCESS at2026-11-18T15:16:57Z; public build changes from
  uqJ4jcOCjbjSdrHsZAaHr to6jOjXHHkhMo4PGIhR-a3i. First proof
  2026-11-18T15:17:12.270Z; complete public readback2026-11-18T15:19:27.024Z.
- HTTP200 and actual-source initial HTML verify both exact packs, one retailer,
  known shipping/decimal totals/check dates, approved summary and exact meta/OG/
  Twitter text. No unverified25g cost. Existing canonical/robots, Product and
  BreadcrumbList rules,1,487 unique sitemap URLs, tracked offer anchors and
 16-route regression readback pass. HEAD204 only; no synthetic offer GET.
- Nine public layouts1440/390/320px × base/Peach/Orange pass with no clipping,
  overlap, new horizontal overflow, runtime exceptions or HTTP errors; keyboard
  focus and flavour buttons pass. Warm-response guard and paired actual-source
  local reads7→7/9→9 pass. Cache/client architecture unchanged; no field CWV claim.
- [Dated sources, exact metrics and public screenshots](rollouts/seo29-clear-whey-intent-2026-11-18.md).
  SEO-20 clock/thresholds/frozen fields and SEO-21–28 ledger rows remain unchanged.
  Stage3 stays disabled. Existing7/28 complete-day follow-up stays in place,
  with no analytics schedule change or GSC submission. No SEO-30 begins.

### 18 November 2026 - SEO-29 historical Draft checkpoint CODE COMPLETE

- Owner authorizes one bounded Draft PR from main2794c555 for existing
  product1470 only. No concurrent product PR was open. No merge, Production,
  catalogue/nutrition/mapping/history write or SEO-30 is authorized.
- Exact identity guard and the existing Product summary replace the generic
  "is a supplement" body copy. Current variant labels/store count use only
  already-loaded fresh in-stock, identified offers. Empty/error/unresolved
  states stay useful without invented variants, prices or protein values.
- GET-only source proof confirms Peach Tea4649/244g and Orange Mango4633/261g,
  one Holland & Barrett retailer,17.00+3.49=20.49 GBP per pack at the recorded
  check time. Neither exact variant has approved nutrition; no25g cost is shown.
  These are dated observations, not hardcoded prices or assumed500g packs.
- Original content validation:43 focused tests, quick1,331/full4,066 scheduled cases, TypeScript, ESLint,
  production build and Project Guardian pass;3 existing legacy artifact skips
  remain unchanged. Original metadata/H1/canonical/robots, schema entity/offer rules,
 1,487-URL sitemap, tracked links and unrelated card/homepage contracts pass.
- Paired actual-source local production builds retain7→7 GETs for base and
 9→9 for each exact variant across six warm samples. Warm full-response
  medians694.2→689.0ms base,638.9→633.4ms Peach and656.8→724.0ms Orange pass
  the existing before×1.5+100ms guard. No field CWV improvement is claimed.
- Nine1440/390/320px candidate layouts, existing flavour-button offer selection,
  contextual-link keyboard focus and before/after screenshots pass, with no
  runtime/HTTP errors. [Evidence](rollouts/seo29-clear-whey-intent-2026-11-18.md).
  Exact-card GSC/landing-session/offer-click baseline is UNKNOWN, not zero.
  Retain7/28 complete-day follow-up only after separate owner release approval.
- SEO-29 is CODE COMPLETE review material, not LIVE VERIFIED. SEO-20 remains
  frozen, SEO-21–28 LIVE VERIFIED, Stage3 disabled and existing schedules intact.
- The later owner correction replaces only the exact product's generic meta
  description with the requested UK price/flavour/pack/delivery text, reused
  for Open Graph and Twitter by generateMetadata. The existing strict identity
  guard and productPresentation mechanism are reused. Product summary, schema,
  title/H1/canonical/robots/sitemap and other products stay unchanged. Exact
  value, new-head tests/CI and rendered HTML proof are recorded on PR #549.

### 18 November 2026 - SEO-28 production release LIVE VERIFIED

- Later explicit owner approval authorizes Ready for Review, exact-head squash,
  automatic Production and evidence-based closeout. PR #548 merged at12:39:17Z
  as2b48c4b73bbb0aa17814f92dfcd749ea37002606 with exact approved10dfa02d tree.
  Fresh verify:quick/full, TypeScript, ESLint, production build and PR/main
  Quality Gate/Guardian pass; three existing legacy fixture skips remain.
- GitHub Production7883508663 and Vercel dpl_4iwEC4GX5BQizKP2PiE9FpcLmDGv
  report SUCCESS at12:40:18Z. Public build changes fromG5rZE-n-tlTYR8szQzAT0
  toGcAMDDlZE-2hHGYdLaWvx. First positive homepage proof12:40:27.542Z;
  full public readback12:42:05.402Z. API403/SSO protections are retained.
- Public200, initial H2/advice/five anchors, one unchanged H1, metadata/OG/
  Twitter/canonical/robots/schema and1,487-URL sitemap parity pass. PER4M,
  protein hubs, creatine/under-20, ABE base/1672 and all ten guides remain valid.
  Real GET-only source checks verify featured exact variant, three offers,
  delivery sums, dates, approved unit metrics and all three secondary cards.
- Public1440/768/390/320px screenshots, keyboard/focus, category expansion
  and search results pass. Hero/search/featured/category geometry is identical;
  CLS0 and no runtime/HTTP errors. Initial client asset URLs/bytes are unchanged;
  an optional existing My Supplements desktop prefetch is recorded separately.
- Five public warm-response guards pass; homepage TTFB657.4→723.3ms. DNS
  errors0 and network timings are separate; no field CWV improvement claim.
  Fresh local cold reads12→12, warm3→3. [Production proof and screenshots](rollouts/seo28-homepage-protein-intent-2026-11-18.md).
- SEO-28 is LIVE VERIFIED. Final documentation-only main SHA/CI/deployment
  confirmation are recorded on merged PR #548. SEO-20 clock/thresholds,
  live SEO-21–27, Stage3 disabled and manual owner GSC handling are unchanged.
  No catalogue/nutrition/mapping/offer/history/importer/workflow/Google write,
  Myprotein Clear Whey implementation or SEO-29 occurred.

### 18 November 2026 - SEO-28 homepage protein intent CODE COMPLETE

- Owner authorizes one bounded Draft PR from main92091e13, without merge,
  production deployment or SEO-29. No concurrent homepage PR was open.
- A static server-rendered decision block follows existing category/deal
  navigation. It explains exact flavour/pack matching, known delivery and
  verified protein-cost requirements; whey is primary, isolate/vegan are
  alternatives and the two existing guides support budget/value decisions.
- Project Guardian before/after, quick1,331/full4,059 scheduled cases,
  TypeScript, ESLint, Next16.2.9 build and43 focused homepage tests pass.
  Three existing legacy artifact-dependent skips are unchanged.
- Actual-source paired local builds preserve metadata/schema/robots/sitemap,
  hero/search/featured/category geometry, existing tracked links and controls
  for PER4M, ABE, creatine and all ten SEO-22–26 guides. Responsive QA passes
  at1440/768/390/320px. Cold reads12→12; warm reads3→3 across eight requests
  per build. Local warm medians389→308ms; no field CWV improvement is claimed.
- [Short evidence record and screenshots](rollouts/seo28-homepage-protein-intent-2026-11-18.md)
  retain the complete19Oct–15Nov GSC baseline and explicit UNKNOWN rows.
  Public homepage remains unchanged. SEO-28 is CODE COMPLETE, not LIVE VERIFIED;
  SEO-20 and live SEO-21–27 are untouched. No production-data/Google write.

### 18 November 2026 - SEO-27 production release LIVE VERIFIED

- Owner-authorized exact head a321fc1a931c0ec6ed58a9a80185b23a72017d21
  squash merged in PR #547 as5e483e94fd6d044f162512d4d92a314338e448e5
  at11:14:50Z with identical tree. Required PR/main Quality Gate and Guardian,
  fresh verify:quick/full, TypeScript, ESLint and production build pass.
- Exact GitHub Production deployment7881636613 and Vercel
  dpl_Ne7QEbAiCVEMiBBALdPvXyq6vaM1 report SUCCESS. Public build changed from
  lAMmMOJjK6sdUxAg21eq7 to cUA2uOSFCTHL4PrKVYSEZ; the custom domain, ABE
  and all checked routes agree. No private API/SSO bypass. First public ABE
  verification2026-11-18T11:16:11.921Z; full readback and14 responsive cases pass.
- Public HTTP200, new SSR copy and both contextual links, exact Baddy Berry1672
  and Pump763, current-source delivered arithmetic/check dates/stock and
  approved/applied caffeine attribution pass. HEAD /go checks return204 without
  recording synthetic clicks. Canonical/robots/title/H1/schema and sitemap
  contracts match baseline; no ambiguous Product aggregate was added.
- Public controls cover Pump, Clear Whey, CNP, PER4M product/hub, another whey
  card, homepage, creatine/under-20 and all ten SEO-22–26 guides. Warm exact-ABE
  TTFB989.7→990.6ms; base890.4→1038.5ms; all six measured routes pass the existing
  before*1.5+100ms guard. DNS errors0; DNS/connect traces are separate. Local
  instrumented reads remain7→7; production DB counts and field CWV improvement
  are not claimed. [Detailed release evidence](rollouts/seo27-abe-product-intent-2026-11-18.md).
- SEO-27 is LIVE VERIFIED. Closeout changes documentation only; final main
  SHA/CI and post-closeout deployment/readback are recorded on merged PR #547.
  SEO-20 clock/thresholds, live SEO-21–26 and Stage3 disabled remain unchanged.
  No catalogue/nutrition/mapping/offer/history/importer/workflow/schedule or
  Google write, homepage/Clear Whey implementation or next task occurred.

### 18 November 2026 - SEO-27 ABE product intent CODE COMPLETE

- Owner-approved scope is the existing standard ABE315g card, tests and one
  Draft PR. No merge, deployment, new route, data write or next task.
- Reuses productPresentation and the existing SSR product/offer/fact renderers;
  adds no runtime query, client component, dependency or cache change.
- Exact identity tests and async page regression cases cover dynamic price,
  unknown delivery, missing facts, stale/empty/OOS/source failures, tracked
  links and isolation from Pump/PER4M/unrelated cards. Full quality checks,
  actual-source local-build readback,1440/390px visual QA and baseline comparison
  are recorded in [the SEO-27 record](rollouts/seo27-abe-product-intent-2026-11-18.md).
- Metadata and generic keyword ownership remain unchanged; GSC rows for the
  exact cards are UNKNOWN, not zero. Plan7/28 settled post-release-day checks
  using existing analytics. No GSC submission or SEO-20 measurement change.
- This is CODE COMPLETE review material, not production completion or
  LIVE VERIFIED. Only the owner may authorize a subsequent release.

### 18 November 2026 - SEO-26 production release LIVE VERIFIED

- Release head `339c5472367c8377e49d84fc0a11cccd8a9a43bf` squash merged as
  `318bff37157e1f02e40fdc5b8168b7b025a3644d` with exact tree parity. Required PR/main CI,
  Guardian,166 focused tests, quick1330/full4054 safe tests, TypeScript, ESLint
  and Next16.2.9 production build pass. No test, dependency or workflow omitted.
- Exact GitHub Production/Vercel commit SUCCESS and changed public build
  x6d6M-h4ZO-FddB0fktZ5 match the new main and both public guides.
  API403/SSO remain protected; this is the authorized public/GitHub fallback.
- Public HTTP200, one H1, index/follow, self-canonical, exactly one sitemap
  occurrence each, parameter noindex/follow, Googlebot and factual schema pass.
  Initial HTML equals independent current GET-only source rendering. Exact
  variants, actual offer dates, stock/freshness, known shipping, inclusive
  delivered budgets, verified powder weight costs and links pass. No snapshot
  price is forced and no unverified serving/caffeine/protein/calorie metric
  is invented. Safe partial/empty and error contracts remain tested.
- Desktop1440/mobile390, keyboard order, readable cards, overflow, runtime
  and HTTP checks pass; screenshots visually reviewed. New warm medians
  140.7ms/140.8ms; all14 existing routes pass the unchanged before*1.5+100ms guard.
  Cold DNS/connect and request TTFB are retained separately. Cache runtime
  retains verified local two-cold/zero-warm reads; production DB counts are
  not claimed. These samples do not establish field CWV improvements.
- [Existing Sprint6 production evidence](rollouts/content-growth-sprint-6-2026-11-17.md).
  SEO-26 is LIVE VERIFIED and only its two states become live_verified.
  Frozen SEO-20 and live SEO-21–25 retain source/public contract parity;
  Stage3 stays disabled. Google inclusion UNKNOWN; no GSC/Indexing API action,
  production-data write or next sprint. Final closeout main CI and public
  build/readback must pass again; exact final SHA is retained on PR #546.


### 17 November 2026 - SEO-26 Content Growth Sprint6 CODE COMPLETE

- Current origin/main971527c3 and open Draft PR532/33 have no overlapping
  guide scope. Eight live guides, frozen PER4M and SEO-25 release evidence
  were checked; no earlier sprint is reopened.
- Existing latest authenticated Growth Analytics artifacts cover28 complete
  days19Oct-15Nov (9,661 impressions/74 clicks) and9-15Nov (2,496/21).
  The16Nov final/all discrepancy remains excluded; no historical report rerun.
  Pre-workout104/1 and Mass Gainer821/0 are site page visibility, not market
  search volume. Cheap mass gainer has18/0 across all4 returned weeks;
  affordable pre workout has7 observed impressions across3 weeks. Missing
  capped query/page rows remain unknown. No new-guide growth is attributed.
- Fresh GET-only reading of11 candidate product slugs uses two existing
  catalogue/resolver batches, not a catalogue census. Six selected exact
  variants qualify: pre-workout1006/1672/4610 and gainer2009/1973/1803.
  Current examples have known delivery, stock and fresh check times. Existing
  ingredient facts are not serving-count or nutrition approval. No unverified
  serving/protein/calorie/caffeine value is published.
- Both planned guides pass166 focused tests, quick1,330/full4,054 safe tests,
  TypeScript, ESLint, Next build, actual-source initial HTML/SEO/cache and
  desktop1440/mobile390 checks. Two cold batches, zero warm DB reads;
  TTFB19.1/14.8ms warm. Empty/error and unverified serving/caffeine contracts
  fail closed. One incoming category link each; old eight guides unchanged.
- Fresh report44186080465 confirms16Nov still lacks final activity; its
  overlapping partial week is excluded, with no historical report reruns.
- [Existing Sprint6 evidence](rollouts/content-growth-sprint-6-2026-11-17.md).
  CODE COMPLETE in one Draft PR; both routes stay planned/noindex. No merge,
  production publication, database or Google write. Frozen SEO-20 and live
  SEO-21/22/23/24/25 remain intact; Stage3 off and no next sprint.

### 17 November 2026 - SEO-25 production release LIVE VERIFIED

- PR #545 release head `f6ef6f44759da7546bda22daffac2c0cc4328043`
  squash merged as `65983f24aadee1ec7e0f5f700800f6a10661ccb7` with
  exact tree parity. Required PR/main checks pass; main Quality Gate44179670602
  and Project Guardian44179670646. Local140 focused tests, quick1,315,
  full4,039 safe tests, TypeScript, ESLint and production build pass.
- Exact GitHub Production deployment7866700641 and Vercel commit status
  dpl_GG1cPhYzjAutgNVCeKrkwFtPTAjS succeed. Public build changes from
  yHBCnoya8-F4MoFfJqS3O to9_WVqN0zBGLZhUxucMStg on the custom domain
  and both new routes. This is the owner-approved public/GitHub fallback;
  private API403 and generated-URL SSO protections remain intact.
- Both public URLs200, index/follow, self-canonical and once each in sitemap;
  no duplicates. Parameters remain noindex/follow and clean canonical.
  Googlebot sees200/index. WebPage/BreadcrumbList schema is factual.
  Initial HTML equals independent current GET-only catalogue rendering.
  Six exact variants, fresh check dates, known delivery, sums, perkg arithmetic,
  unrounded pair ordering and links pass. Only1196's existing reviewed exact
  nutrition supports £0.91 per25g protein. Missing nutrition stays withheld.
- Desktop1440/mobile390, keyboard order, card layout and runtime/HTTP checks
  pass; four screenshots visually reviewed. New warm TTFB130.0/123.7ms;
  all11 existing routes pass the unchanged before*1.5+100ms guard. First
  browser DNS6.9ms, connect28.6ms and request-to-first-byte12.7ms are
  recorded separately. CLS0; these are lab samples, not field CWV claims.
- [Existing Sprint5 release evidence](rollouts/content-growth-sprint-5-2026-11-17.md).
  Only the two route states now record live_verified with unchanged public
  indexability. SEO-20 frozen/binding and SEO-21/22/23/24 live contracts remain
  intact. Stage3 stays disabled. Google inclusion UNKNOWN; no GSC/Indexing API
  action, production-data write or next sprint. Final closeout commit/deployment
  must pass the same CI and public readback gates; exact final proof stays on
  the existing PR #545.

### 17 November 2026 - SEO-25 Content Growth Sprint5 CODE COMPLETE

- Implementation and real-source local production-build QA pass.140 focused
  checks, quick1,315/full4,039, TypeScript, ESLint, baseline validation and Next
  build pass. Test inventory resealed368 (307 safe/57 integration/4 artifact/
  67 quick); no test omitted. Guardian negative cases block altered/extra routes,
  additional implementations and reopened SEO-21/22/23/24.
- Six selected variants across four products/brands have fresh known-delivery
  offers. Efectiv1196 live nutrition exactly matches its existing REVIEWED
  manifest. Manufacturer ingredient/size checks support the selected formulas;
  no nutrition is newly approved. The creatine pairs correctly produce opposite
  size winners. Missing ingredient-dose/protein metrics stay hidden.
- Initial HTTP HTML equals independent current source rendering; planned
  canonical/parameters/schema/sitemap, one incoming link from each category,
  exact product/source links and1440/390px QA pass. New local warm medians
  19.7/24.1ms; two cold batch reads, zero warm DB reads; CLS0, LCP52-124ms.
  Four existing guides remain comparable; no field CWV gain is claimed.
- All six previous guides and frozen PER4M/tracking sources retain byte parity
  with main. Creatine/Mass Gainer gain only the two approved contextual links.
  Existing public contracts pass and production remains be42854a; new URLs
  remain404 publicly and absent from sitemap. No merge/deployment occurred.

- Fresh origin/main be42854a and open Draft PR532/33 have no overlap.
  Six existing guides and latest SEO-24 production/readback were verified;
  no duplicate guide or broad competitor audit is needed.
- Existing authenticated Growth Analytics workflow was reused unchanged:
  runs44166511050/44166516255/44166520996/44166526954 provide four
  non-overlapping final seven-day reports for19Oct-15Nov. All28 dates are
  present and final/all agree. Last7days9-15Nov are complete.16Nov is excluded.
  Site totals9,661/74 and2,496/21 impressions/clicks are separate from page/
  query metrics, capped100 query/250 page-query rows per week. Missing rows
  mean unknown; these are not search-volume or growth estimates.
- Mass Gainer821/0 (position51.33) and Creatine450/3 (27.49) page signals,
  including page-query "mass gainer"114/0 (38.68) and "creatine prices"52/0
  (12.90), support the two purchase decisions. Exact new-title demand is an
  editorial inference, not a claimed observed "vs" or pack-size query volume.
- Bounded GET-only data reads evaluated all five candidates. Selected exact
  Hyper Mass Strawberry4kg and Efectiv Strawberry Milkshake2kg have current
  delivered offers and verified weights; only Efectiv1196 has its own approved
  protein record. Applied250/500g and Optimum317/634g unflavoured creatine
  pairs have current exact offers/verified weights and current manufacturer
  same-formula/size evidence. No exact creatine nutrition is borrowed.
- [Existing Sprint5 execution record](rollouts/content-growth-sprint-5-2026-11-17.md).
  Implementation/tests/local production-build QA and one Draft PR remain;
  no launch, merge, deployment, production-data or Google write.

### 17 November 2026 - SEO-24 production release LIVE VERIFIED

- PR #544 release head `b8bfcf7bc167edb7529c02bcda8fe3e61de3e275`
  squash merged as `cd9a9d312c03db71c07e99f8c2a7b1cbaf4b5636`;
  exact tree parity. Required PR/main checks pass; main Quality Gate44160283161
  and Project Guardian44160283053. Local54 focused tests, quick/full4,021,
  TypeScript, ESLint, baseline checks and production build pass.
- Automatic Vercel Production `dpl_Ch1Hdj63RwBgzVVeQ4xWHyeyjwWx` is READY;
  public alias matches the merge. Both URLs200, index/follow, self-canonical,
  exactly one sitemap URL each, no duplicates. Parameters remain noindex/follow;
  Googlebot sees200/index. WebPage/BreadcrumbList schema is factual.
- Public initial HTML equals independent current GET-only source rendering.
  Three exact variants have current known-delivery prices and correct/kg
  arithmetic. Only735 has approved nutrition; no record is copied across packs.
  Variant links and contextual incoming links pass. Desktop1440/mobile390,
  keyboard order and runtime/HTTP checks pass; screenshots visually reviewed.
- New guide warm median TTFB147.0/135.7ms; eight existing routes pass the
  unchanged before*1.5+100ms guard. Warm browser LCP196-364ms, CLS0. First
  browser DNS1.8ms and request-to-first-byte14ms are separately retained.
  These lab samples make no field CWV claim. Frozen PER4M, Creatine and all
  SEO-22/23 public contracts and protected source parity pass.
- [Existing Sprint4 release evidence](rollouts/content-growth-sprint-4-2026-11-17.md).
  Both central statuses now live_verified with unchanged public indexability.
  Google inclusion UNKNOWN; no GSC/Indexing API action, production-data write
  or next sprint. SEO-20 stays frozen/binding; SEO-21/22/23 live; Stage3 off.

### 17 November 2026 - SEO-24 Content Growth Sprint 4 CODE COMPLETE

- Fresh main5ac0e802 and open Drafts532/33 show no overlap or duplicate guide.
  Existing research/packs and Next16.2.9 guidance were reused; no broad audit.
  The owner authorizes one bundle and Draft PR, not production/indexing.
- Manufacturer Vanilla ingredient evidence establishes whey concentrate for
  7Nutrition500g/2026 and isolate for ISO-XP1.8kg/735. Both have fresh known
  delivered offers: £24.98/£85.52. Only735 has approved exact nutrition,
  matching its existing reviewed manifest byte-for-field:72×22g supports£1.35
  per25g. The concentrate's amounts/servings/protein cost remain withheld.
- Matched ISO-XP Vanilla450g/4613 versus1.8kg/735 has common current manufacturer
  formula/size evidence and verified one-pack masses. £30/£85.52 delivered
  gives£66.67/£47.51 perkg, £55.52 more upfront and£19.16 less perkg for the
  larger pack. Cents/grams determine ordering before display rounding. Missing
  small-pack nutrition withholds both protein-unit comparison figures.
- The readiness denominator is two selected reviewed variants per guide,
  two fresh known-delivery examples each and one approved nutrition each;
  discovery category counts are not comparison counts. No type is inferred
  from an arbitrary name/blend, and no catalogue/nutrition write occurred.
- 54 focused checks, verify:quick/full (4,021 safe tests), TypeScript, ESLint,
  Guardian, baseline checks and production build pass. Inventory resealed367
  (306 safe/57 integration/4 artifact/66 quick); no test omitted. One old
  sitemap substring assertion was corrected to check the exact isolate URL.
- Actual-source initial HTML, metadata/schema/parameters, planned/noindex,
  sitemap exclusion and one incoming link each pass. Local production-build
  Chrome1440/390px passes fit, clipping/card-overlap, keyboard order and zero
  runtime/HTTP errors. CLS0 and local warm LCP92-224ms are lab observations,
  not field CWV. Two cold batched reads per route; zero reads across five
  warm requests, TTFB medians36.2/26.1ms. No new dependency/client calculator.
- Frozen PER4M source/metadata, Creatine under20 and all SEO-22/23 public
  contracts remain unchanged. Stage3 off; GYM HIGH hubs deferred. No workflow,
  migration, price history, Google action, merge/release or next sprint.
- [Source qualification, actual calculations, QA and exact owner launch scope](rollouts/content-growth-sprint-4-2026-11-17.md).

### 17 November 2026 - SEO-23 production release LIVE VERIFIED

- Owner-approved PR #543 head `1fb5316ff5a6c704bc29cb24d2c78223d8e30f89`
  passed exact-head CI and changed to Ready for Review before guarded squash
  merge at17:41:03UTC: `9fe3d000ea958a938af02945023be1400c6f8bd1`. Both
  trees equal `07853631f9a819e52c99530280d7f45a8c2d94a5`. No protection or
  failed check was bypassed. Main Guardian44139679095 and Quality Gate44139679149
  pass. Vercel Production `dpl_F1KEiizYUcRaayJtWQUrVPWaTt7G` is READY and
  serves the merge on the public domain.
- Public readback at17:44:56UTC passes both HTTP200, base index/follow,
  parameter noindex/follow, clean canonicals, one sitemap URL each, factual
  WebPage/BreadcrumbList and Googlebot200. Complete visible main content equals
  an independent contemporaneous GET-only source render, including exact packs,
  delivered prices, check times, missing protein calculations and approved,
  applied confirmed-absent caffeine facts. Five product links select their
  exact variants; contextual incoming links and all public destinations pass.
- Actual delivered totals remain £19.98/£25.90/£29.98 for the three protein
  variants and £18.50/£29.95 for Nutrend/ABE Pump. The three protein unit costs
  remain withheld for missing exact-flavour nutrition. No prices were hardcoded
  and no production product/nutrition/mapping/history writes occurred.
- Public Chrome1440/390px passes card fit, no horizontal clipping/card overlap,
  keyboard order and zero runtime/HTTP errors. Warm in-session LCP256-348ms,
  CLS0. First Chrome navigations include15.23s DNS before HTTP (request-to-first-
  byte44-47ms); cold traces and subsequent existing-page warmup are retained.
  These are lab observations, not field CWV or INP claims.
- The first delivery-guide timing guard failed; closeout stopped. Repeat using
  the same threshold passes: delivery190.2→192.5ms, protein-cost206→198.5ms.
  New guide warm medians187.9/201.5ms; no persistent regression reproduced.
  Frozen PER4M metadata, Creatine under20 and SEO-22 contracts/source parity pass.
- 49 focused checks, verify:quick/full (4,004 safe tests), TypeScript, ESLint,
  baseline migrations and production build pass. The two launch-approved
  entries now record live verification with identical index/follow/sitemap
  behavior. Google inclusion is UNKNOWN; no GSC inspection/submission or
  unsupported Indexing API was used. Owner handles submission manually.
- [Production evidence, screenshots and performance follow-up](rollouts/content-growth-sprint-3-2026-11-17.md).
  SEO-20's frozen fields, clock/gates/schedule stay fixed; SEO-21/22 live,
  Stage3 off, GYM HIGH hubs deferred and no next sprint.

### 17 November 2026 - SEO-23 Content Growth Sprint 3 CODE COMPLETE

- Fresh main `73f3c473e665df5862eb0fe92a5eefa4c1658656` and open PR checks
  found no overlap. Existing Sprint 1/2 components, cache, pricing, variant and
  applied-fact readers were reused; no broad research or alternative is needed.
- Actual GET/HEAD-only reads qualify BioTech Hazelnut454g/949 at £19.98,
  Optimum Nutrition Vanilla684g/1623 at £25.90 and CNP Chocolate Peanut
  Butter900g/1318 at £29.98 delivered. Their exact-flavour protein nutrition is
  not approved, so cost per25g stays blank. Nutrend Bubble Gum225g/1848 at
  £18.50 and ABE Pump Tigers Blood500g/763 at £29.95 each retain their own
  approved and applied confirmed-absent caffeine fact. Prices are dynamic;
  these are dated observations, not hardcoded values or nutrition approvals.
- Both guides pass real-source initial-HTML, HTTP, self-canonical, parameters,
  schema and link checks. One contextual incoming link each; planned/noindex
  and absent from sitemap until separate owner approval. Missing, expired,
  OOS, unknown-shipping or unproved exact-variant data cannot qualify.
- 49 focused checks, verify:quick/full (4,004 safe tests), TypeScript, ESLint,
  baseline migrations and production build pass. Inventory resealed at366.
  Actual Next production-build Chrome1440/390px QA passes clipping, card fit,
  focus order, runtime and HTTP checks; CLS0, warm lab LCP148-452ms. This is
  local actual-source evidence, not a new public deployment or field CWV.
- Cold guide reads are two catalogue batches for protein and those two plus
  one existing fact batch for caffeine. Five warm requests cause zero DB
  reads, with median TTFB57.7/31.8ms. Existing-guide medians remain35.0/31.4ms.
  No N+1, new dependency, client calculator or architecture change.
- PER4M, Creatine and existing guide sources retain byte parity with main;
  public frozen metadata, under-20 section and SEO-22 contracts pass. SEO-20
  remains frozen/binding, SEO-21/22 live, Stage3 off and GYM HIGH hubs deferred.
  No production write, merge, release, Google submission or next sprint.
- Evidence and the exact two-entry future launch scope are in the
  [Sprint 3 record](rollouts/content-growth-sprint-3-2026-11-17.md).

### 17 November 2026 - SEO-22 production release LIVE VERIFIED

- Owner-authorized PR #542 released approved head
  `504d854c42d23aeb3750f404944c864353d6679d` by guarded squash merge at
  `2026-11-17T15:41:49Z`: `53d933f1bb0d263ad27b0ea4f92edaa639adf8b6`.
  Both trees equal `cb023f097d158e51d9c9f9eb94b88baa7aa12eb8`. Required PR
  checks and main Guardian/Quality Gate pass. Vercel production
  `dpl_9ebt6YoHyPz8Arhi1tzkqeMZbgpA` is READY for this exact merge.
- Public readback at15:45:08UTC passes both200, base index/follow, self-canonical,
  parameter noindex/follow, one clean sitemap entry each, factual WebPage and
  BreadcrumbList, Googlebot200, working variant/source/internal links and no
  server error. Entire visible guide content matches a contemporaneous
  authorized GET-only catalogue render after removing React comments.
- Actual CNP250g/2015 totals are £16.98/£19.99; ISO-XP Banana732/Vanilla735 each
  uses its own approved72×22g record and £85.52 delivered offer for £1.35 per25g.
  No prices were hardcoded, facts borrowed or production data written.
- Public1440/390px browser checks pass two-card fit, no horizontal clipping or
  card overlap, keyboard order and runtime/HTTP checks. Repeated CLS0; existing
  consent UI is unchanged. Initial Chrome DNS took15.25s; subsequent browser
  LCP236-620ms confirms no persistent application delay. Existing-page warm
  TTFB changes are small local-network samples, not field CWV.
- Read-only GSC run44117994242 inspected both canonical URLs with2 successes,
  zero errors. Both say "URL is unknown to Google", without a last crawl or
  Google canonical: `GOOGLE INDEXED = PENDING`. Existing sitemap registration
  has zero errors/warnings. No indexing/sitemap write or unsupported Indexing
  API was used; normal Google discovery and crawling are still pending.
- 62 focused tests, quick/full (3,987 tests), TypeScript, ESLint and production
  build pass. Local and public evidence plus GSC results are in the
  [existing Sprint 2 record](rollouts/content-growth-sprint-2-2026-11-17.md).
  Only the two released routes move from launch-approved to live-verified for
  closeout, retaining identical index/follow/sitemap behavior. SEO-20's frozen
  fields, clock, thresholds and schedule are untouched; SEO-21 remains live,
  Stage3 remains disabled and no next sprint is authorized.

### 17 November 2026 - SEO-22 final content-quality revision CODE COMPLETE

- The owner authorized bounded improvements in existing Draft PR #542, starting
  at `07e20cfd474687be5721026e818c1c95f99304c1`. No new PR, nutrition
  approval/write, production deployment or lifecycle transition is authorized.
- Actual GET/HEAD-only reads show CNP Creatine Unflavoured250g, variant2015,
  at Jon's £12.99 +£3.99 =£16.98 and6 Pack £15.00 +£4.99 =£19.99, both fresh.
  This valid current pair does not reverse price order and is labelled neutrally.
- ISO-XP1.8kg Banana732 andVanilla735 each have their own existing approved
  manifest record, matching source override and fresh Whey Okay offer:
  £81.53 +£3.99 =£85.52;72 ×22g =1,584g protein; cost per25g =£1.35 rounded.
  The page identifies them as two flavours of the same product. A scoped
  validation fix handles an unrelated null creatine field without changing
  shared nutrition policy or any stored facts.
- One contextual initial-HTML link each from Whey Protein and Creatine passes
  actual local production-build readback. Their title/H1/canonical/robots match
  public baselines; SEO-21's budget implementation and SEO-20 remain unchanged.
- 51 focused checks, Guardian, quick/full (304 safe files /3,986 tests), TypeScript,
  ESLint and production build pass. Actual1440/390px browser QA has no clipping,
  overlap or runtime/HTTP errors; CLS0. Two cold batches, no warm database reads;
  warm medians23.0/16.9ms in the local sample. All16 existing public links and
  exact selected variants pass, including the approved manufacturer source.
- Both routes remain `planned`, noindex/follow, excluded from effective sitemap.
  The exact two-entry launch delta and state-test changes are prepared but
  unapplied in the [existing Sprint 2 record](rollouts/content-growth-sprint-2-2026-11-17.md).
  Merge, indexing and production publication still await separate owner approval.

### 17 November 2026 - SEO-22 two buying guides CODE COMPLETE

- One owner-authorized Sprint 2 bundle implements the delivery-inclusive and
  cost-per25g-protein guides in an isolated branch based on fresh main
  `6eb2944e3ad5b4432f2a423e5c9f4bc45946b269`. No merge or production
  publication is authorized. Both route lifecycle entries remain `planned`,
  with noindex/follow and no effective sitemap entry.
- Local verification: 49 focused tests, Project Guardian, `verify:quick`,
  `verify:full` (304 safe files / 3,984 tests), TypeScript, ESLint and production
  build pass. The reviewed manifest contains 365 test files.
- Actual GET/HEAD-only production-source reads confirm the three pinned
  products/variants. The delivery pair is currently incomplete because eBay
  is stale; fresh Jon's protein totals are £50.98/£69.98. Exact-flavour nutrition
  overrides are empty, so no cost-per25g or borrowed protein amount is shown.
  Fixtures are confined to tests and are not production evidence.
- Actual local Next production-build HTTP and Chrome checks pass 1440px and
  touch-emulated 390px: no overflow, clipping, overlap or runtime/HTTP errors;
  correct keyboard order. Warm medians 33.0/32.6ms, two cold batch reads and zero
  reads on five warm requests each; local CLS 0. Field CWV remains a later
  production measurement, not claimed from these lab samples.
- All 16 existing public link targets return 200 and product HTML confirms
  exact selected variants. Production PER4M title/H1/canonical/robots and the
  existing creatine section pass unchanged. SEO-20's source, clock, schedule
  and 28/500/300 gates remain frozen; SEO-21 stays `LIVE VERIFIED`.
- Full scope, overlap boundaries, screenshots, source evidence and the
  owner-gated production readback/rollback are in the
  [Sprint 2 record](rollouts/content-growth-sprint-2-2026-11-17.md).
  SEO-22 is not `LIVE VERIFIED`; merge, indexing launch and publication await
  separate owner approval. No next implementation or production data write.

### 17 November 2026 - SEO-21 production release LIVE VERIFIED

- The owner approved exact PR #541 head
  `d8bb5e3c7cad547353de445740b74fe1374f0376`, squash merge and automatic
  Vercel production deployment, then completion evidence. The PR was made
  ready and merged without admin bypass or changed GitHub safeguards at
  `2026-11-17T13:06:59Z`.
- Squash/main `e1d9a6d34ad41351822b8907cac045bac7f3cb52` and the approved
  head both have tree `a1b1c3c595da3017548ce547791c9f9cd68e8fe2`.
  Main Guardian `44089525823` and full Quality Gate `44089525913` pass.
  Vercel production `dpl_2ZHgzALoSDsz9Yu1YfMQeVSEuriB` is READY and
  the public alias resolves to the expected merge SHA.
- Public readback at `2026-11-17T13:09:22Z` passed HTTP200, the visible budget
  section, exact variants931/2881/4299, totals£13.98/£13.99/£16.98 including
  known shipping, checked times under24 hours and source availability.
  Product links return200 for the selected variants. Only the verified
  OstroVit example shows a cost per5g (£0.26); unsupported costs remain blank.
- Actual-source read-only server assertions and 86 focused pricing,
  creatine and lifecycle tests pass. Negative empty/stale/unresolved controls
  contain no price cards; they are tests, not a claim that production has no
  qualifying offers. No catalogue, nutrition or history write occurred.
- Production Chrome1440px and responsive390px checks pass for the new section:
  readable cards, no overlap/clipping, four keyboard-accessible links, zero
  runtime exceptions and zero same-origin HTTP5xx. Existing whole-page table
  overflow remains unchanged; the touch-emulation diagnostic is retained in
  the evidence rather than represented as a whole-page mobile improvement.
- Warm HTTP median TTFB257.4ms before versus272.3ms after (+14.9ms, about5.8%);
  the small network sample shows no material warm-response regression.
  The first cold post-deployment request was1765.3ms. The unchanged hourly
  cache bounds the additional single batched variant read; no client script,
  second price engine or architecture change was introduced.
- Creatine title/H1, canonical, base/parameter robots, one sitemap entry and
  CollectionPage/ItemList/BreadcrumbList schema pass. PER4M public metadata and
  protected source/experiment files match baseline; SEO-20's clock and gates
  are unchanged. Supporting public/live evidence and actual screenshots are
  recorded in the [existing sprint record](rollouts/content-growth-sprint-1-2026-11-17.md).
  No next sprint or guide publication was started.

### 17 November 2026 - SEO-21 Content Growth CODE COMPLETE

- Based on clean remote main `b9c44b3959fe857e49b8bb03a109a3d88e16f2b5`.
  The owner approved one existing-route expansion, tests, minimal governance
  and a Draft PR beside frozen SEO-20; no merge, deployment or publication.
- Existing creatine loader, batched exact-variant resolver and shared pricing,
  nutrition, freshness and lifecycle contracts are reused. Public identity,
  metadata, robots, sitemap, schema and existing comparison functions remain.
- 45 focused creatine/Guardian regressions pass. `verify:quick`,
  `verify:full`, TypeScript, ESLint, migration validation and the Next.js
  production build pass. Chrome desktop 1440px/mobile 390px fixture review covers
  cards, long names, missing unit costs, checked times, keyboard links and
  zero state; no clipping or layout shift is introduced in the section.
- The new section is not deployed. A public-anon SELECT returned 86 category
  products but no readable exact variant bindings; it cannot establish zero
  qualifying offers or production readiness. Actual server-binding and public
  new-section readback remain release checks after separate authorization.
- Full scope, limitations, two English guide drafts, seven ordered briefs and
  release decisions: [sprint review pack](rollouts/content-growth-sprint-1-2026-11-17.md).
  SEO-20 remains `IN PROGRESS` with unchanged freeze and measurement gates.

### 17 November 2026 - weekly measurement readback

- Ordinary scheduled Growth Analytics run `43933467205` (16 November),
  artifact `14259172592`, report `weekly-2026-11-15.json`, SHA-256
  `9f1728703f0c9fc3d135c917ba8f68c6f8556f8abc5176d41014e4b17ae6a47c`.
- GSC settled 9-14 November: 2,205 impressions / 21 clicks / CTR 0.95% /
  average position 32.77. Non-final 15 November is excluded. The prior week's
  settled rows had 2,205 impressions / 20 clicks. GA4 Organic Search:
  79 sessions / 13 users / 3 retailer clicks. Raw private report stays outside
  the repository; no conversion, revenue or AI-channel uplift is established.
- The nominal 28-day comparison contains only 20 paired settled dates and is
  not treated as a complete 28-day window or an SEO-20 result.

### 3 November 2026 - SEO-20 PER4M title experiment IN PROGRESS

- PR `#441` preserved approved head
  `0204a9c04a1f927bf359d5b0e63f743128a4fc0a` and squash-merged as production
  `main` `4930dd541629ef06a919abe78992e52db5c8e97e`; both trees equal
  `9243c44cbbfcd30f8e58803c09d620f11f768734`.
- PR Project Guardian, Quality Gate, GitGuardian and Vercel Preview passed.
  Main Project Guardian `41630798548`, Quality Gate `41630798504` and Vercel
  production deployment `83TXgMLWzzDnmCayrH6edVY1UUYs` passed.
- Public smoke at `2026-11-03T11:54:34Z` returned HTTP `200` and exact browser
  title `Compare PER4M Prices Across UK Retailers | SupplementScout`. Canonical,
  robots, description, H1, body, Open Graph/Twitter, structured data, links,
  analytics and data presentation matched baseline; the whole `<main>` SHA-256
  remained `fbab4e8f93a478bb22d6af532609d5862818c2de165fce10b8839a437da610b5`.
  Headless Chrome rendered the exact title and unchanged H1 with no runtime or
  visible regression.
- SEO-20 is `IN PROGRESS`, not `LIVE VERIFIED`. Measurement requires at least
  28 settled post-deployment days, 500 page impressions and 300
  brand-navigational query impressions. The primary question remains CTR
  improvement without material ranking deterioration.
- The title and all declared frozen fields stay unchanged except to repair a
  genuine production regression. No parallel PER4M or Magnesium title
  experiment may start. No migration, database write, manual workflow,
  production configuration, threshold, producer, Stage 3 or external-service
  change occurred.

### 3 November 2026 - SEO-19 Vitamins and Multivitamins links LIVE VERIFIED

- PR `#439` preserved exact approved head
  `50ffa635a7989ee7707205792b9befad1c9429f7` and squash-merged to final
  production `main` `4bb719091cc762e806e96c097a49251ff756212d`.
  The approved-head and squash-main tree hashes were identical at
  `26cfabce0b5fbe152eca9a5cfeed9e82c280a843`.
- Project Guardian and Quality Gate passed on the PR. Main Project Guardian run
  `41623541134`, Quality Gate run `41623540890` and Vercel production deployment
  `6v5wDi3aQ8fYQeLgz1QRz72Hx6PD` passed for the final SHA.
- Public `/vitamins` returned HTTP `200` and exactly one `/multivitamins` link
  with anchor `Multivitamins` in the existing `Popular vitamin searches`
  section. Canonical, absent robots meta, title, description and zero schema
  blocks matched the pre-change baseline.
- Public `/multivitamins` returned HTTP `200` and exactly one `/vitamins` link
  with anchor `Vitamins and minerals` in the existing `Related comparisons and
  information` section. Canonical, `index, follow`, title, description and one
  schema block matched the pre-change baseline. No visible/runtime error was
  observed on either route.
- No migration, database write, manual workflow, production configuration,
  GitHub variable, threshold, producer approval, Stage 3 change or new external
  service occurred. SEO-19 is `LIVE VERIFIED`; SEO-20 is the next executable
  `PLANNED` task and zero SEO tasks are `IN PROGRESS`.

### 3 November 2026 - SEO-19 Vitamins and Multivitamins links CODE COMPLETE

- Starting `main` and `origin/main` were exact production SHA
  `c175ad9dde03f83221819102eaff9e10f20108a8`; Project Guardian passed with
  SEO-19 next, SEO-18 live verified and no SEO task in progress.
- The pre-implementation audit confirmed that the reciprocal links were absent
  and identified the existing Vitamins popular-searches and Multivitamins
  related-comparisons sections as the bounded contextual placements.
- `app/vitamins/page.tsx` adds exactly one `/multivitamins` link with anchor
  `Multivitamins`. `app/multivitamins/page.tsx` adds exactly one `/vitamins`
  link with anchor `Vitamins and minerals`.
- Focused tests pass `23/23`; `npm run typecheck`, `npm run verify:quick`,
  `npm run verify:full`, `npm run lint` and `npm run build` pass.
- Metadata, canonical, robots, schema, loaders, pagination, data retrieval,
  indexability lifecycle and generic link mechanisms are unchanged. No
  migration, database write, manual workflow, production configuration,
  threshold, producer approval, Stage 3 change or external service occurred.
- SEO-19 is `CODE COMPLETE`, not live verified. It remains the next executable
  task pending guarded merge and public readback; SEO-20 remains `PLANNED` and
  zero SEO tasks are `IN PROGRESS`.

### 3 November 2026 - SEO-18 homepage canonical and Help Me Choose sitemap LIVE VERIFIED

- PR `#437` preserved exact approved head
  `3e5bdac1bcbedc14cf37c8831c93604d63804f5b` and squash-merged to final
  production `main` `75097fc49deeb1e9dfce582d7602c6b6c5b107c3`.
  The approved-head and squash-main tree hashes were identical.
- Project Guardian passed before and after merge; main Quality Gate run
  `41614046140` passed and Vercel reported the final SHA deployed successfully.
- Public homepage readback returned HTTP `200`, one canonical normalizing to
  `https://www.supplementscout.co.uk/`, and the unchanged title and description.
- Public `/help-me-choose` returned HTTP `200`, its base canonical and `index,
  follow`; `?q=creatine` retained the base canonical and `noindex, follow`.
- Public sitemap returned HTTP `200` with exactly one clean Help Me Choose URL,
  `weekly`, priority `0.8`, no `lastmod`, no parameter state and no `/search`
  entry. No visual/runtime regression was observed.
- No migration, database write, manual workflow, production configuration,
  GitHub variable, threshold, producer approval, Stage 3 change or new external
  service occurred. SEO-18 is `LIVE VERIFIED`; SEO-19 is the next executable
  `PLANNED` task and zero SEO tasks are `IN PROGRESS`.

### 3 November 2026 - SEO-18 homepage canonical and Help Me Choose sitemap CODE COMPLETE

- Starting `main` and `origin/main` were both exact SHA
  `b806a4ea53fd1a151a930eb938949ea87b2bbdfa`; the starting worktree was clean
  and Project Guardian passed with SEO-18 next and no task in progress.
- The pre-implementation audit confirmed no homepage canonical, a production
  `metadataBase`, unchanged inherited title/description, the existing Help Me
  Choose base canonical and robots split, no sitemap entry, no duplicate
  implementation and no lifecycle-registry requirement for this static route.
- `app/page.tsx` adds only the typed metadata export with
  `alternates: { canonical: "/" }`. `app/sitemap.ts` adds exactly one clean
  `${siteUrl}/help-me-choose` entry with `changeFrequency: "weekly"` and
  `priority: 0.8`; it has no `lastModified`, query parameter or search URL.
- Help Me Choose runtime/page code, behavior, copy, schema, robots, canonical
  generation and lifecycle registries are unchanged. No migration, database
  write, workflow, production configuration, GitHub variable or external
  service was added or changed.
- Focused tests pass `18/18`; `npm run typecheck`, `npm run verify:quick` and
  `npm run verify:full` pass, including lint, all safe tests, baseline migration
  validation and the Next.js production build. The dedicated post-documentation
  Guardian, lint and build checks also pass.
- SEO-18 is `CODE COMPLETE`, not live verified. Production merge and public
  readback remain blocked on a fresh explicit owner merge authorization. SEO-19
  remains `PLANNED` until SEO-18 is `LIVE VERIFIED`; there are zero SEO tasks
  `IN PROGRESS`.

### 3 November 2026 - SEO-15 deals and price intelligence LIVE VERIFIED

- The owner authorized documentation-only closeout from ordinary scheduled run
  `41488694982` on exact `main` SHA
  `bf6399a1eb1edd0c6a37147f277b4830638f8cb4`. The run completed successfully;
  artifact `13162932296`, `seo15-accrual-audit-41488694982-1`, has digest
  `sha256:6000829a0d2ddb6b48fd3b234aab6bfdb1df134e73663ea5a269ec94e89c33fb`.
- The repeatable-read production evidence captured at
  `2026-11-02T17:11:40.345677Z` made zero database writes and reports `813`
  identity series, `813/813` 60-day maturity, `41,675` proven observations,
  `312` quarantined observations, `461` current eligible offers and five
  threshold-qualified drops. The fail-closed inventory has one released
  candidate, one candidate product, one represented candidate retailer and two
  released retailers.
- GYM HIGH passes its 60-day evidence gate with `50/50` mature series, `2,848`
  proven observations, zero quarantined observations, `25` current eligible
  offers, zero qualifying drops and zero candidates. Jon's offer `1339` remains
  the sole current candidate; identity, freshness, stock, delivered-price,
  continuity, latest-state, source-release and conflict gates pass.
- Stage 1 and the bounded canary retain their existing public/production live
  verification and focused test evidence. The closeout decision is
  `COMPLETE_WITH_STAGE3_DEFERRED`; official SEO-15 status is `LIVE VERIFIED`.
  Public Stage 3 remains disabled and not ready at `1 / 1 / 1` against the
  unchanged `12 / 30 / 4` breadth gate.
- The scheduled read-only monitor continues operationally. No feature, workflow,
  configuration, threshold, producer, database or public behavior changed in
  this documentation closeout. SEO-18 is next executable but remains `PLANNED`
  pending separate owner implementation authorization.

### 26 August 2026 - SEO-15 Fit House Stage 2A producer PRODUCTION VERIFIED

- Owner-approved commit `6e5a3a214b9064050d20f6d54e9ed51c292c20ab`
  reused the existing Fit House guarded refresh and central recorder. Four
  historical missing-source manifest rows accept only their already approved
  exact canonical successors; the recorder contract and runtime policy
  fingerprint were not changed.
- Production migration `20260826190000_enable_fit_house_price_observation_producer`
  applied at ledger `151`, fingerprint
  `12ece4c71ab77f1488afaeac6dc94049ff65b07c30309fd01bf7e8b0f30db28a`.
  It enabled only retailer `9`; products `1,112`, variants `2,821`, mappings
  `2,761`, offers `2,761` and price history `4,001` were unchanged.
- Controlled workflow run `32986975109`, artifact `9613320669`, passed tests,
  preflight, apply, fresh-source idempotency and artifact upload. Its exact
  scope was `286/286`, classification `VERIFY_NO_CHANGE: 286`, with six
  validator batches and zero catalogue creates.
- Independent read-only production postflight at `2026-08-26T16:15:08.165Z`
  confirmed `260` Fit House identity series and `260` daily confirmations.
  Exactly `26` consumed plans were skipped with
  `MISSING_OR_CONFLICTING_EXACT_IDENTITY`; anomalies, duplicate series,
  duplicate daily confirmations and other-retailer series changes were all
  zero. Enabled producers are exactly GYM HIGH, Fit House and Jon's.
- Fit House coverage is `260/286`; the 26 incomplete source-absent identities
  remain fail-closed. Stage 3 and public price-drop claims remain disabled.
  GYM HIGH public publication remains owner-deferred. Sealed evidence is in
  `docs/rollouts/fit-house-price-observation-producer-preflight-2026-08-26.json`.

### 26 August 2026 - SEO-16 guarded two-product comparison LIVE VERIFIED

- Owner-approved launch commit `7eec604` changed only `/compare` from
  `planned` to `launch_approved` and was pushed to `main` for the connected
  production deployment. The formal closeout records the route as
  `live_verified`; parameter states remain `noindex, follow` with the base
  `/compare` canonical.
- Post-deployment public evidence passed: the base returned HTTP `200`,
  `index, follow`, the correct canonical and `301` currently eligible exact-pack
  products. Pair `?left=756&right=757` returned HTTP `200`, `noindex`, the base
  canonical, exact variant/pack content and a known delivered total. The Vercel
  response trace was `lhr1::iad1::s9bc7-1787719525430-eb1430eecfc9`.
- Homepage discovery passed and the public sitemap returned HTTP `200` with
  exactly one `/compare` entry. No pair URL entered the sitemap. No workflow,
  backfill, migration or production-data write ran; GYM HIGH remains
  owner-deferred and SEO-15 Stage 3/public price-drop claims remain disabled.
- Focused lifecycle/comparison tests and the required project, quick and full
  quality gates passed for the release. SEO-16 is complete; the binding roadmap
  now returns to blocked SEO-15 for its due accrual audits before SEO-17.

### 26 August 2026 - SEO-16 guarded two-product comparison CODE COMPLETE; launch approval pending

- Added one canonical `/compare` Server Component. Users choose two products
  with bounded `left` and `right` IDs; parameter states canonicalize to
  `/compare` and never create indexable pair-page inventory.
- The selector reuses `categoryComparison`, the canonical retailer-product to
  product-variant resolver, shared nutrition metrics, delivered-price logic,
  24-hour freshness and lifecycle cache/error contracts. It accepts only
  active unmerged products with a fresh in-stock offer, known delivery and an
  active resolved canonical variant containing explicit positive `pack_count`,
  `size_value` and `size_unit`. It never assumes one pack, copies base-product
  identity or fabricates missing nutrition.
- Side-by-side SSR shows exact pack, lowest known delivered total, retailer and
  offer coverage, check time and only available verified metrics. It declares
  no winner, effectiveness, quality or suitability claim. Structured data is
  limited to `WebPage` and `BreadcrumbList`.
- `/compare` is registered centrally as lifecycle `planned`, has the shared
  route error boundary and cache, occurs exactly once in sitemap source but is
  filtered from the served sitemap, and is linked from the homepage. Base and
  parameter states remain `noindex, follow` with one `/compare` canonical.
- Read-only local SSR against current production data returned HTTP `200` and
  found `304` eligible products. A real pair (`756` and `757`) returned HTTP
  `200` with exact-pack and known-delivered-total evidence, the same canonical
  and `noindex`; the scoped error screen was absent. The first attempt without
  the Windows system CA failed closed with HTTP `500`, and the verified retry
  changed only local TLS handling.
- Focused tests passed `22/22`; `verify:quick`, `verify:full`, Project Guardian,
  TypeScript, ESLint with zero errors, `git diff --check`, all `236` safe tests,
  baseline migration validation and the Next.js 16.2.9 production build passed.
  The seven pre-existing GYM HIGH/Six Pack lint warnings are unchanged.
- Implementation commit `5d9f48525e2a947fee067a2cf473063eb9bd227e` was
  pushed to `main` and reached the connected production site. Public smoke
  evidence returned HTTP `200` for the base and pair `756/757`, `301` currently
  eligible products, exact variant/pack and known delivered total, the homepage
  link, canonical/noindex on both states and zero `/compare` sitemap entries.
  The change from the local `304` count reflects the moving 24-hour freshness
  window and does not affect lifecycle state. No workflow, backfill, migration
  or production-data write ran. SEO-16 stays `IN PROGRESS`; explicit lifecycle
  launch approval and launch-approved public verification remain required.
- The owner explicitly approved launch on 26 August 2026. The next bounded
  change is solely `/compare: planned -> launch_approved`; query-parameter
  states remain `noindex, follow` with base canonical. This decision does not
  authorize workflow, catalogue, retailer, offer or price writes.

### 24 August 2026 — SEO Indexability Lifecycle P0 LIVE VERIFIED

- The corrective lifecycle implementation shipped in commit
  `1f7bfc08075899849f22f5bf80b978fe7cb60de3`, `Stabilize and document SEO
  indexability lifecycle`, across `58` files. Vercel production deployment
  `2bmj7eiPXnL3pNmCcy8av3TyCg6f` succeeded and the public live verification
  passed.
- All 15 approved routes returned HTTP `200`, emitted `index, follow`, used the
  correct self-canonical and occurred exactly once in the sitemap:
  `/deals`, `/whey-protein`, `/vegan-protein`, `/protein-bars`,
  `/whey-isolate`, `/mass-gainer`, `/pre-workout`, `/amino-acids`,
  `/multivitamins`, `/creatine`, `/hydration`,
  `/brands/applied-nutrition`, `/brands/per4m`, `/brands/biotech-usa` and
  `/retailers/ebay-uk`.
- Parameter URLs remained `noindex, follow` with the base-route canonical.
  SEO-04 remained unchanged. The sitemap contained `1,096` unique URLs,
  including `1,070` product URLs, with `0` duplicates and no GYM HIGH URL.
- Normal reads produced no false empty lists and no HTTP 5xx responses. The
  shared cache shortened subsequent reads. Homepage, a representative product,
  About, How we compare, empty search and `robots.txt` had no regression.
- The deterministic Guardian fixture correction shipped in commit
  `c8a48c484a7fe6c1b32b91e77535ec6a13b916d7`, `Fix Project Guardian negative
  evidence fixture`. Project Guardian run `32737495813` and Quality Gate run
  `32737495783` succeeded; Full job `97463732331` succeeded and Integration job
  `97463733544` was correctly skipped. Vercel deployment
  `ZVxadQiAwXhgL4xfC36cw7JKcrF4` succeeded.
- The release and verification ran zero refresh workflows and performed zero
  production-data writes. GYM HIGH remains `owner_deferred`. SEO-15 remains
  `IN PROGRESS`: Stage 1 and this corrective P0 are live verified, while Stage
  2 and Stage 3 are not started. The binding sequence remains SEO-15, SEO-16,
  SEO-17.

### 24 August 2026 — corrective SEO Indexability Lifecycle P0; CODE COMPLETE, live evidence pending

- A sitewide read-only audit found that launch approval and hourly live
  coverage were coupled. `/protein-bars` and `/vegan-protein` had already been
  live verified but later changed to `noindex` and disappeared from the sitemap
  when fresh coverage fell. The other live dynamic comparison, brand and
  retailer hubs using the same gate could flap for the same reason.
- The owner approved one central lifecycle map for 15 public
  `live_verified` routes. GYM HIGH remains a separate `owner_deferred`
  non-public decision. Robots and sitemap eligibility now use that lifecycle;
  existing readiness thresholds remain launch evidence and monitoring only.
- `live_verified` base URLs remain indexable and in the sitemap at 12, 5 or 0
  valid rows. Freshness, stock, exact variant, exact pack, known delivery and
  all existing selectors still control visible data. Parameters remain
  `noindex, follow` with the clean base canonical; SEO-04 pagination and
  `/search` retain their separate contracts.
- Successful hub data uses the shared Next.js `unstable_cache` loader with a
  maximum 3,600-second lifetime, route plus unique query-version keys and an
  hour-bucket hard boundary. Valid empty results may be cached; loader errors
  and proven partial results throw and cannot become false empty pages.
- Fifteen thin route-level boundaries reuse one scoped safe error component.
  Its retry invokes Next.js 16 `unstable_retry()`; no global application error
  behavior was added.
- The sitemap no longer runs hourly coverage queries for lifecycle hubs and
  throws on query failure, missing exact count, count drift or incomplete
  pagination instead of returning a successful truncated product sitemap.
- The durable contract is documented in
  `docs/SEO-Indexability-Lifecycle.md` and enforced by the public registry,
  fail-closed unknown-route behavior and focused contract tests. The repository
  does not use a brittle scan that guesses which arbitrary page files are hubs;
  registration is mandatory in `AGENTS.md`.
- Local focused lifecycle/cache/error/hub/sitemap/robots/canonical tests passed
  `166/166`. TypeScript, Project Guardian, `git diff --check`, quick/full
  quality gates, ESLint with zero errors and the production build also passed;
  the seven pre-existing GYM HIGH/Six Pack lint warnings are unchanged. This P0
  is `CODE COMPLETE`, not `LIVE VERIFIED`: no commit, push, deployment, refresh
  workflow or production-data write has occurred in this checkpoint.
- SEO-15 Stage 1 current deals was already deployed and live verified before
  this corrective P0. SEO-15 Stage 2 and Stage 3 have not started, and the
  binding sequence remains SEO-15, SEO-16, SEO-17.

### 23 August 2026 — SEO-13 Protein Bars LIVE VERIFIED

- The owner accepted the preceding Protein P0 as completed and production
  verified. No further P0 implementation, refresh workflow or production-data
  write was performed while resuming `SEO-13`.
- A production read-only audit at `2026-08-23T13:28:18.905Z` found `52`
  active, unmerged canonical products in exact category `Protein Bars`, `183`
  active variants and `187` embedded offers. The reviewed bar/wafer/flapjack
  boundary, active concrete-variant binding and consistent known-pack rule
  reduce that source set to `10` eligible products.
- Inside the unchanged 24-hour boundary, `4` products expose `27` fresh
  exact-pack offers from `3` retailers. `3` products have at least two current
  retailers, and the two comparison retailers are Whey Okay and eBay UK. The
  gate therefore passes at `3 / 2 / 27` against the required `3 / 2 / 20`.
  All `27` included offers have a known delivered price.
- The four visible exact packs are Grenade Carb Killa Protein Bar `1 x 60g`,
  Optimum Nutrition Protein Crisp Bar `10 x 65g`, Clif Bar Energy Bar
  `12 x 68g` and PER4M Protein Bars Box `12 x 62g`. Mixed or unresolved pack
  families remain excluded rather than inferred.
- None of the four visible products has an approved product-level verified
  unit count. The page therefore shows exact pack identity and delivered price
  but deliberately hides price per bar and nutrition-dependent value metrics.
- `/protein-bars` reuses the central comparison normalizer, exact variant
  bindings, delivered-price treatment, freshness presentation, consent-aware
  outbound analytics, dynamic readiness sitemap gate and existing metadata and
  structured-data patterns. It adds one bounded URL, not a generator or new
  catalogue variant.
- Focused Protein Bars and shared regression tests, TypeScript,
  `npm run verify:project`, `npm run verify:quick`, `npm run verify:full` and a
  production-backed build passed locally. Commit
  `c1f97bc7cb783bca9d0edf28a7aeed6eb2bdfc2f` was pushed to `main`; Vercel
  production deployment `6048852742` completed successfully and the post-push
  Quality Gate passed.
- Public `/protein-bars` returned HTTP `200`, `index, follow`, the exact
  canonical, CollectionPage/ItemList/BreadcrumbList JSON-LD and exactly one
  sitemap entry. It rendered only the four approved exact-pack products, four
  known delivered prices and the current retailer-check date. Mixed and
  unresolved packs remained excluded; price per bar, cost per serving and
  nutrition-dependent value metrics remained hidden. Homepage,
  `/whey-protein` and `/vegan-protein` discovery links passed, no checked URL
  returned `5xx`, and existing readiness behavior was unchanged.
- GYM HIGH remains owner-deferred. Separately record, but do not repair inside
  SEO-13, that the homepage lacks an explicit self-canonical and emits no
  JSON-LD; that requires its own owner-approved follow-up.

### 23 August 2026 — owner-approved P0 before SEO-13 Protein Bars; CODE COMPLETE

- The owner explicitly inserted this smallest safe P0 before the Protein Bars
  classification while keeping `SEO-13` as the single active implementation.
- The existing central nutrition resolver now fails closed when the selected
  offer's gram pack differs from the base product and the exact variant lacks a
  complete manufacturer-evidenced, approved override. Exact weight can still
  support price per kg; cost per serving, cost per 25g protein and other
  serving/nutrition-dependent metrics remain hidden.
- The four protein comparison loaders reuse that resolver and read existing
  retailer-product variant bindings. No price, offer, mapping, canonical
  identity, retailer or nutrition data was changed.
- Five mismatches remain `AWAITING_MANUFACTURER_EVIDENCE` in
  `docs/Protein-Exact-Variant-Nutrition-Review-2026-08-23.md`. No values were
  guessed or applied. The named nutrition-approved pathway is currently
  product-level only, so exact-variant writes remain blocked pending a separate
  approved extension of that guarded path.
- Sitemap output now reuses the current page readiness gates and fails closed.
  The pre-change production sitemap contained seven, not eight, gated noindex
  URLs: `/hydration`, `/whey-isolate`, `/mass-gainer`, `/multivitamins`,
  `/brands/applied-nutrition`, `/brands/per4m` and `/brands/biotech-usa`.
- Product comparison breadcrumbs now prefer reviewed subtype identity:
  isolate to `/whey-isolate`, vegan protein to `/vegan-protein`, and broad whey
  only when neither reviewed subtype applies.
- Focused tests passed `55/55`; TypeScript, `npm run verify:quick` and
  `npm run verify:full` passed, including all sealed safe tests and the Next.js
  production build. The P0 is `CODE COMPLETE`, not `LIVE VERIFIED`: no push,
  deployment, refresh workflow or production data write occurred.
- GYM HIGH remains owner-deferred. No GYM HIGH page, new URL, Finder, brand
  generator, head-to-head comparison or programmatic content was authorised.

### 20 August 2026 — SEO-14 eBay UK retailer page LIVE VERIFIED

- Owner-approved PR #27 passed Project Guardian, GitGuardian and the full CI
  gate, then squash-merged as production commit
  `05a76c87157e2cfe98d70ae58e2cafabd6e8903b`. Vercel deployment
  `6008020815` completed successfully, and the post-merge Project Guardian and
  full jobs also passed; the isolated integration job was intentionally
  skipped by its normal credential-free policy.
- The public route returned HTTP `200` with title `Compare eBay UK Supplement
  Prices | SupplementScout`, the exact canonical
  `https://www.supplementscout.co.uk/retailers/ebay-uk`, `index, follow`, and
  `CollectionPage`, `ItemList` and `BreadcrumbList` JSON-LD. Live visible
  coverage was `69` products, `100` eBay UK offers, `348` recently checked
  offers across `5` retailers and `65` products with a current alternative.
- The public sitemap contained the exact canonical once, the homepage linked
  to the route and an eligible eBay-offer product page linked back to it.
  Marketplace and 24-hour freshness disclosures were present. No catalogue or
  production-data write occurred.
- SEO-14 is `LIVE VERIFIED`. Applied Nutrition, Per4m, BioTech USA and eBay UK
  are the completed individually gated pages; GYM HIGH remains owner-deferred.
  SEO-13 resumes as the single active implementation with the bounded Protein
  Bars recheck.

### 20 August 2026 — SEO-14 eBay UK retailer page CODE COMPLETE; live evidence pending

- The owner approved completing the exact bounded `/retailers/ebay-uk` unit,
  including its normal review, merge, deployment and live-verification flow.
- The release candidate first queries qualifying offer candidates for exact
  retailer ID `12`, fails closed on query errors or truncation, then loads only
  those active, unmerged canonical products with their current offers. Shared
  offer normalization enforces mapped, in-stock, positive-price, valid-URL and
  24-hour freshness rules. There are no catalogue or production-data writes.
- Current production-backed local rendering contains `69` products, `100`
  tracked eBay UK offers and `348` recently checked offers across `5` retailers;
  `65` products have a current alternative. The scope spans `10` categories,
  `26` brands and images on all `69` products.
- Comparable products appear first. Each visual product card places the best
  tracked eBay offer beside the best current non-eBay alternative, labels
  unknown delivery instead of treating it as free and links to the canonical
  product comparison. The page prominently states that eBay is a marketplace,
  represents only a guarded tracked subset and does not score or endorse
  sellers or products.
- The explicit route has fail-closed metadata, one canonical, index/follow only
  while the translated `20 / 10 / 3 / 50 / 5` gate and structured data pass,
  `CollectionPage`/`ItemList`/`BreadcrumbList` JSON-LD, one sitemap entry,
  homepage discovery, eBay-offer product links and consent-aware analytics. No
  generic retailer route or generator was added.
- Focused contract tests pass `8/8`; TypeScript and targeted ESLint pass.
  `npm run verify:quick` and `npm run verify:full` pass with `274` sealed tests,
  `230` safe tests, baseline migration validation and the Next.js 16.2.9 build
  including `/retailers/ebay-uk`. The actual production-backed build also
  passes and renders the current counts above.
- Desktop inspection passes. A true `390` CSS-pixel mobile emulation reports
  document and body `clientWidth = scrollWidth = 390` with no overflowing
  element. Earlier window-only captures were diagnosed as Chrome's 500-pixel
  minimum headless viewport being cropped to a 390-pixel bitmap, not page
  overflow.
- State is `CODE COMPLETE`, not `LIVE VERIFIED`. SEO-14 remains `IN PROGRESS`.

### 20 August 2026 — SEO-14 retailer-page audit selects eBay UK; owner review required

- A fresh production read-only audit captured at `2026-08-20T17:01:59.747Z`
  performed zero production writes. It reviewed `1,070` active canonical
  products, all `10` retailer rows and `1,802` qualifying in-stock offers under
  the shared 24-hour freshness, positive-price, mapped-offer and valid-URL
  boundary.
- Because the repository had no established retailer-page gate, the audit used
  a provisional, fail-closed translation of the existing `20 / 10 / 3 / 50 / 5`
  contract: visible retailer products, products also available from another
  retailer, retailers represented across those comparisons, fresh offers on
  the visible product set and visible categories. Passing a numerical gate is
  evidence for review, not automatic publication authority.
- Whey Okay, eBay UK, 6 Pack Supplements, Fit House and Jon's Supplements
  passed numerically. GYM HIGH also passed but remains excluded by the owner's
  existing privacy/association decision. Discount Supplements, Dolphin Fitness,
  Simply Supplements and KIOR Health failed one or more comparison or breadth
  gates; Simply Supplements had `115` visible products but zero cross-retailer
  comparisons.
- eBay UK has the strongest comparison density and is the selected bounded
  candidate: `69` visible products, `100` target-retailer offers, `65`
  comparable products, `5` retailers across those comparisons, `348` fresh
  offers on the visible product set, `10` categories, `26` brands and images on
  all `69` products. The Retailer Data Source Registry independently records
  that the exact `100` eBay offers are approved, guarded and refreshed, with
  eBay creating the second retailer for `58` products and a third-or-later
  retailer for `10`.
- User value must be cross-retailer price comparison, not a thin eBay catalogue:
  show the current eBay offer beside the best known alternative, rank genuinely
  comparable products first, disclose that eBay is a marketplace and preserve
  the normal affiliate/freshness limitations. The page must use only stored,
  approved offers; it must not browse arbitrary listings, imply seller or
  product endorsement, or make unsupported seller-quality claims.
- Demand evidence is not overstated. The latest available seven-day Search
  Console query export contained only one impression each for two other
  retailer-name queries and none for eBay UK or Whey Okay. The outbound table
  contained `33` eBay requests in the last 30 days, but `11` were classified as
  likely automated and `22` remained unknown; zero may be represented as proven
  human demand. External results show eBay's supplement inventory is far larger
  than the guarded SupplementScout subset, reinforcing the need to describe
  exact tracked offers rather than claim complete marketplace coverage.
- Reuse is feasible through the current server-rendered comparison cards,
  delivered-price/freshness rules, product imagery, canonical metadata,
  `CollectionPage`/`ItemList`/`BreadcrumbList` schema, sitemap and analytics.
  No retailer route currently exists, so any approved implementation must be
  one explicit `/retailers/ebay-uk` page with a fail-closed gate, not a generic
  route or retailer-page system.
- State is `AUDIT PASSED`; `/retailers/ebay-uk` requires explicit owner approval
  before implementation. SEO-14 remains `IN PROGRESS`.

### 20 August 2026 — SEO-14 BioTech USA brand page LIVE VERIFIED

- The owner approved exactly one bounded `/brands/biotech-usa` implementation
  after the fresh coverage and official-source audit in merged PR #23.
- The release candidate reuses the existing exact-brand query, coverage-first
  ordering, shared 24-hour offer rules, product imagery, dated offer badge,
  fail-closed `20 / 10 / 3 / 50 / 5` gate, canonical metadata,
  `CollectionPage`/`ItemList`/`BreadcrumbList` schema, sitemap, bounded
  homepage/product links and consent-aware analytics.
- All eleven audited category exceptions are bound to exact product IDs and
  tested as page-local display rules. Every other product retains its catalogue
  category. There are no catalogue or production-data writes and no dynamic
  brand route.
- Fresh read-only production evidence remains `40` visible products from `49`
  scoped products, `109` fresh offers, `11` multi-retailer products, `3`
  comparison retailers and images on all `40` visible products.
- Local evidence passes the BioTech USA contract (`9/9`), TypeScript,
  `npm run verify:quick` and `npm run verify:full`: `273` sealed tests, `229`
  safe tests, baseline migration validation and the Next.js 16.2.9 production
  build including `/brands/biotech-usa`.
- Owner-approved PR #24 was squash-merged as production commit `18f80241`.
  Vercel reported a successful production deployment, and the post-merge
  `full` and `verify-project-control` checks passed; the isolated integration
  job remained intentionally skipped.
- Public `/brands/biotech-usa` returned HTTP 200 with its exact canonical,
  `index, follow`, and `CollectionPage`, `ItemList` and `BreadcrumbList`
  structured data. It visibly reported the shared 24-hour freshness rule and
  rendered `40` products, `109` recently checked offers from `4` retailers and
  `11` products with offers from multiple retailers.
- The eleven bounded exceptions produced the intended page-only display groups
  within `15` rendered groups. The public sitemap contained the route exactly
  once, and the checked BioTech USA product page linked back to the brand page.
- Desktop and mobile captures exposed the intended content and product imagery.
  Mobile reproduced the shared horizontal overflow already present on the live
  Applied Nutrition and Per4m controls, so it is recorded as a common-layout
  limitation rather than a BioTech USA regression.
- This bounded unit is `LIVE VERIFIED`; SEO-14 remains `IN PROGRESS` while the
  next retailer-page feasibility audit is performed.

### 20 August 2026 — SEO-14 fresh next-candidate audit selects BioTech USA; implementation approved

- A fresh production read-only brand audit captured at
  `2026-08-20T15:39:36.737Z` performed zero production writes and reapplied the
  exact active/unmerged identity boundary, shared 24-hour freshness rule and
  unchanged `20 / 10 / 3 / 50 / 5` brand gate after Applied Nutrition and
  Per4m were live verified and GYM HIGH remained owner-deferred.
- BioTech USA is the only remaining brand to pass every gate: `40` visible
  products from `49` scoped products, `109` fresh offers, `11` products with
  multiple fresh retailers, `3` retailers across comparisons and `11` source
  categories. All `40` visible products have images. The fresh eligible offers
  span 6 Pack Supplements, eBay UK, Fit House and Whey Okay, while three of
  those retailers overlap on multi-retailer comparisons.
- The official [BioTechUSA category index](https://shop.biotechusa.com/collections)
  and product/range pages confirm that the current internal categories must not
  be copied literally for eleven visible products. A bounded page may group the
  four Iso Whey Zero sizes as `Whey Isolate`, product `71` as `Plant Protein`,
  product `67` as `Casein Protein`, products `1119` and `1082` as `Food &
  Snacks`, product `1099` as `Food & Baking Mixes`, product `402` as `Natural
  Plant Extracts` and product `365` as `Amino Acids`.
- These are page-local presentation rules backed by official sources, not
  catalogue corrections. The page must remain independent, omit unsupported
  manufacturer claims and reuse the exact-brand fail-closed mechanism. No
  retailer-page mechanism with a comparable proven contract exists in the
  repository, so BioTech USA is the single selected next candidate.
- State is `AUDIT PASSED`; the bounded implementation was subsequently
  owner-approved and is recorded above. SEO-14 remains `IN PROGRESS`.

### 20 August 2026 — SEO-14 Per4m brand page LIVE VERIFIED

- The owner approved one bounded `/brands/per4m` implementation after the
  alternative-brand audit and the merge of documentation closeout PR #20.
- The release candidate reuses the Applied Nutrition exact-brand query,
  coverage-first ordering, current 24-hour offer rules, product imagery, dated
  offer badge, fail-closed `20 / 10 / 3 / 50 / 5` indexability gate, canonical
  metadata, `CollectionPage`/`ItemList`/`BreadcrumbList` schema, sitemap,
  bounded homepage/product links and consent-aware analytics.
- Scope remains exact canonical brand `Per4m`. The only display exceptions are
  `Whey Isolate` for product `328` and `Plant Protein` for product `1010`;
  automated tests prove the exceptions do not alter other product groupings.
  There are no catalogue or production-data writes and no dynamic brand route.
- Fresh production read-only evidence captured at `2026-08-20T14:57:06.146Z`
  passed at `33` visible products, `177` fresh offers, `12` multi-retailer
  products, `5` comparison retailers and `7` source categories, with images on
  all `33` visible products. The page-local display rules produce the two
  official-source-backed groupings without weakening the numerical gate.
- Local evidence passes the Per4m contract tests (`9/9`), the paired Applied
  Nutrition/Per4m regression tests (`17/17`), `npm run verify:quick` and
  `npm run verify:full`: `272` sealed tests, `228` safe tests, baseline
  migration validation and the Next.js 16.2.9 production build including
  `/brands/per4m`. A local live-data HTTP render timed out and is not counted as
  evidence; live-route verification remains required after deployment.
- Owner-approved PR #21 was squash-merged to `main` as production commit
  `bc4f4864`. Vercel production deployment and the post-merge `full` and
  `verify-project-control` checks succeeded.
- Public `/brands/per4m` returned HTTP `200` with the exact canonical,
  `index, follow`, valid `CollectionPage`/`ItemList`/`BreadcrumbList` markup,
  `33` products, `177` fresh offers, `5` retailers, `12` multi-retailer
  products and `9` page display groups. The sitemap contains exactly one route
  entry and product `per4m-isolate-zero-900g` links back to the brand page.
- Desktop and mobile captures exposed the intended content and product imagery.
  The mobile capture also reproduced an existing shared horizontal overflow on
  the live Applied Nutrition control page, so it is recorded as a common-layout
  limitation rather than a Per4m regression.
- This bounded unit is `LIVE VERIFIED`; SEO-14 remains `IN PROGRESS`.

### 20 August 2026 — SEO-14 alternative brand audit selects Per4m; implementation approved

- A production read-only ranking applied the exact active/unmerged brand
  boundary, shared 24-hour freshness rule and unchanged `20 / 10 / 3 / 50 / 5`
  brand-page gate to every canonical brand except the live Applied Nutrition
  page and owner-deferred GYM HIGH. It performed zero production writes.
- Only Per4m and BioTech USA passed every numerical and structured-data gate.
  Per4m is the stronger first candidate at `33` visible products, `177` fresh
  offers, `12` multi-retailer products, `5` comparison retailers and `7`
  categories; all `33` visible products have images. BioTech USA passed at
  `40 / 109 / 11 / 3 / 11` but has weaker retailer depth and more visible
  taxonomy/content anomalies.
- SEO-11 already normalized all `PER4M` product-brand aliases to the exact
  canonical value `Per4m`, leaving `33` active canonical products and no source
  alias split. Product names may retain the official uppercase styling without
  changing their canonical brand identity.
- The [official Per4m catalogue](https://per4mbetter.com/collections/all)
  provides a current first-party source and supports the breadth of the range.
  Two internal category labels must not be repeated literally on the page:
  product `328`, `Per4m Isolate Zero 900g`, is confirmed by the
  [official whey-isolate collection](https://per4mbetter.com/collections/isolate-zero),
  while product `1010`, `PER4M Plant Advanced Vegan Protein 900g`, belongs to
  the [official plant-protein range](https://per4mbetter.com/collections/plant-protein).
- A safe `/brands/per4m` implementation may use exact page-local display groups
  `Whey Isolate` for product `328` and `Plant Protein` for product `1010`.
  These are content-presentation exceptions backed by first-party evidence,
  not catalogue writes or authority to infer other product categories. The page
  was subsequently owner-approved and implemented in the bounded release
  candidate recorded above.

### 20 August 2026 — SEO-14 GYM HIGH brand gate PASSED; publication DEFERRED

- A production read-only audit applied the exact canonical brand `GYM HIGH`,
  active/unmerged product boundary, shared 24-hour offer rules and the unchanged
  Applied Nutrition brand-page gate. It performed zero production writes.
- Current eligible coverage is `23` visible products, `88` fresh offers, `14`
  products with multiple fresh retailers, `4` retailers across comparisons and
  `8` visible categories. All `23` visible rows have images, product slugs are
  valid and the structured-data boundary passes. This exceeds every unchanged
  gate: `20 / 10 / 3 / 50 / 5`.
- The existing official-source catalogue audit also passed read-only with `26`
  parent products and `71` source variants. Its identity fingerprint
  `abd419fcd0400df086b666110b66a187c5f81747c26ea46ba80ad5cb5a301552`
  exactly matches the normalized baseline; four gift-card rows remain excluded.
- One active canonical product, `GYM HIGH Slimming Protein 1000g` (`id 185`),
  still uses the noncanonical brand spelling `GYMHiGH`. It is absent from the
  current official-source catalogue and has zero fresh offers. The proposed
  exact-brand page must exclude it; this SEO audit does not authorise an
  identity correction.
- Although the numerical gate passed, the owner explicitly deferred public
  publication to preserve SupplementScout's independent positioning and avoid
  an unwanted brand association. No `/brands/gym-high` page, link, sitemap
  entry, metadata or implementation is authorised. SEO-14 must select a
  different brand or retailer candidate through a fresh read-only audit.

### 20 August 2026 — SEO-14 comparison presentation and 24-hour freshness LIVE VERIFIED

- The owner directed all current comparison landing pages to use the visual
  language proven on Creatine: compact product imagery, concise commercial
  information and a prominent dated offer-check status instead of text-heavy
  cards. One shared `ComparisonProductVisuals` component now supplies safe
  product thumbnails and the red `Offer checked` badge across Whey Protein,
  Pre Workout, Amino Acids, Hydration, Whey Isolate, Vegan Protein, Mass Gainer,
  Multivitamins and Applied Nutrition; Creatine reuses the same badge alongside
  its existing product thumbnails.
- The shared public current-offer gate changed from 24 days to exactly 24 hours.
  Product/search fallbacks, comparison explanations and `/data-freshness` use
  the same wording and constant; this is a real eligibility change, not a copy-
  only claim.
- A read-only production-data rehearsal through the local application found no
  loss of current index eligibility on the ten comparison routes. Representative
  24-hour coverage remained Creatine `57 / 91 / 8`, Pre Workout `78 / 316 / 6`,
  Whey Protein `38 / 281 / 6`, Applied Nutrition `44 / 199 / 5`, and all other
  audited comparison routes also retained `index, follow`.
- Desktop review of Pre Workout and Applied Nutrition confirmed product images,
  compact cards, prices and dated red badges. The nine card-based routes had an
  image for every rendered product in the read-only rehearsal; the safe `No
  image` fallback remains for incomplete catalogue rows.
- Focused comparison/freshness tests, scoped TypeScript/ESLint checks,
  `npm run verify:quick` and `npm run verify:full` passed. Owner-approved PR
  #19 shipped as production commit `832e3dfe`; its Vercel production status is
  successful. Public checks returned HTTP 200 with `index, follow` for Pre
  Workout, Applied Nutrition, Creatine and Data Freshness. Pre Workout and
  Applied Nutrition rendered product images and dated red `Offer checked`
  badges with no visible `No image` fallback, and production desktop review
  confirmed the intended compact card layout. Public freshness copy uses
  `24 hours` and no longer contains `24 days`. SEO-14 remains `IN PROGRESS`.

### 20 August 2026 — SEO-14 Applied Nutrition brand page LIVE VERIFIED

- Owner-approved PR #17 merged as production commit
  `b7fae9704e49dbce783e94093a929f3e69b79430`; its Vercel deployment completed
  successfully and the public `/brands/applied-nutrition` route returned HTTP
  200.
- A fresh pre-implementation production audit found 56 active, unmerged
  exact-brand products. The page's current 24-day offer gate exposed 44 products,
  199 recently checked offers from five retailers and 23 products with offers
  from multiple retailers across ten category groupings.
- The live page has an indexable `index, follow` policy, an absolute canonical,
  visible freshness/methodology/limitation copy and independent-comparison
  disclosure. It uses `CollectionPage`, `ItemList` and `BreadcrumbList` JSON-LD
  without fabricated `Product`, seller, rating or medical-claim data.
- The canonical route occurs exactly once in the live sitemap. The production
  homepage links to it, and an exact-brand product page links back to it. The
  existing consent-aware analytics path records source
  `applied_nutrition_brand`.
- Eight focused contract tests, TypeScript, ESLint, Project Guardian,
  `npm run verify:quick`, `npm run verify:full`, the Next.js production build
  and PR CI run `32374522830` passed. Only this explicit page was added; no
  dynamic brand slug or mass page generator exists.
- This is the first completed unit inside SEO-14, not completion of SEO-14.
  SEO-14 remains the single `IN PROGRESS` implementation and the next action is
  a fresh GYM HIGH eligibility audit before any second page is built.

### 20 August 2026 — SEO-11 brand normalization LIVE VERIFIED

- Owner-approved production migration
  `20260820140000_normalize_reviewed_brand_aliases` applied from merged PR #15
  through the database-owner path after a successful rollback-only rehearsal.
- The exact 40 non-canonical case forms changed to `Per4m`, `NOW Foods`,
  `OstroVit` and `Activlab`. Production postflight found zero remaining source
  aliases and canonical totals of `33 / 20 / 10 / 2`.
- All 19 literal `Unknown` products remained unchanged. The nine strong
  candidates and ten insufficient or ambiguous identities remain separated in
  `docs/Brand-Normalization-Review-2026-08-20.md`; no product merge, create,
  variant, mapping, offer or price-history mutation was authorised.
- Protected production table counts were unchanged at 1,112 products, 2,641
  variants, 2,624 retailer mappings, 2,624 offers and 2,803 price-history rows.
  The production migration ledger advanced exactly once to 126 entries with
  fingerprint `cd6ce83450ee7030e0bae5eb4eda62349feaca1973b8017e56d077f54f4ebbf5`.
- Focused tests, `npm run verify:quick`, `npm run verify:full`, the Next.js build,
  Project Guardian and PR CI passed. SEO-11 is therefore `LIVE VERIFIED`, and
  SEO-14 is the single active implementation.

### 20 August 2026 — owner-approved SEO execution reorder

- The owner explicitly reordered the growth sequence to SEO-11, SEO-14, a
  fresh SEO-13 Protein Bars review, the 250-product multi-retailer checkpoint,
  then the ordered deals, two-product comparison and expert-note features.
- SEO-11 is now the single `IN PROGRESS` implementation. SEO-13 is deliberately
  paused with all live and deferred evidence preserved; completed pages must
  not be repeated and the Protein Bars `3 / 2 / 20` quality gate remains
  unchanged.
- The current read-only production checkpoint is 1,070 active products, 2,087
  public offers and 10 active retailers. Of those products, 169 have at least
  two retailers, leaving 81 to the next checkpoint of 250.
- This status reconciliation changes plans only. It authorises no catalogue,
  offer, retailer-mapping or production-data write.

### 17 August 2026 - exact product-to-comparison internal links live verification

- A duplicate-mechanism audit confirmed that the homepage already held the 14
  approved comparison-category routes, while product pages exposed only the
  existing `SupplementScout / Product` breadcrumb. No product-to-comparison
  category helper or equivalent middle breadcrumb already existed.
- Commit `c8898a9` moved the existing approved homepage routes into one shared
  module and reused that same source on product pages. A comparison link is
  added only when the stored product category is an exact, case-insensitive
  match; broader or unknown categories keep the prior two-level breadcrumb.
  No product-name inference, second route map or new page framework was added.
- The visible product breadcrumb and `BreadcrumbList` JSON-LD now agree on
  `SupplementScout / comparison category / product` for exact matches. Unsafe
  or external category paths are rejected. Product metadata, H1, canonical,
  offer ordering, prices, freshness rules and catalogue data were unchanged.
- Focused tests passed 41/41 before the compatibility adjustment and the
  existing Vegan Protein suite passed 8/8 afterward. TypeScript, targeted
  ESLint, `verify:quick`, `verify:full`, all 269 registered-test inventory
  checks and the Next.js production build passed.
- Live HTML returned HTTP 200 for `PER4M Micronised Creatine 150g` and
  `BioTech USA 100% Pure Whey 454g`, with exact canonical URLs, unchanged
  product titles/H1s, visible `/creatine` and `/whey-protein` breadcrumbs and
  matching category entries in JSON-LD. `Trained By JP Collagen Powder 300g`
  returned HTTP 200 with its exact canonical and unchanged title/H1, and
  correctly retained no comparison-category link or category schema entry.
  This internal-link reinforcement is `LIVE VERIFIED`; SEO-13 remains
  `IN PROGRESS`.

### 17 August 2026 - SEO-13 Whey Protein price-query reinforcement live verification

- The schema-v2 authenticated GSC artifact for 10-16 August recorded
  `whey protein price` at 10 impressions, zero clicks and average position
  37.10 for `/whey-protein`. Four adjacent price-comparison queries added one
  impression each at average positions 40-47.
- The page already used the exact title and H1
  `Compare Whey Protein Prices UK`, so commit `baed49f` preserved those terms,
  the description, URL, canonical, dynamic robots gate, structured data,
  coverage-first ranking and current-offer filter. Exact metadata regression
  assertions were added.
- One server-rendered quick answer now scans the existing freshness-filtered
  rows for the lowest known delivered total across the comparison. It links to
  the canonical product page and limits the statement to current
  SupplementScout retailer coverage rather than claiming the whole UK market.
- The focused Whey Protein suite passed 13/13; targeted ESLint, TypeScript,
  `verify:full` and the Next.js production build passed. Cache-bypassed live
  HTML returned HTTP 200 with the preserved title, H1, canonical and
  index/follow state. It rendered 39 current products and GBP 19.98 for
  `BioTech USA 100% Pure Whey 454g` as the lowest known delivered price, with
  the scope limitation present. This reinforcement is `LIVE VERIFIED`;
  `/whey-protein` is frozen until later GSC comparison and SEO-13 remains
  `IN PROGRESS`.

### 17 August 2026 - SEO-13 Magnesium query-alignment live verification

- The weekly report mechanism was expanded in commit `dd89312` without changing
  its Google read-only scopes, GitHub permissions or protected environment. It
  now retains up to 100 pages, 100 queries and 250 page-query rows, and derives
  a zero-click opportunity queue. Protected workflow run `32025282683` passed;
  private artifact `9286849927` contains schema-v2 evidence for 96 pages, 100
  queries and 176 page-query rows for 10-16 August.
- The detailed evidence identified `/magnesium` as the largest unaddressed
  landing-page cluster: `magnesium tablets` had 43 impressions at position
  72.53, `magnesium supplements` 30 at 84.40 and `magnesium supplement` 25 at
  82.48, all with zero clicks. Search Console privacy thresholds mean the
  page-query rows are directional and need not sum to site totals.
- Commit `aeef872` aligned the page title, description and single H1 with both
  observed intents: tablets and supplements. The `/magnesium` URL, canonical,
  index/follow policy, reviewed relevance filter, pagination, product cards,
  prices and catalogue reads were unchanged.
- The focused landing suite passed 17/17; targeted ESLint, TypeScript,
  `verify:full` and the Next.js production build passed. Cache-bypassed live
  HTML returned HTTP 200 with the exact new title, description and H1, the
  unchanged canonical and index/follow state, and crawlable product links.
  This query alignment is `LIVE VERIFIED`; `/magnesium` is frozen until later
  GSC comparison and SEO-13 remains `IN PROGRESS`.

### 17 August 2026 - SEO-13 Creatine no-click price reinforcement live verification

- The authenticated GSC report for 10-16 August recorded 36 impressions, zero
  clicks and average position 70.56 for `/creatine`. This was the next largest
  no-click comparison page visible in the report after the already reinforced
  `/glucosamine` page.
- The existing title `Compare Creatine Supplements & Prices UK`, description,
  H1 `Compare Creatine Supplements UK`, canonical, robots policy, structured
  data and comparison table were preserved. Exact regression assertions now
  protect the title and description rather than permitting a broad match.
- Commit `34ecd9d` added one server-rendered quick answer using the already
  sorted, freshness-filtered comparison data. It reports the current product
  count, the lowest known delivered total and a direct canonical product link,
  while explicitly limiting the statement to SupplementScout's current
  retailer coverage.
- The focused Creatine suite passed 24/24. Targeted ESLint, TypeScript,
  `verify:quick`, `verify:full` and the Next.js production build passed.
- Cache-bypassed live HTML returned HTTP 200 with the preserved title, H1,
  canonical and index/follow state. It rendered 57 active creatine products
  and the lowest known delivered price of GBP 11.98 for
  `PER4M Micronised Creatine 150g`, linked to its canonical product page.
  The scope limitation was present. This reinforcement is `LIVE VERIFIED`;
  the page is frozen until a later GSC comparison is available and SEO-13
  remains `IN PROGRESS`.

### 17 August 2026 - SEO-13 outbound measurement integrity live verification

- Investigation of the admin report found 59 raw redirect requests between
  08:40 and 10:34 UTC, including repeated same-offer triplets seconds apart.
  Because the legacy table stored no client or navigation diagnostics, those
  requests are not presented as proven shoppers and were not deleted.
- Commit `c3e2f33` keeps the raw request total while adding privacy-limited
  `likely_human`, `likely_automated` and `unknown` reporting. Classification
  uses only coarse browser family, referrer class and navigation context; raw
  IP addresses, full user-agent strings and full referrers are not stored.
  Historical records remain `unknown / legacy_unclassified` rather than being
  backfilled with an unsupported conclusion.
- The schema migration passed staging rehearsal/apply and production
  rehearsal/apply. Production migration ledger 115 is bound to fingerprint
  `4afae6d2489727b56f9c69cb022890d080f764c8973a62685af4200fa25b013e`
  with no pending migrations. Catalogue counts remained unchanged at 1,112
  products, 2,641 variants, 2,544 retailer products, 2,544 offers and 2,704
  price-history rows.
- The final quality gate passed with 269 registered tests and a successful
  Next.js production build. Public `/privacy` served the new disclosure. A
  live `HEAD /go/2232` returned HTTP 204, no redirect and
  `X-Robots-Tag: noindex, nofollow, noarchive`; the production outbound-click
  count remained exactly 1,705 before and after the request.
- Measurement hardening is `LIVE VERIFIED`. It does not change page metadata,
  catalogue identity, ranking content or retailer destinations. SEO-13 remains
  `IN PROGRESS`, and future traffic decisions should use classified counts
  alongside GSC and GA4 rather than treating every raw redirect as a person.

### 17 August 2026 — SEO-13 Glucosamine no-click reinforcement live verification

- The fresh authenticated weekly report for 10–16 August recorded 90
  impressions, zero clicks and average position 68.94 for `/glucosamine`, the
  largest no-click landing page in the report's current top-ten page sample.
- The report does not include page-query pairs, so the existing title, H1,
  description, canonical, relevance gate and crawlable pagination were
  preserved rather than guessing which ranking terms to rewrite.
- The first page now adds one dynamic quick answer using the already sorted
  landing results: current matching-product count, lowest known delivered
  price and its canonical product link. The copy limits the claim to current
  SupplementScout retailer coverage and tells shoppers to confirm changing
  price and stock before buying.
- The focused category landing suite passed 16/16; targeted ESLint, TypeScript,
  `git diff --check`, `verify:quick` and `verify:full` all passed. Commit
  `2ecc328` was pushed to `main`.
- A cache-bypassed public read returned HTTP 200 and the exact preserved title,
  description, H1 and canonical. The route retained ordinary index/follow
  behaviour, rendered 18 matching products and answered with GBP 4.98 for
  `Glucosamine Sulphate 500mg`; the retailer-coverage limitation and existing
  comparison results were present. This reinforcement is `LIVE VERIFIED`;
  measurement now freezes the page until a later GSC comparison is available.

### 17 August 2026 — approved Whey Okay freshness preflight repaired

- A fresh protected production dry-run initially failed before classification
  because approved source identity `509:509` still referenced canonical product
  `84` / variant `53`. Existing guarded merge code, the current production
  mapping and GTIN evidence all prove that mapping `151` and offer `88` were
  intentionally moved to canonical product `1040` / variant `2176`.
- Commit `2b4016b` resealed only that reviewed manifest identity and its SHA,
  retained the unchanged staging binding and added a regression test. The
  focused suite passed 21/21; `verify:quick` and `verify:full` both passed.
- The follow-up read-only production dry-run passed all 586 environment-binding
  checks and source health. It then failed closed at `MASS_OOS`: six variants
  from the single `Ghost 100% Whey Protein 907g` family changed from in stock to
  OOS at an unchanged GBP 39.87. Zero database writes and zero approvals were
  performed.
- The owner explicitly approved only those six Ghost stock transitions. Commit
  `d422910` added a SHA-bound production-only selector and tests that reject a
  seventh row, a different selector, staging use, source drift or any attempt
  to bypass `MASS_CHANGE` / `MASS_PRICE`; the generic OOS limit stayed
  unchanged. The production dry-run passed 586/586 mappings in 12 batches.
- The first apply failed before business writes because the registration RPC
  still pinned the pre-creatine-merge manifest SHA. Commit `9f847f3` added one
  reversible migration that changes only that exact hash. Its production
  rehearsal and apply preserved all product, variant, mapping, offer and price
  history row counts; the migration ledger advanced from 113 to 114.
- The guarded refresh then passed. It refreshed all 586 approved offers,
  applied exactly six reviewed OOS transitions, seven normal price changes and
  four normal URL changes, and created seven price-history rows. Product,
  variant, mapping, offer and retailer row counts were unchanged; 12 approvals
  were created and consumed and no recovery call was required.
- A final ordinary dry-run without the reviewed selector returned
  `VERIFY_NO_CHANGE: 586`, zero price/stock/URL deltas and zero new price-history
  rows. The special approval is therefore no longer needed for routine runs.
- The immediate 24-hour Protein Bars gate was rechecked after the refresh.
  Eleven products passed the identity/format/pack boundary, but only three were
  visible with 15 fresh offers, one retailer and zero multi-retailer products.
  The unchanged `3 / 2 / 20` gate remains closed; no route or thin page was
  created.

### 17 August 2026 — WheyWise competitive spot check

- Public sitemap reads counted 1,090 SupplementScout URLs and 1,383 WheyWise
  URLs, compared with 1,083 and 1,385 respectively on 31 July. The footprint
  gap narrowed from 302 to 293 URLs but remains material.
- WheyWise has strengthened commercial query presentation around cheapest,
  budget, type, brand and supplement-category hubs plus finder, calculator,
  deals and two-product comparison tools. Its current pages also retain
  inconsistent 1,337 / 1,958 / 1,900+ product and 85+ / 98 retailer claims and
  visible classification/copy defects.
- The evidence reinforces the existing sequence: finish useful controlled
  SEO-13 pages, restore approved offer freshness and multi-retailer overlap,
  pursue legitimate authority, then execute the planned brand/retailer, deals
  and guarded comparison work. No second SEO implementation was opened.

### 17 August 2026 — comparison-page shopper-language cleanup

- A review of the active comparison templates found internal SEO terminology
  exposed in shopper copy on Whey Protein, Whey Isolate, Pre Workout, Amino
  Acids, Vegan Protein, Mass Gainer, Multivitamins, Hydration and the public
  data-freshness explanation. Examples included `Indexing quality gate`,
  `noindex`, `indexability coverage gate` and structured-data error language.
- The visible wording now explains the customer consequence instead: a current
  single-retailer offer can still help check availability, while a meaningful
  price comparison needs enough recently checked offers from multiple UK
  retailers. If coverage becomes narrow, the page is not presented in search
  as a complete market comparison.
- The existing dynamic robots metadata, exact category gates, freshness rules,
  canonical URLs, structured data, catalogue reads and analytics are unchanged.
  This is presentation work inside the existing comparison-page mechanism,
  not a second SEO implementation or a weakened indexing policy.
- A regression assertion now blocks the identified internal phrases from
  returning to shopper-facing comparison copy. Nine focused page and
  transparency suites passed 77 tests; `npm run verify:quick` and
  `npm run verify:full`, including the Next.js production build, passed.
- Commit `00d00b2` was pushed to `main` and deployed. Cache-bypassed public
  reads returned HTTP 200, the new shopper-language copy, no identified old
  jargon and the exact canonical on all nine affected routes. Amino Acids, Pre
  Workout, Whey Isolate, Whey Protein and Data Freshness retained `index,
  follow`; Hydration, Mass Gainer, Multivitamins and Vegan Protein retained
  `noindex, follow` under their unchanged live coverage gates. The language
  cleanup is `LIVE VERIFIED`; the active comparison-page cluster remains
  `IN PROGRESS`.

### 17 August 2026 — SEO-13 Omega 3 price-intent local enhancement

- The latest available authenticated page report for 3–9 August identified
  `/omega-3` as the highest-impression current category landing page with 141
  impressions. Its existing title and H1 described a broad supplement list but
  did not lead with the delivered-price answer that differentiates
  SupplementScout.
- A current public search-result sample also showed price-led competitors using
  `prices`, `cheapest`, `deals`, per-unit value and multi-store comparison
  language. SupplementScout retains the safer delivered-cost claim and does not
  invent a best-product, health or complete-market ranking.
- The title, description, H1 and opening copy now target `Omega 3 Prices UK`
  and delivered-cost intent. A server-rendered quick answer uses the first row
  from the existing globally delivered-price-sorted landing data to state the
  current lowest known delivered price and link to the canonical product. It
  appears on page one only and explicitly limits the claim to current
  SupplementScout retailer coverage.
- The reviewed Omega 3 scope, freshness checks, price calculation, product
  cards, pagination, canonical policy, catalogue reads and internal links are
  unchanged. No second landing mechanism or manually maintained price was
  introduced.
- The focused landing suite passed 15 tests. Targeted ESLint and TypeScript,
  `npm run verify:quick` and `npm run verify:full`, including the Next.js
  production build, passed.
- Commit `3815e01` was pushed to `main` and deployed. Follow-up commit `610a471`
  replaced a malformed separator with a safe ASCII hyphen and added a
  regression assertion that rejects the damaged byte sequence. A
  cache-bypassed public read returned HTTP 200, title and H1 `Omega 3 Prices UK
  - Compare Delivered Cost`, the updated description, the exact `/omega-3`
  canonical and ordinary
  index/follow behaviour. The server-rendered answer used 24 current matching
  products and stated a lowest known delivered price of GBP 6.23 for `Omega 3
  Capsules 500mg`, linked to its canonical product, with the current-coverage
  limitation visible. The Omega 3 enhancement is `LIVE VERIFIED`; the wider
  active cluster remains `IN PROGRESS`.

### 17 August 2026 — SEO-13 Whey Isolate cost-intent local enhancement

- The latest available authenticated report, covering 3–9 August, confirmed
  that indexing is not the immediate traffic blocker: GSC recorded 582
  impressions, three clicks and average position 61.03, while GA4 recorded four
  organic sessions and two organic retailer-offer clicks. The report artefact
  remains read-only; a fresh scheduled report is still required for the next
  weekly comparison.
- Public search-result sampling showed that current Whey Isolate competition
  leads with `cheapest`, price-comparison and cost-per-protein intent. The
  existing live `/whey-isolate` page was therefore enhanced inside the active
  SEO-13 implementation rather than starting a second SEO task or route.
- Metadata and the H1 now lead with UK Whey Isolate price intent and the
  delivered-cost distinction. A server-rendered quick-answer block selects up
  to three lowest fresh in-stock totals only where delivery is known, excludes
  unknown delivery instead of estimating it, and links to the existing
  canonical product pages. A conditional answer states the lowest known
  delivered product and price without claiming full-market coverage.
- The existing canonical, reviewed isolate boundary, 24-hour freshness policy,
  `3 / 2 / 20` indexability gate, coverage-first main ranking, structured-data
  types, consent-aware analytics and catalogue read paths remain unchanged.
- Five focused Whey Isolate tests, `npm run verify:quick` and
  `npm run verify:full` passed. The isolated production build emitted title
  `Whey Isolate Prices UK – Delivered Cost | SupplementScout`. This is local
  release evidence only; the enhancement is not live verified until deployment
  and public HTML, robots, canonical, price-answer and analytics checks pass.
- Commit `25c6a3c` was pushed to `main`; its GitHub `full` and project-control
  checks passed and Vercel reported a successful deployment. A direct public
  read after deployment returned HTTP `200`, title
  `Whey Isolate Prices UK – Delivered Cost | SupplementScout`, H1
  `Whey Isolate Prices UK – Compare Delivered Cost`, the exact canonical and
  `index, follow`. Server-returned HTML contained the delivered-price quick
  answer, the conditional lowest-price answer, explicit unknown-delivery
  exclusion, CollectionPage, ItemList and BreadcrumbList data and the
  `whey_isolate_comparison` analytics marker. The cost-intent enhancement is
  `LIVE VERIFIED`; SEO-13 remains `IN PROGRESS`.

### 17 August 2026 — SEO-12 first-party retailer authority prospect audit

- Search Console Links still reports zero external links, so the first
  authority work is restricted to retailers already represented by current
  SupplementScout offers. No cold-list scraping, paid links, automated messages
  or third-party endorsements are authorised.
- Discount Supplements is the first commercial prospect because its official
  affiliate page explicitly welcomes content sites and aggregators and provides
  a Partnerize/Visualsoft application path:
  `https://www.discount-supplements.co.uk/pages/affiliates`. The proposed ask is
  an approved affiliate relationship, verified deep links and, only if useful
  to the retailer's customers, a natural partner/resource mention.
- Jon's Supplements, 6 Pack Supplements and Fit House are the first direct
  retailer prospects because they already have audited catalogue coverage and
  publish first-party contact paths at
  `https://jonssupplements.co.uk/pages/contact`,
  `https://6pack-supplements.co.uk/contact-us/` and
  `https://fithouse.uk/pages/about-us`. The proposed message offers a link to
  their live SupplementScout coverage, invites corrections to retailer data and
  asks whether they maintain a partners, press or useful-resources page where a
  factual comparison listing belongs.
- Outreach copy must lead with the retailer's existing coverage and
  SupplementScout's delivered-price transparency, make no ranking or traffic
  promise and never require a reciprocal link. No message has been sent; owner
  approval remains required before external communication. Four tailored,
  unsent owner-review messages and a pre-send accuracy checklist are recorded
  in `docs/SEO-Retailer-Outreach-Drafts-2026-08-17.md`.

### 12 August 2026 — Vitamin D cost-intent audit and local enhancement

- The existing `/vitamin-d` URL, canonical, title, description, H1, reviewed
  relevance gate, crawlable pagination, product links, delivered-price cards,
  verified price-per-serving display and internal links were retained without
  changes. No new route, pricing logic, FAQ or structured-data mechanism was
  introduced.
- The read-only public audit returned HTTP `200`, the exact canonical, one H1,
  72 product links, visible delivered-price breakdowns and ten visible
  price-per-serving labels. The page remained included once in the public
  sitemap and was indexable under the existing robots policy.
- A small server-rendered answer block was added only to canonical page one. It
  answers how much Vitamin D costs in the UK using the existing total product
  count and the lowest delivered total from the already price-sorted landing
  results, then explains the existing verified cost-per-serving display. This
  is local release evidence only; the established SEO-03 page remains live,
  while this enhancement is not live verified until deployment and public
  post-checks.

### 11 August 2026 — SEO-13 Multivitamins local release candidate

- The guarded `/multivitamins` comparison page reuses the existing shared
  category-comparison mechanism, 24-hour offer freshness and unchanged
  `3 / 2 / 20` indexability gate. It introduces no second importer, comparison
  framework or catalogue-write path.
- A production-backed local build found 18 products inside the reviewed
  explicit-multivitamin boundary. Sixteen were visible with 20 fresh offers
  across five retailers; four products had fresh offers from multiple
  retailers, so the unchanged gate returned `index, follow`.
- The rendered HTML contains the canonical `/multivitamins`, 16 ItemList
  entries, CollectionPage and BreadcrumbList structured data, current coverage,
  the consent-aware category analytics marker and only verified pack/value
  evidence. One sitemap entry and homepage discovery links were added.
- Focused tests, lint and the production-backed Next build passed. This is local
  release evidence only: Multivitamins is not `LIVE VERIFIED` until the public
  URL, robots directive, canonical, schema, analytics marker and sitemap entry
  are checked after deployment. SEO-13 remains `IN PROGRESS`.

### 11 August 2026 — SEO-13 Multivitamins live verification

- Commit `35e44ca` deployed the guarded `/multivitamins` page. The public URL
  returned HTTP `200` with `index, follow`, title `Compare Multivitamin Prices
  UK | SupplementScout` and canonical
  `https://www.supplementscout.co.uk/multivitamins`.
- Public HTML showed 16 visible products, 20 fresh offers, five retailers and
  four products with multiple retailers. Discount Supplements was visible.
- Public HTML contained one CollectionPage, one ItemList with 16 product
  entries, one BreadcrumbList and the `multivitamins_comparison` analytics
  marker. The public sitemap contained `/multivitamins` exactly once.
- Multivitamins is `LIVE VERIFIED`. Five of ten controlled SEO-13 candidates
  are now live. Protein Bars is the first deferred candidate in the fixed order
  and becomes the next bounded coverage-remediation task; its unchanged quality
  gate must not be weakened. SEO-13 remains `IN PROGRESS`.

### 11 August 2026 — SEO-13 Protein Bars source-overlap audit

- Fresh read-only source checks covered Discount Supplements (341 products),
  Fit House (240), Jon's Supplements (241) and Whey Okay (1,684 feed rows), plus
  the existing Six Pack approved catalogue evidence. No database or catalogue
  writes were performed.
- Discount exposed four bar families. Optimum Nutrition High Protein Bar
  `10 x 65g` is the only current same-family candidate already represented in
  the catalogue: its in-stock Marshmallow Crunch box at GBP 18.99 corresponds
  to canonical product `159` and explicit `Marshmallow / 65g`, pack `10`
  variant `1755`. This remains an owner-review candidate, not an authorised
  mapping.
- Jon's exposed exact CNP Protein Flapjack `12 x 75g` box variants matching the
  existing Six Pack family `1081`, but every current Jon's variant was OOS.
  Mapping those identities would not satisfy the fresh in-stock comparison gate
  today and must not be counted as coverage.
- Fit House exposed two in-stock single Barebells variants, while Whey Okay
  exposed in-stock Barebells singles under legacy canonical product `151` and
  Fit House's older reviewed variants are under product `958`. This is a
  duplicate-family/explicit-variant review, not a safe automatic merge. Current
  flavour sets also differ.
- Whey Okay's current Battle Bites single and box rows were OOS. PER4M single
  bars and boxes remain correctly separated, and no other exact current overlap
  was found in these bounded sources.
- The evidence therefore does not yet prove three safe, current multi-retailer
  product families. Protein Bars remains deferred behind the unchanged
  `3 / 2 / 20` gate. The next step is owner review of the Optimum candidate,
  the Barebells duplicate-family repair and whether to preserve the exact OOS
  CNP Jon's mappings for future stock recovery.

### 11 August 2026 — SEO-13 remaining-candidate recheck and remediation choice

- Electrolytes was rechecked through the existing `/hydration` boundary. The
  read-only production audit found 18 scoped products, 12 visible products, 44
  fresh offers and four retailers. Only product `37`, Applied Nutrition BCAA
  Amino Hydrate 450g, had fresh offers from multiple retailers. The unchanged
  `3 / 2 / 8` Hydration gate therefore still fails on multi-retailer depth; the
  existing page remains the only canonical and continues to fail closed rather
  than creating `/electrolytes`.
- Magnesium Glycinate reviewed 20 magnesium-named products. Five passed the
  exact glycinate/bisglycinate boundary without a conflicting magnesium form or
  blend; three were visible, with three fresh offers from three retailers and
  zero multi-retailer products. The unchanged `3 / 2 / 20` gate failed.
- Multivitamins reviewed 18 explicit multivitamin products. Sixteen were
  visible with 18 fresh offers across four retailers; products `380` and `381`
  had fresh offers from both 6 Pack Supplements and Whey Okay. Two visible
  products had verified value metrics. The unchanged gate still failed at two
  rather than three multi-retailer products and 18 rather than 20 fresh offers.
- Ashwagandha reviewed nine named products and excluded the Shilajit blend.
  Eight passed the identity boundary; six were visible with seven fresh offers
  across three retailers. Only product `402`, BioTech USA Ashwagandha 60 Caps,
  had fresh multi-retailer coverage, so the unchanged gate failed.
- Creatine Monohydrate remains consolidated into `/creatine`. The established
  canonical already compares creatine products, delivered prices and verified
  cost per 5 g, and includes explicit monohydrate products. A second route would
  duplicate the same products and intent without distinct decision value.
- A follow-up read-only mapping audit found no dormant third Multivitamins
  comparison to revive: only products `380` and `381` have mappings at two
  retailers; every other candidate has exactly one retailer mapping. The next
  bounded task is therefore exact overlap discovery against existing approved
  retailer sources, not a page, a relaxed gate or another import mechanism.
- A fresh 341-product / 997-variant Discount Supplements snapshot then found
  three bounded overlap candidates. Product `824`, Strom Sports MultiMAX, is an
  exact 180-tablet match to Discount external product `7467845877956`, variant
  `42518690463940`, in stock at GBP 27.95; current Jon's and Discount evidence
  agrees with the manufacturer's 180-tablet / 90-serving identity. Product
  `816`, TBJP The One, is the same formula, but canonical format `tablet` is
  wrong: the manufacturer describes capsules and Discount external product
  `15002692616570`, variant `55157496185210`, identifies 60 capsules in stock at
  GBP 11.99. It requires an owner-reviewed metadata and variant correction
  before mapping. Product `1042`, Applied Nutrition Multi-Vitamin Complex,
  similarly says 90 tablets locally while the manufacturer and Discount
  external product `4670592974895`, variant `54864037708154`, identify 90
  capsules. It remains a separate correction rather than being silently linked.
- Applying only the exact Strom mapping and the reviewed TBJP correction/mapping
  would raise the current Multivitamins gate from two to four multi-retailer
  products and from 18 to 20 fresh offers, subject to a fresh post-apply audit.
  These findings are planning evidence, not production-write authority.
- All audits were read-only and performed zero catalogue, mapping, offer or
  analytics writes. SEO-13 remains `IN PROGRESS` with four live candidates and
  six explicit deferred outcomes.

### 11 August 2026 — SEO-13 Protein Bars gate rechecked and remains deferred

- A fresh read-only production audit reviewed all 52 active, unmerged products
  in the exact `Protein Bars` category, 183 canonical variant rows and 172
  mapping/offer rows. It performed zero catalogue, mapping, offer or analytics
  writes.
- The unchanged safe boundary required an explicit bar, wafer or flapjack
  canonical identity; `bar` or `snack` format; a known product-consistent pack
  count across every concrete active variant; and an in-stock, positive-price,
  mapped offer checked within 24 hours. Jams, sauces, spreads, cookies,
  milkshakes, pancake mix, liquid egg white and other non-bar foods remained
  outside this category-specific comparison even though they are allowed in
  the wider catalogue.
- Twelve products passed the identity, format and pack boundary. Nine were
  visible with 46 fresh offers across 6 Pack Supplements, Whey Okay and Jon's
  Supplements. Single products and boxes remained separate; Warrior Crunch
  and 6Pak Protein Wafer were excluded because their current families still
  mix pack counts `1` and `12`.
- Zero eligible products had fresh offers from multiple retailers. The
  unchanged `3 / 2 / 20` index gate therefore failed on comparable retailer
  overlap even though fresh-offer volume passed. No `/protein-bars` route,
  sitemap entry or metadata was created, and the gate was not weakened.
- Protein Bars remains deferred until at least three exact same-pack products
  have fresh multi-retailer coverage. Electrolytes is the next fixed-order
  candidate and must be rechecked through the existing `/hydration` canonical
  rather than through a duplicate route.

### 11 August 2026 — SEO-13 Mass Gainer live verification

- The owner explicitly approved changing only products `128` and `132` from
  `Health Supplements` / null format to `Mass Gainer` / `powder`. Production
  migration `20260811030000_correct_reviewed_mass_gainer_metadata` passed an
  all-or-nothing rollback rehearsal and then applied successfully. Product,
  variant, mapping, offer and price-history row counts remained exactly
  `1112 / 2641 / 2522 / 2522 / 2673`; no price, stock, URL, identity or history
  row changed.
- A fresh read-only post-correction audit found nine scoped products, eight
  visible products, 50 offers checked within 24 hours and three retailers.
  Products `128`, `132` and `403` had fresh multi-retailer coverage, so the
  unchanged `3 / 2 / 20` gate passed.
- Added `/mass-gainer` through the existing shared category comparison
  normalizer, with the exact reviewed category-and-powder boundary, a strict
  24-hour page freshness rule, dynamic indexability, known delivered prices,
  verified-only value metrics, consent-aware category analytics and
  CollectionPage, ItemList and BreadcrumbList structured data. Added one
  sitemap entry and bounded links from the homepage and Whey Protein page.
- Forty-two focused migration, selector, comparison and transparency tests
  passed. TypeScript passed. ESLint reported zero errors and only ten existing
  unrelated warnings. The Next.js 16.2.9 production build passed with the
  system certificate store and emitted `/mass-gainer` with one-hour
  revalidation. Its generated HTML contained `index, follow`, the exact
  canonical, eight visible product cards, 50 fresh offers, three retailers,
  three multi-retailer products, all three structured-data types and the
  `mass_gainer_comparison` analytics marker.
- Commit `ed585c1` was pushed to `main`. Public `/mass-gainer` returned HTTP
  200 with `index, follow`, the exact canonical, eight visible product cards,
  50 fresh offers, three retailers and three multi-retailer products. It
  rendered CollectionPage, ItemList and BreadcrumbList data, contained the
  consent-aware `mass_gainer_comparison` analytics marker, and appeared exactly
  once in the public sitemap. Mass Gainer is `LIVE VERIFIED`; SEO-13 remains
  `IN PROGRESS` with four of ten controlled candidates live verified.

### 11 August 2026 — SEO-13 Mass Gainer gate rechecked and remains deferred

- A fresh read-only production audit reused the recorded safe boundary: active,
  unmerged products in the exact `Mass Gainer` category with canonical
  `product_format = powder`, plus offers checked within the shared 24-hour SEO
  gate window. It performed zero catalogue, offer or analytics writes.
- Seven canonical products remained in scope. Six had current offers: 30 fresh
  offers across 6 Pack Supplements, GYM HIGH and Whey Okay. Only product `403`,
  `GYM HIGH Mass Gainer 2100g`, had fresh offers from multiple retailers.
- The 20-offer and 2-retailer parts of the unchanged gate passed, but the
  requirement for three products with fresh multi-retailer coverage still
  failed at one. No `/mass-gainer` page, sitemap entry or metadata was created,
  and the gate was not weakened.
- The audit identified two bounded catalogue-metadata candidates rather than a
  new page mechanism. Products `128` (`7Nutrition Bodybuilder 1.5kg`) and `132`
  (`Applied Nutrition Critical Mass Lean Mass Gainz 2.4kg`) already have fresh
  mapped offers from both Whey Okay and 6 Pack Supplements, and every reviewed
  non-default variant is explicitly a powder with a verified 1,500 g or 2,400 g
  size. Both canonical products are still labelled `Health Supplements` with a
  null product format. Any correction to `Mass Gainer` / `powder` remains a
  separate exact owner-reviewed catalogue write; it was not inferred or
  applied by this SEO audit.
- SEO-13 remains `IN PROGRESS`; Mass Gainer remains the next fixed-order
  candidate and must be rechecked after any guarded catalogue correction.

### 4 August 2026 — SEO-13 Vegan Protein live verification

- The owner-approved refresh reused guarded existing-offer mechanisms for 586
  Whey Okay offers, 66 GYM HIGH offers and the exact Dolphin offer `2490`.
  Dolphin now has a protected daily refresh for that one manifest-bound offer.
- A GYM HIGH postcondition check exposed that unchanged standard-import rows
  did not advance freshness. Commit `4e34fd2` corrected the existing scheduled
  workflow to convert unchanged rows into verified-no-change plans. The
  protected apply executed exactly 66 plans and the postflight found zero stale
  rows, zero creates and zero price, shipping, stock or URL changes.
- The final read-only production audit passed the unchanged gate with 32 fresh
  offers from four retailers and three products with fresh multi-retailer
  coverage: products `70`, `71` and `390`. No product, variant, mapping or offer
  was created by this remediation.
- Commit `84f08af` added `/vegan-protein` through the existing shared
  comparison normalizer with a page-specific 24-hour freshness predicate. The
  global 24-day availability buffer was not changed. Focused tests, TypeScript,
  lint with only ten pre-existing warnings, the production build and Project
  Guardian all passed.
- The public page returned HTTP 200 with `index, follow`, the exact canonical,
  7 visible products, 32 fresh offers, 4 retailers and 3 multi-retailer
  products. It had no degraded-data state and rendered CollectionPage,
  ItemList and BreadcrumbList structured data. The live sitemap contained
  `/vegan-protein` exactly once.
- Vegan Protein is `LIVE VERIFIED`. SEO-13 remains `IN PROGRESS` with three of
  ten controlled pages live; Mass Gainer is the next fixed-order candidate and
  retains its recorded coverage blocker until the unchanged gate passes.

### 1 August 2026 — SEO-13 page 3 Whey Isolate live verification

- The post-remediation read-only production gate reviewed the unchanged safe
  boundary: exact `Whey Protein` category plus explicit isolate, ISO or WPI
  canonical identity, excluding explicit blends, beef and collagen proteins.
  Sixteen products remained in scope with 78 fresh offers from four retailers;
  three products had fresh offers from multiple retailers. The unchanged
  3-product / 2-retailer / 20-offer gate passed.
- Commit `16bcaf6` added `/whey-isolate` through the existing shared category
  comparison normalizer and indexability gate. No product, variant, mapping,
  offer or retailer identity was created or changed by the page implementation.
- Local evidence passed: 26 focused tests, TypeScript, lint with only the four
  pre-existing Six Pack warnings, production build and Project Guardian. The
  build emitted the `/whey-isolate` route with the existing one-hour revalidation
  policy.
- Vercel reported the deployment successful. Live `/whey-isolate` returned HTTP
  200 with the exact canonical, `index, follow`, visible 16-product / 78-offer /
  4-retailer / 3-multi-retailer coverage, no degraded-data message, and
  CollectionPage, ItemList and BreadcrumbList structured data. The live sitemap
  contained `/whey-isolate` exactly once.
- SEO-13 remains `IN PROGRESS`: two of ten controlled pages are now live
  verified. Vegan Protein is the next fixed-order candidate and retains its
  existing coverage blocker until the same gate passes.

### 1 August 2026 — Fit House source-removal remediation applied

- The public product, search and suggestion paths now share one fail-closed
  24-hour current-offer rule. Missing, invalid, future-dated and older offers
  are excluded from public price and retailer availability instead of relying
  only on `in_stock=true`.
- The Fit House refresh now preserves all 286 approved mappings when a variant
  disappears from a healthy, complete Shopify snapshot. Missing identities are
  represented only as unavailable source evidence; product identity, mapping,
  URL and historical records are not deleted or guessed. The policy blocks if
  more than 28 approved identities or more than 10% of the approved scope is
  absent.
- Owner approval bound the exceptional 18 new out-of-stock transitions to
  reviewed manifest SHA-256
  `bf88cae84484b26f638ed10fd1073f39dc48aa464a0b5deae794840b99e2f28f`
  and source fingerprint
  `e3f72cc6e2cc54880ab6c8bd11612a984dbe1a4a4b60a9774810e2c87f94e680`.
  Any row, price, stock, identity or source-fingerprint drift failed closed.
- The protected production dry-run passed for all 286 offers. The approved
  apply registered parent plan `87d7e61f-34a8-41ea-bcaf-e70bccf091d0`
  and applied all six validator/approver/executor children. It updated 16
  prices/delivered totals, 20 stock states and 286 check timestamps, adding 16
  price-history rows. Product, variant, mapping and offer row-count deltas were
  all zero; no recovery call was required.
- The mandatory post-apply production dry-run passed with 286
  `VERIFY_NO_CHANGE` rows, zero price, stock and history deltas, and no reviewed
  override required. The Fit House blocker closed and the subsequent Whey
  Isolate gate passed; SEO-13 remains `IN PROGRESS`.
- Commit `9eabbac` deployed successfully through Vercel. The live affected
  product and exact search both returned HTTP 200 without Fit House or the stale
  £40.98 delivered price, confirming that unavailable source identities no
  longer leak into public price or retailer availability.

### 1 August 2026 — SEO-13 coverage-remediation checkpoint

- A read-only mapping audit rechecked the safe Protein Bars boundary. Eleven
  products had a stable explicit bar/wafer/flapjack identity and one consistent
  pack count, but only one product was mapped to two retailers and none had
  fresh offers from two retailers.
- The sole mapped overlap candidate was Battle Snacks Battle Bites Protein Bar
  62g. Its 6 Pack offers were fresh; its legacy Whey Okay offer was stale. The
  existing guarded EKM reader fetched a fresh 1,680-row Whey Okay feed and found
  all nine single-bar and all nine box-of-12 Battle Bites variants out of stock.
  The stale offer was not revived, pack identities were not mixed and no write
  was attempted.
- Whey Isolate remains the nearest deferred coverage gate: 16 scoped products,
  77 fresh offers and two products with fresh multi-retailer coverage. Four
  products already have mappings at more retailers than their current fresh
  coverage, so existing refresh mechanisms were checked before considering any
  new integration.
- Scheduled Fit House run `30686341802` passed its contracts but failed closed
  in the full approved-offer classifier. A local production dry-run through the
  same mechanism reproduced `IDENTITY_DRIFT` at offer `986`, mapping `1172`,
  canonical product `68` (`7Nutrition Whey Isolate 90 1kg`). It attempted and
  completed zero database, business or control writes.
- The approved Fit House source product `8147819069680` is absent from the
  current 206-product Shopify source and its previous public handle returns
  404. The whole 286-offer refresh correctly remains blocked rather than
  treating disappearance as proof of out-of-stock state.
- The next safe action is an owner-reviewed disposition of that missing source
  identity through the existing guarded manifest process, followed by a
  protected dry-run. SEO-13 remains `IN PROGRESS`; no deferred page gate changed
  and no production or catalogue write was authorised by this audit.

### 1 August 2026 — SEO-13 page 10 Creatine Monohydrate gate deferred

- A read-only production audit reviewed all 58 active, unmerged products in the
  exact Creatine category. Eighteen names explicitly identified monohydrate or
  Creapure; the final single-form boundary excluded the `Creatine Monohydrate +
  Taurine` blend, leaving 17 eligible products. No catalogue or production data
  was changed.
- Twelve eligible products had 25 fresh offers across five retailers, and
  three had fresh offers from multiple retailers. The coverage threshold was
  met without broadening the identity rule.
- The distinct-value gate failed. The public `/creatine` page returned HTTP
  200 with its exact canonical, already included monohydrate products, compared
  retailer availability and exposed the verified cost-per-5-g decision metric.
  A separate `/creatine-monohydrate` route would reuse the same products,
  offers and decision data while competing with the established canonical.
- No duplicate route, sitemap entry or metadata was created. Creatine
  Monohydrate remains consolidated into `/creatine`. All ten candidate gates
  have now been reviewed; SEO-13 remains `IN PROGRESS` because only page 1 is
  live verified and the other nine candidates have recorded blockers.

### 1 August 2026 — SEO-13 page 9 Ashwagandha gate deferred

- A read-only production audit reviewed nine active, unmerged products with an
  explicit Ashwagandha identity, then checked canonical names, current retailer
  labels and the shared 24-hour offer window. The final boundary excluded the
  `Gold Shilajit + Ashwagandha` blend rather than treating it as a comparable
  single-ingredient product. No catalogue or production data was changed.
- Eight products passed the identity boundary. Seven had a fresh offer, giving
  eight fresh offers across three retailers. Only one product had fresh offers
  from multiple retailers.
- Canonical and current retailer labels agreed for the included products, but
  the page failed the existing minimums of 20 fresh offers and three
  multi-retailer products.
- No `/ashwagandha` page, sitemap entry, metadata or unsupported health content
  was created. Ashwagandha is deferred until retailer depth improves. Creatine
  Monohydrate becomes the next candidate while SEO-13 remains `IN PROGRESS`.

### 1 August 2026 — SEO-13 page 8 Multivitamins gate deferred

- A read-only production audit reviewed 18 active, unmerged products with an
  explicit multivitamin identity, plus category, current offers, retailer
  labels, unit counts and verified serving/value fields. A multi-mineral-only
  product was excluded from the final boundary. No data was changed.
- Six products had eight fresh offers across three retailers. Two products had
  multi-retailer coverage, below the existing minimum of three, and the total
  fresh-offer count was below 20.
- None of the six visible products had the verified serving or unit-pricing
  state required to display a trustworthy value metric. Products with verified
  value fields had no current offer.
- The taxonomy, coverage and value-data gate therefore failed. No
  `/multivitamins` page, sitemap entry, metadata or production change was
  created, and missing values were not inferred from product names.
- Multivitamins is deferred until current coverage and verified value data
  improve. Ashwagandha becomes the next candidate while SEO-13 remains
  `IN PROGRESS`.

### 1 August 2026 — SEO-13 page 7 Magnesium Glycinate gate deferred

- A read-only production audit reviewed all 19 active, unmerged products with
  magnesium in the canonical name, then checked exact glycinate/bisglycinate
  wording, conflicting forms or blends, fresh offers and retailer labels. It
  performed no catalogue or production write.
- Four products passed the form-specific identity boundary. No retailer-only
  glycinate label pulled a different canonical product into scope, and no
  included current label conflicted with the canonical form.
- Only two products had a fresh offer, one each from Jon's Supplements and
  6 Pack Supplements: two fresh offers total and zero multi-retailer products.
  The existing index gate failed on both offer volume and retailer overlap.
- No `/magnesium-glycinate` page, sitemap entry, metadata or production change
  was created, and the form or coverage gate was not weakened. Multivitamins
  becomes the next candidate while SEO-13 remains `IN PROGRESS`.

### 1 August 2026 — SEO-13 page 6 Electrolytes gate deferred and local hardening

- A read-only production audit applied the existing Hydration/Electrolytes
  inclusion rule to active, unmerged products and the shared 24-hour offer
  window. It found 18 scoped products, 12 visible products, 47 fresh offers and
  four retailers, but only one product with fresh offers from multiple
  retailers. No catalogue or production data was changed.
- A separate `/electrolytes` route would duplicate the existing `/hydration`
  canonical, whose title, copy and product scope already target hydration and
  electrolyte intent. No duplicate URL or sitemap entry was created.
- The existing 3-product / 2-retailer / 8-offer Hydration index gate failed on
  multi-retailer depth. The page was incorrectly hard-coded to `index, follow`
  despite explaining that gate publicly.
- Reused the existing comparison loader and gate to make Hydration metadata
  fail closed dynamically. The cached loader is shared by metadata and page
  rendering; no second query mechanism was created. Added the missing
  CollectionPage node and consent-aware category analytics while retaining the
  existing ItemList, BreadcrumbList, canonical and visible limitations.
- Sixty-seven focused comparison, transparency, sitemap and Guardian tests
  passed. TypeScript passed; ESLint had zero errors and only the four existing
  Six Pack warnings. The Next.js 16.2.9 production build passed and its static
  Hydration HTML contained the exact canonical, `noindex, follow`,
  CollectionPage JSON-LD and the consent-aware analytics source.
- Hardening commit `2d42df6` was pushed to `main`; hosted Project Guardian run
  `30692805345` passed. Public `/hydration` returned `200`, its exact canonical,
  `noindex, follow`, the consent-aware analytics source and one JSON-LD graph
  containing CollectionPage, ItemList and BreadcrumbList. Schema.org Validator
  fetched the live URL and reported zero issues across 19 parsed nodes.
- Electrolytes is deferred until the shared multi-retailer gate recovers. The
  next candidate is Magnesium Glycinate; SEO-13 remains the single
  `IN PROGRESS` implementation.

### 1 August 2026 — SEO-13 page 5 Mass Gainer gate deferred

- A read-only production audit reviewed the exact `Mass Gainer` category,
  explicit gainer identities, product format, fresh offers and the latest 1,000
  internal `search_results` events. No catalogue, analytics or production data
  was changed.
- Internal demand evidence was present: 31 matching events included direct
  `mass gainer` searches, a specific product query and goal-mapped `muscle
  gain` searches. This is recorded as on-site intent evidence, not substituted
  for the still-blocked Search Console baseline.
- Seven products passed the explicit powder identity boundary. Three had
  current offers: 18 fresh offers across two retailers, with only one product
  covered by multiple retailers.
- Both the 3-product multi-retailer threshold and the 20-fresh-offer threshold
  failed. No `/mass-gainer` page, sitemap entry, metadata or production change
  was created, and neither threshold was weakened.
- Mass Gainer is deferred until current coverage improves. Electrolytes becomes
  the next candidate gate, with an explicit requirement to review the existing
  `/hydration` canonical and avoid duplicate search intent.

### 1 August 2026 — SEO-13 page 4 Vegan Protein gate deferred

- A read-only production audit reviewed explicit vegan, plant, pea, rice and
  hemp protein identities across all active, unmerged products, then checked
  canonical category, format, variants, fresh offers and retailer labels. It
  made no catalogue or production write.
- The safe boundary requires an explicit plant/vegan protein powder identity,
  excludes bars and other food formats, and rejects animal-protein conflicts in
  canonical or retailer labels. All included current retailer labels agreed
  with the canonical plant/vegan identity.
- Eight products passed the identity boundary; six had 27 fresh offers across
  Whey Okay, 6 Pack Supplements and Jon's Supplements. Only one product had
  fresh offers from multiple retailers.
- The unchanged 3-product / 2-retailer / 20-offer gate failed on
  multi-retailer depth. No `/vegan-protein` page, sitemap entry, metadata or
  production change was created, and the gate was not weakened.
- Vegan Protein is deferred until current comparable retailer overlap reaches
  the existing threshold. Mass Gainer becomes the next candidate gate while
  SEO-13 remains the single `IN PROGRESS` implementation.

### 1 August 2026 — SEO-13 page 3 Whey Isolate gate deferred

- A read-only production audit reviewed all 94 active, unmerged products in
  the exact `Whey Protein` category, their fresh offers and the corresponding
  retailer labels. It also inspected explicit isolate names outside that
  category. No product, mapping, offer or production data was changed.
- The safe boundary requires the exact Whey Protein category plus an explicit
  isolate/ISO/WPI canonical identity, and excludes explicit blends, beef and
  collagen proteins. Retailer-only isolate wording cannot pull a canonical
  product into scope, and four isolate-labelled products assigned to `Health
  Supplements` remain excluded pending separate identity review.
- One explicit tri-blend was excluded. The final reviewed boundary contained
  16 visible products, 77 fresh offers and three retailers. Retailer labels for
  included fresh offers agreed with their canonical isolate identities.
- Only two included products had fresh offers from multiple retailers. The
  unchanged 3-product / 2-retailer / 20-offer index gate therefore failed on
  multi-retailer depth. No `/whey-isolate` page, sitemap entry, metadata or
  production change was created, and the gate was not weakened.
- Whey Isolate is deferred until current comparable retailer overlap reaches
  the existing threshold. Vegan Protein becomes the next candidate gate while
  SEO-13 remains the single `IN PROGRESS` implementation.

### 1 August 2026 — SEO-13 page 2 Protein Bars gate deferred

- A read-only production audit reviewed all 52 active, unmerged products in
  the exact `Protein Bars` category, including active variants, pack counts and
  offers checked within the shared 24-hour freshness window. It performed no
  product, variant, mapping, offer or production write.
- The unreviewed category boundary is unsafe: current entries include jams,
  sauces, nut butter, milkshakes, pancake mix, liquid egg white, cookies and
  other non-bar products. Current variants also expose single-versus-box pack
  conflicts, including one canonical product with simultaneous 1-bar and
  12-bar offers.
- The broad category had 28 products with 95 fresh offers and only two apparent
  multi-retailer products; both apparent comparisons were outside the safe bar
  boundary. Requiring an explicit bar/wafer/flapjack identity, one known and
  consistent pack count, active canonical state and a fresh mapped offer left
  10 products, 48 offers and three retailers, but zero products with offers
  from multiple retailers.
- The unchanged 3-product / 2-retailer / 20-offer index gate therefore failed
  on multi-retailer depth. No `/protein-bars` page, sitemap entry, metadata or
  production change was created, and the gate was not weakened.
- Protein Bars is deferred inside SEO-13 until canonical category cleanup and
  comparable pack-level retailer overlap are independently verified. Per the
  fixed rollout order, Whey Isolate becomes the next candidate gate while
  SEO-13 remains the single `IN PROGRESS` implementation.

### 1 August 2026 — SEO-13 page 1 Amino Acids / BCAA / EAA live verification

- A read-only production audit reviewed all 62 active, unmerged products in
  the exact `Amino Acids` category and inspected explicit amino-product names
  outside it for category conflicts. The public scope stays inside the
  reviewed category and requires the canonical name to identify amino acids,
  BCAA, EAA or a named amino-acid ingredient explicitly.
- Opaque blends, bundles, 5-HTP, NAC and glutathione products are excluded
  rather than inferred. Explicit products assigned to other categories are not
  pulled across category boundaries. No product identity, mapping, offer or
  production data was changed.
- Added canonical `/amino-acids` through the existing
  `app/lib/categoryComparison.ts` mechanism with the shared 24-hour freshness,
  mapped-offer validation, known-delivery ranking, verified value metrics,
  coverage-first ordering and fail-closed index gate. No second comparison or
  catalogue system was created.
- The page includes canonical metadata, conditional `index`/`noindex`, one
  CollectionPage/ItemList/BreadcrumbList JSON-LD block, consent-aware category
  analytics, visible inclusion and limitation rules, one sitemap entry and
  crawlable links from the homepage, Whey Protein, Pre Workout, Hydration and
  Creatine pages. It makes no effectiveness or suitability claims.
- Nine focused page tests passed. ESLint completed with zero errors and four
  pre-existing warnings in `scripts/six-pack-large-family-bootstrap.js`;
  TypeScript, `git diff --check`, Project Guardian and the Next.js 16.2.9
  production build passed. The broad historical suite recorded 1,139 passes,
  33 skips and four unrelated baseline/environment failures: three unavailable
  Docker integration runs and one existing migration-count expectation of 68
  against the repository's current 70 migrations.
- Implementation commit `6a11f38` was pushed to `main`. Hosted Project Guardian
  run `30692047673` passed for that commit. The public page returned `200`, its
  exact canonical URL and `index, follow`, with 31 visible products, 104 fresh
  offers from three retailers and three products with current multi-retailer
  coverage, meeting the unchanged 3-product / 2-retailer / 20-offer gate.
- Public JSON-LD contained one CollectionPage, one 31-item ItemList and one
  BreadcrumbList. All 31 product URLs were unique and the reviewed exclusions
  were absent. Schema.org Validator fetched the live URL and reported zero
  errors and zero warnings across 38 parsed nodes.
- The public homepage and four priority comparison pages linked to the route;
  the public sitemap contained its canonical URL exactly once. Search Console
  URL inspection remains unrecorded under the existing SEO-07 authentication
  blocker and is not represented as successful evidence.
- Separate scheduled Retailer Dry Run `30692057395` failed closed in the
  read-only Discount Supplements classification step. It is recorded as an
  operational source follow-up, not as a successful run and not as authority
  for catalogue or production writes; current live page evidence remained
  independently valid.
- SEO-13 remains `IN PROGRESS`: one of ten pages is live verified. Protein Bars
  is the next candidate and must pass its own product/box identity and current
  coverage gate before any implementation begins.

### 1 August 2026 — SEO-10 local implementation

- Added canonical, indexable `/how-we-compare` and `/data-freshness` static
  Server Components. They use the existing Next.js metadata and sitemap
  mechanisms; no second pricing, freshness, catalogue or data-fetching system
  was created.
- `/how-we-compare` explains the implemented delivered-total calculation,
  unknown-delivery handling, canonical product/variant identity, coverage-first
  ordering, verified unit and nutrition metrics, price-history treatment,
  retailer sources and limitations. It explicitly avoids effectiveness,
  formulation, safety and whole-market claims.
- `/data-freshness` binds its visible 24-hour rule to the existing
  `CREATINE_LAUNCH_THRESHOLDS.maximumOfferAgeHours` constant. It distinguishes
  current comparison-page eligibility from other site surfaces, explains
  timestamps, guarded retailer updates, stale-offer exclusion, fail-closed
  `noindex`, price-history gaps and checkout verification without claiming one
  sitewide refresh schedule.
- Both pages publish WebPage and BreadcrumbList JSON-LD without invented
  Product, Dataset or FAQ entities. Each canonical URL appears once in the
  sitemap without a fabricated `lastModified` value.
- Added one shared crawlable link component and reused it on the homepage, Whey
  Protein, Pre Workout, Creatine and Hydration pages. The homepage footer and
  About navigation also expose both routes.
- `node --test scripts/comparison-transparency-pages.test.js scripts/pre-workout-page.test.js scripts/whey-protein-page.test.js scripts/creatine-page.test.js scripts/hydration-page.test.js scripts/sitemap-freshness.test.js scripts/homepage-statistics.test.js scripts/home-navigation-ux.test.js`:
  88 passed, 0 failed.
- Targeted ESLint, TypeScript, `git diff --check` and the Next.js 16.2.9
  production build passed. The build prerendered both routes as static content.
- Local production-server checks returned `200`, canonical `index, follow` and
  JSON-LD for both pages. Homepage links were present and the local sitemap
  contained each canonical URL exactly once.
- SEO-10 remains `CODE COMPLETE`; deployment, public HTML, public sitemap/link
  and external structured-data checks remain required before completion.

### 1 August 2026 — SEO-10 live verification

- Commit `eaa09e2` was pushed to `main`; Vercel reported the deployment
  successful. Hosted Project Guardian run `30690024522` also passed for that
  exact commit.
- Public `/how-we-compare` and `/data-freshness` both returned `200`,
  `index, follow` and their exact canonical URLs. Initial HTML contained each
  page's direct answer and the implemented methodology/freshness rules.
- The homepage, Whey Protein, Pre Workout, Creatine and Hydration public pages
  each exposed crawlable links to both support pages. The public sitemap
  contained each canonical support URL exactly once.
- Each public page emitted one JSON-LD block containing WebPage and a
  two-position BreadcrumbList. Both blocks parsed successfully and contained
  no Product, Dataset or FAQPage entity.
- Schema.org Validator fetched both public URLs. All seven parsed result nodes
  per page reported zero errors and zero warnings.
- Search Console URL inspection remains unrecorded because the authenticated
  report/export blocker documented under SEO-07 still applies; this is not
  represented as a successful inspection.
- SEO-10 is `LIVE VERIFIED`. The next executable implementation is declared in
  the current active-task section above.

### 1 August 2026 — SEO-09 local implementation

- Added canonical `/pre-workout` as a Server Component through the existing
  `app/lib/categoryComparison.ts` decision-page core; no second search,
  catalogue or comparison engine was created.
- The reviewed scope requires an active, unmerged product in the exact
  `Pre Workout` category and excludes explicit multi-product bundles. It does
  not infer caffeine, stimulant status, ingredient suitability, effectiveness
  or formulation quality from product names.
- Reused the existing 24-hour offer freshness rule, mapped-offer validation,
  known-delivery ranking, verified unit-value calculations, coverage-first
  ordering and fail-closed indexing gate from SEO-08.
- Added canonical metadata, conditional `index`/`noindex`, CollectionPage,
  ItemList and BreadcrumbList JSON-LD, consent-aware category analytics, one
  sitemap entry and prominent links from the homepage, Whey Protein, Creatine
  and Hydration pages.
- A read-only catalogue audit before implementation found 111 active exact-
  category products, 339 positive-price in-stock offers, 13 products with at
  least two retailers and seven retailers before the 24-hour freshness rule.
- The production-shaped local build correctly applied that freshness rule and
  rendered 32 products, 135 fresh offers and two fresh retailers. Only one
  product currently had fresh offers from multiple retailers, below the
  three-product index gate, so the page correctly emitted `noindex, follow`.
  The 32 visible product cards matched 32 ItemList entries, the explicit bundle
  was absent, the homepage link was present and sitemap occurrence was exactly
  one.
- `node --test scripts/pre-workout-page.test.js scripts/whey-protein-page.test.js scripts/sitemap-freshness.test.js scripts/homepage-server-rendering.test.js scripts/creatine-page.test.js scripts/hydration-page.test.js`:
  66 passed, 0 failed.
- Targeted ESLint, TypeScript, `git diff --check`, the Next.js 16.2.9
  production build and the local production-server HTML checks passed.
- At this local checkpoint SEO-09 was `CODE COMPLETE`, not `LIVE VERIFIED`.
  Deployment, public checks and recovery of the existing quality gate to at
  least three multi-retailer products across at least two retailers and 20
  fresh offers were still required; the SEO implementation did not receive
  authority to change retailer data or weaken the gate.

### 1 August 2026 — SEO-09 live verification

- Implementation commit `e592fd1` launched the controlled page. Commit
  `77056cb` produced the live verified artefact after current retailer checks;
  Vercel reported the deployment successful.
- Existing Whey Okay automation first failed closed on six reviewed family-
  variant binding changes and then on the frozen registration hash. Runs
  `30688188811`, `30688432013` and `30688663746` stopped before catalogue
  mutation; the registration failure recorded zero control and business writes.
- The six bindings were reconciled to already-approved canonical variants in
  commit `81e8f5a`. A read-only audit then matched all 586 manifest rows with
  zero binding mismatches. The narrow, reversible manifest-guard migration was
  rehearsed and applied first on staging and then production; product, variant,
  mapping, offer and price-history row counts did not change. Stable migration
  ledgers are recorded by commits `fe3f88c` and `8d46b90`.
- Hosted production run `30688986753` passed preflight, apply and a fresh-source
  idempotency check. Its signed artefact matched 586/586 approved offers across
  12 guarded batches, with zero missing rows and 586 `VERIFY_NO_CHANGE`
  classifications. Product, variant, mapping, offer and price-history counts
  changed by zero; prices, shipping, totals, stock and URLs changed by zero;
  only 586 `last_checked_at` values were refreshed. Thirty-one observed
  shipping differences remained report-only with zero mutations, and 1,094
  discovery rows remained outside the approved manifest.
- The public `/pre-workout` response returned `200`, canonical
  `https://www.supplementscout.co.uk/pre-workout` and `index, follow`. Visible
  coverage was 60 products and 269 recently checked offers from three
  retailers, including five products with current offers from multiple
  retailers, exceeding the unchanged 3-product / 2-retailer / 20-offer gate.
- Public JSON-LD contained one CollectionPage, one 60-item ItemList and one
  BreadcrumbList. All 60 positions and canonical product URLs were valid and
  unique, with no bundle product. Schema.org Validator fetched the live URL and
  reported zero errors and zero warnings across all parsed nodes.
- The public homepage linked to `/pre-workout`, and the public sitemap contained
  the canonical URL exactly once. Eleven focused page tests, targeted ESLint,
  TypeScript and `git diff --check` passed for the final artefact.
- Search Console URL inspection remains unrecorded because the authenticated
  report/export blocker documented under SEO-07 still applies; this is not
  represented as a successful inspection.
- SEO-09 is `LIVE VERIFIED`. The next executable implementation is declared in
  the current active-task section above.

### 1 August 2026 — automatic project guardian

- Added one read-only validator for the Operating Plan, this SEO ledger, the
  agent model and the WheyWise review cadence.
- Added fail-closed checks for duplicate IDs, unsupported statuses, multiple
  `IN PROGRESS` tasks, disagreement about the next task and completion without
  evidence.
- Weekly GSC/GA4 and monthly WheyWise age checks are reminders rather than job
  failures, preventing routine missing evidence from producing repeated false
  failure notifications.
- Added a read-only GitHub workflow for relevant pushes/pull requests, Monday
  schedule and manual execution. It receives no secrets and has no production
  path.
- Initial local result: `PASS`; 19 SEO tasks checked; next task `SEO-09`; no
  task in progress; the expected SEO-07 measurement reminder remains visible.
- Seven focused tests passed, including multiple-active-task, plan disagreement,
  unsupported completion, stale-reminder and read-only-boundary cases.
- Independent verification returned `PASS` with no material findings: the
  validator, seven tests, read-only boundary and workflow permissions were
  checked separately.
- Implementation commit `5ee8dd6` was pushed to `main`. GitHub Actions run
  `30687118501` completed successfully for that exact commit, proving the
  automatic push trigger and hosted read-only check work.

### 29 July 2026 — SEO-00 and SEO-01 local implementation

- Added this controlled SEO execution ledger.
- Bound the ledger and completion rules into the current Operating Plan
  checkpoint.
- Added deterministic, ordered pagination to the active-product sitemap query.
- A page-query error fails closed and cannot publish a silently partial product
  list.
- Added regression coverage for the Supabase 1,000-row boundary.
- Updated the existing homepage-to-Creatine discovery test to match the current
  configuration-driven links; the public link contract itself was unchanged.
- `node --test scripts/sitemap-freshness.test.js scripts/creatine-page.test.js scripts/hydration-page.test.js`:
  40 passed, 0 failed.
- Targeted ESLint: passed.
- Next.js 16.2.9 production build and TypeScript: passed.
- State remains `CODE COMPLETE`/`IN PROGRESS` until commit, deployment and live
  sitemap count/duplicate verification are complete.

### 29 July 2026 — SEO-00 and SEO-01 live verification

- Commit `ebbf0f4` was pushed to `main`.
- Public `https://www.supplementscout.co.uk/sitemap.xml` changed from 1,011
  total URLs / 1,000 product URLs to 1,122 total URLs / 1,111 product URLs.
- All 1,122 public sitemap locations were unique.
- SEO-00 and SEO-01 are `LIVE VERIFIED`.

### 29 July 2026 — SEO-02A local implementation

- Removed the fabricated shared `2026-07-08` modification date.
- Product modification time now uses the newest valid value from canonical
  product creation and all mapped offer checks.
- Static and landing URLs omit `lastModified` until a truthful modification
  source is implemented; an omitted value is preferable to a false value.
- The paginated production-shaped query returned 1,000 products and 2,254
  related offers on its first page in approximately 727 ms during the read-only
  design check.
- SEO tests: 42 passed, 0 failed.
- Targeted ESLint, TypeScript and Next.js production build: passed.
- Local implementation reached `CODE COMPLETE`; live verification is recorded
  separately below.

### 29 July 2026 — SEO-02A deployment pending

- Commit `bb71196` was pushed to `main`.
- Repeated cache-bypassed public checks continued to return 1,122 unique URLs
  but still showed the previous shared `2026-07-08` date on every URL.
- The remote `main` ref was independently confirmed at `bb71196`.
- No live-completion claim is made. SEO-02A is `CODE COMPLETE` until the Vercel
  production alias serves the commit and the XML timestamp distribution is
  verified.

### 29 July 2026 — SEO-02A live verification

- The production alias now serves the truthful timestamp implementation.
- Public sitemap remained at 1,122 unique URLs and 1,111 product URLs.
- All 1,111 product URLs had evidence-backed `lastmod` values with 369 distinct
  timestamps; the newest observed timestamp was `2026-07-29T15:47:16.811Z`.
- All 11 static/landing URLs correctly omitted `lastmod` rather than publishing
  the previous fabricated shared date.
- SEO-02A is `LIVE VERIFIED`.

### 29 July 2026 — SEO-03 local implementation

- Added one shared reviewed relevance gate inside the existing
  `app/lib/products.ts` landing-product path; no second search service or
  category engine was created.
- Magnesium accepts explicit Magnesium, ZMA, ZMB and ZMPro identities.
- Glucosamine requires explicit Glucosamine identity.
- Vitamin D accepts explicit Vitamin D, D2 or D3 identity.
- Omega 3 accepts explicit Omega 3, fish oil, cod liver oil, krill oil and
  flaxseed oil identity while excluding evening primrose, starflower and
  pet/cat/dog products.
- Vitamins uses explicit vitamin/mineral identity and rejects products whose
  primary identity is Glucosamine, Omega, collagen, protein, amino acid,
  pre-workout, creatine, hydration or another reviewed category.
- Source queries were narrowed so rejected collagen, joint-care, starflower and
  evening-primrose candidates are not fetched unnecessarily.
- Current production-shaped qualifying counts were: Glucosamine 18, Magnesium
  23, Omega 3 22, Vitamin D 24 and Vitamins 115.
- Regression fixtures include the incorrect products observed in public search
  results and valid edge cases such as ZMA, D3 + K2 and flaxseed oil.
- Combined category/search/pricing and SEO route suites passed 128 tests with
  zero failures. The final focused suite passed 38 tests with zero failures.
- Targeted ESLint, TypeScript and the Next.js production build passed.
- Implementation commit: `76be160`.
- Production verification after deployment confirmed HTTP 200 and the expected
  canonical URL on all five reviewed landing pages.
- Valid examples remained visible while every controlled leak was absent:
  Magnesium had no Chewable Multivitamins or Chromium Complex; Glucosamine had
  no Vitamin C or Omega 3 capsules; Omega 3 had no Starflower, Evening Primrose
  or pet products; Vitamin D had no plain Cod Liver Oil; Vitamins had no
  Glucosamine-with-Vitamin-C or Omega 3 capsules.
- SEO-03 is `LIVE VERIFIED`.

### 29 July 2026 — SEO-04 local implementation

- Added one shared category-pagination URL and metadata policy for Glucosamine,
  Magnesium, Omega 3, Vitamin D and Vitamins.
- Page one keeps the clean category path. Further pages use stable
  `?page=N` links with their own canonical URL and page-specific title.
- `?page=1`, invalid, leading-zero, duplicate and unsafe page values cannot
  create separate indexable copies. Requests beyond the available range
  redirect to the last real page.
- Landing retrieval now walks every 1,000-row database batch before applying
  the reviewed relevance gate and slicing the requested 24-product page. This
  removes the previous future 1,000-row discovery ceiling.
- Every result is rendered in the initial server response through existing
  `ProductResultCard` anchors; no client-only load-more control was introduced.
- The production build, targeted ESLint and 95 category/pricing/search tests
  passed with zero failures.
- A local production-server check found five Vitamins pages containing 114
  distinct current products: 24 on pages 1–4 and 18 on page 5, with zero
  cross-page duplicates. Page 2 had its own canonical, page 1 exposed its link,
  and invalid/out-of-range requests redirected correctly.
- Implementation commit: `9f940a2`.
- Public verification confirmed five HTTP 200 Vitamins pages with correct
  canonicals and a continuous next-page link chain. They exposed 114 distinct
  current product URLs: 24 on pages 1–4 and 18 on page 5, with zero cross-page
  duplicates.
- `?page=1` and `?page=0` returned a 307 redirect to `/vitamins`; page 999
  redirected to the real last page, `/vitamins?page=5`.
- Glucosamine, Magnesium, Omega 3 and Vitamin D each currently fit on one page,
  expose respectively 18, 23, 22 and 18 distinct product URLs, and redirect an
  attempted page 2 to the clean category path.
- SEO-04 is `LIVE VERIFIED`.

### 29 July 2026 — SEO-05 local implementation

- Converted the homepage from one page-wide browser component into a Server
  Component. Search, navigation and mobile category expansion remain isolated
  interactive components.
- Active product count, retailer registry count, latest recorded offer check and
  active-product categories are now loaded on the server and included in the
  initial HTML.
- Each data source fails independently through `Promise.allSettled`; a missing
  freshness value cannot hide valid counts, and no failure is converted into a
  fabricated zero.
- Non-fetch database results use four separate one-hour Next.js caches. The
  homepage is statically generated and revalidated hourly rather than querying
  Supabase for every visitor.
- Category retrieval now walks every 1,000-row database page, removing the
  previous implicit category-discovery ceiling.
- The fallback contains an honest temporary-unavailability message and never a
  loading skeleton or zero-value placeholder.
- 34 focused homepage/category/sitemap tests, targeted ESLint, TypeScript and
  the full Next.js production build passed.
- A local production-server HTML check contained 1,111 active catalogue
  products, 9 retailers represented and the truthful latest recorded check
  `2026-07-29T15:47:16.811+00:00` (`29 Jul 2026`). It contained neither loading
  text, skeleton markup nor the fallback message.
- Commit `18d4f21` was pushed to `main`. The production alias continued to
  return the previous cached loading-skeleton HTML during the initial
  post-deployment checks, so live completion was deliberately withheld.
- A recorded pending-deployment checkpoint (`3ff40c7`) retriggered the connected
  deployment integration without changing application behaviour.
- Public HTML then returned HTTP 200 with 1,111 active catalogue products, 9 UK
  retailers represented and `<time
  dateTime="2026-07-29T15:47:16.811+00:00">29 Jul 2026</time>`.
- Loading text, skeleton markup and the fallback message were all absent from
  the initial response. The search input and mobile category expansion control
  remained present.
- SEO-05 is `LIVE VERIFIED`.

### 29 July 2026 — SEO-06 local implementation

- Added a visible, keyboard-accessible `SupplementScout / Product` breadcrumb
  to the public product template and a matching two-item `BreadcrumbList`.
- Added server-rendered native JSON-LD using the canonical product URL, visible
  neutral product summary, known brand and safe crawlable image URL.
- Product snippet eligibility is deliberately fail-closed. `Product` plus
  `AggregateOffer` is emitted only when all valid positive-price in-stock
  offers describe one canonical variant. Multi-variant and no-offer pages emit
  the valid breadcrumb only rather than an incomplete or misleading Product
  rich-result item.
- Aggregate prices use visible product prices, `GBP`, exact valid offer count
  and `InStock`. Delivered totals are not misrepresented as retailer shelf
  prices.
- The markup contains no `seller: SupplementScout`, reviews, ratings,
  price-valid-until date, shipping policy or other unsupported claims.
- JSON-LD serialization escapes `<`, unsafe image protocols are rejected,
  duplicate offer IDs are ignored and placeholder `Unknown brand` is omitted.
- The implementation follows the current official Google product-snippet,
  breadcrumb and general structured-data rules plus the local Next.js JSON-LD
  guide.
- 61 focused product, offer, pricing and structured-data tests passed with zero
  failures. Targeted ESLint, TypeScript and the full production build passed.
- Local production HTML verified a qualifying single-variant Vitamin D product
  with one GBP AggregateOffer at 13.99, no seller and two breadcrumbs. A
  multi-variant Clear Whey product exposed the breadcrumbs but correctly
  omitted the Product/AggregateOffer entity.
- Commit `044e3ea` was pushed to `main` and served by the production site.
- Public HTML for the qualifying Vitamin D example returned the canonical
  Product/AggregateOffer data with GBP 13.99, one offer, no seller claim and
  matching visible/structured breadcrumbs.
- Public HTML for the multi-variant Clear Whey example retained the canonical
  and breadcrumbs while correctly omitting Product/AggregateOffer data.
- Schema.org Validator fetched the live Vitamin D page and detected one Product
  plus one BreadcrumbList with 0 errors and 0 warnings.
- An automated Google Rich Results Test was also attempted, but Google required
  an authenticated interactive session. This is recorded as a tool-access
  limitation rather than represented as a successful Google test.
- SEO-06 is `LIVE VERIFIED`.

### 29 July 2026 — SEO-08 local implementation

- Added the canonical `/whey-protein` Server Component with a direct comparison
  answer, recently checked offer coverage, visible freshness evidence,
  methodology, limitations, stable product links and related comparisons.
- Added one reusable category-comparison core for current and future decision
  pages. It accepts only active, unmerged products and valid mapped in-stock
  offers checked within 24 hours.
- The reviewed Whey scope excludes plant, vegan, beef, collagen, egg,
  casein-only and bundle products even when the broad catalogue category says
  `Whey Protein`. Reviewed whey products with non-obvious names such as ISO-XP,
  ISO100 and IsoPro remain eligible.
- Product offers are ranked by known delivered total. Unknown delivery is never
  treated as free and cannot outrank a complete delivered price.
- Price per kilogram, price per serving and cost per 25 g protein appear only
  when their required package/nutrition evidence is verified. Missing values
  are not estimated.
- The page automatically switches to `noindex, follow` after a data-load failure
  or if comparison coverage falls below its explicit quality gate.
- Added CollectionPage, ItemList and BreadcrumbList structured data without
  presenting listing rows as direct-sale Product entities.
- Added consent-aware GA4 category-view measurement, one sitemap entry and
  prominent internal links from the homepage, Creatine and Hydration pages.
- Production-shaped local HTML returned HTTP 200, `index, follow`, the canonical
  URL, 27 reviewed fresh Whey products, 193 fresh offers, 3 retailers and 5
  multi-retailer products. Known delivery and verified protein value were
  visible; reviewed plant and beef leak examples were absent.
- Focused regression suite: 92 passed, 0 failed. Targeted ESLint, TypeScript,
  full Next.js 16.2.9 production build and `git diff --check` passed.
- Implementation commit `7b3a59f` was pushed to `main` and served by the
  production site.
- Public `/whey-protein` returned HTTP 200, the exact canonical, `index,
  follow`, one sitemap occurrence, a homepage link and the expected
  consent-aware Analytics marker.
- Public data remained at 27 reviewed fresh Whey products, 193 offers, 3
  retailers and 5 multi-retailer products. Known delivery and verified protein
  value remained visible; the controlled plant and beef leak examples remained
  absent.
- Public structured data contained CollectionPage, ItemList and BreadcrumbList
  with 27 matching stable product links. Schema.org Validator fetched the live
  page and reported 0 errors and 0 warnings.
- Search Console inspection could not be recorded from this working session
  because it has no authenticated report view. The already-configured property
  and DNS ownership verification are unchanged; measurement capture remains
  explicitly tracked under SEO-07.
- SEO-08 is `LIVE VERIFIED`.
