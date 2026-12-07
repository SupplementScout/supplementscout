# Content Growth Sprint 06 — Draft validation, 6 December 2026

Scope: two new buying guides and the missing /guides index. Prepared indexable
branch code only; no release. Base main bd61f48a3b25f2c539e6fdbebe72577b87857f60.
Research,25 candidate briefs, original source facts, limitations and future
measurement are documented in ../research/content-growth-sprint06-2026-12-06.md.

Draft: https://github.com/SupplementScout/supplementscout/pull/600

Code commit: `e029ed1bd6c68c255169a46c51f036367999c4e9`. Subsequent closeout
changes are documentation/evidence only. The exact final HEAD and CI readback
are recorded on the Draft PR to avoid a self-referential commit receipt.

## Local validation

| Check | Result |
|---|---|
| Focused content/lifecycle/sitemap |64/64 PASS |
| verify:project / Project Guardian before changes | PASS,36 tasks, SEO20 alone IN PROGRESS |
| verify:project after research/checkpoints | PASS |
| verify:quick |1633 PASS,0 FAIL,3 existing SKIP; completed20:41:39UTC |
| verify:full |4661 PASS,0 FAIL,3 existing SKIP; completed20:46:03UTC |
| TypeScript | PASS in quick and full |
| ESLint | PASS;5 existing warnings,0 errors |
| Production build | PASS, Next16.2.9 |
| Baseline migrations | PASS; no migration changed or applied |
| Test inventory |377 existing files,313 safe; no new/removed/renamed test file; manifest unchanged |
| React review | Server components, literal local imports, no hooks/new client logic/dependency |

Initial quick attempt found missing isolated ops/schedule-liveness dependencies
in this new worktree. Reused an existing installed node_modules junction only
after package-lock SHA256 equality. No operation source, lockfile, dependency
or automation configuration changed. The rerun passed in full. Quality runners
sanitised production-write credentials; integration tests remain isolated and
were not run against production. An intermediate sitemap source assertion
matched /guides prefixes as duplicates; it now checks the exact route boundary,
and focused/quick/full pass without weakening route uniqueness.

## Browser, links and performance

Read-only local production build, port3166, own isolated Chrome profile.
No production credentials. The sitemap uses a local empty-catalogue fixture;
its only catalogue GET is logged. The three new editorial pages make no
runtime database or external-source request.

All three new routes and the existing research reference pass all four widths:
1440,768,390,320 (16 observations). No body overflow, unnamed controls,
uncaught runtime exceptions or failed HTTP resources. Screenshots manually
reviewed for hierarchy, wrapping, contrast/readability and table layout.
Both tables have captions and row/column headers; native Tab reaches the
labelled region with a visible outline. The monthly table scrolls by keyboard
when wider than320px; the clear-whey table fits that width. Existing shared
saved-products UI is preserved and no saved data is written.

All29 distinct internal links return200, including exact variant735/1020 links
and old guide/category links. New base routes have one H1, non-empty distinct
title/description, self-canonical, index/follow and valid parsed WebPage /
BreadcrumbList JSON-LD. Arbitrary query parameters remain noindex/follow with
the clean canonical. Rendered isolated sitemap contains each new base once
and no duplicate loc values. The13 old guides remain byte-unchanged in git;
their live metadata, emitted sitemap entries and prior Google indexing state
were captured before implementation.

| Route | Warm median,7 complete local GETs | Script bytes, cold1440px document |
|---|---:|---:|
| /guides |42.52ms |680421 |
| /guides/protein-powder-monthly-cost-uk |41.28ms |681320 |
| /guides/clear-whey-vs-regular-whey-value |42.12ms |681322 |
| Existing research reference, same build |78.88ms |681322 |

The guides introduce no new interactive client implementation and are at or
below the existing reference's script bytes in this build. The index is901B
smaller; the budget guide2B smaller. This is a local laboratory comparison,
not a field Core Web Vitals claim, a production-wide read count or a before/
after live traffic result. No heavy images, new runtime fetches, CMS or pricing
engine are introduced. Full machine-readable QA summary is in the companion
JSON; raw logs/screenshots remain in the ignored task evidence directory.

## CI and handoff

Code commit e029ed1b: GitGuardian Security Checks SUCCESS, Project Guardian
SUCCESS (11s), Quality Gate full SUCCESS (4m4s). Integration skipped by design
for this pull_request event. Vercel deploymentEnabled is false for this exact
branch; no deployment check or preview was created. The final documentation
head's CI is read back on PR600 before handoff; do not infer a later check from
this earlier code receipt.

The GitHub connector lacked create-PR permission (403); the already-authorised
Draft was created using local gh. No external messages or outreach were sent.
Local browser/server processes are stopped after evidence collection.

## Readiness and remaining dependencies

Two guides and hub: CODE COMPLETE / Draft review ready. The owner requested
indexable prepared HTML, implemented through the existing shared lifecycle;
none of the new routes is live_verified. The release decision and actual
production readback remain outstanding because this sprint expressly stops
before release. No new-guide publication date/T0 exists.

Third candidate remains HOLD for approved exact compound/quantity evidence.
Bar-multipack fallback remains HOLD for a qualifying exact matched multipack.
These do not block the two substantiated guides. All25 candidate briefs carry
their own future evidence/cannibalisation/clinical gates. GA4 sessions,
attributed commissions and AI visibility are not established by this sprint.

SEO20 stays frozen; SEO21–34, Experiment01 through29December, PR576/597/598/599,
retailer automations, nutrition approvals, catalogue mappings and production
price/stock controls are unchanged. No reseal of any retailer manifest or feed
retry occurred. Both original price-study datasets and CSVs remain unchanged.

PUBLICATION: NOT STARTED. OUTREACH: ZERO. PRODUCTION DATA WRITES: ZERO.
MERGES: ZERO. DEPLOYMENTS: ZERO. GOOGLE SUBMISSIONS: ZERO. PAID CREDITS: ZERO.

## 6 December 2026 — PR600 homepage discovery correction

Owner-authorised correction on the existing Draft branch only. Fetched main
bd61f48a3b25f2c539e6fdbebe72577b87857f60 and confirmed reviewed PR HEAD
fc1f9ca13fbfaaa36ae25f88123f130e56b5f5ca. Public readback21:58UTC confirms
the original homepage200 with Guides pointing to /how-we-compare; that method
page also returns200. No publication or production mutation is authorised.

HomeHeader's single existing navigation array now sends Guides to /guides
for desktop and mobile. The existing homepage footer gains one ordinary
Buying guides anchor to /guides. Its How we compare anchor and the separate
ComparisonTransparencyLinks path remain. Labels, layout classes, mobile
portal/focus/keyboard/scroll logic and all data readers are unchanged.
The two existing test files assert those destinations and exactly15 distinct
guide links matching the real guide routes. No new test file or manifest change.

Focused115/115, verify:project before/after, quick1633 PASS and full4661 PASS;
0 failures,3 existing skips,5 existing lint warnings. TypeScript, ESLint,
baseline migration validation and Next16.2.9 production build PASS. Inventory
remains377 files. Local full completed6December22:20:46UTC with sanitised
credentials; no production/integration database was used.

Paired local production-build QA passes1440/768/390/320 with no body overflow
and unchanged header dimensions. Native Enter follows desktop/mobile Guides,
the Buying guides footer anchor, a hub article and the retained method anchor.
Mobile Tab/Shift+Tab focus trapping, Escape focus return and scroll-lock cleanup
pass. All15 distinct guide destinations, the hub and method return200; titles,
descriptions, robots and canonicals retain the reviewed contracts. The homepage
retains its existing default-indexable robots state; all16 guide/hub sitemap
entries occur once. Structured data parses and arbitrary guide parameters stay
noindex/follow with clean canonicals. Screenshots were manually reviewed.

Client scripts678333->678325B; gzip203805->203802B. Exactly one changed chunk
is byte-identical after substituting only the Guides destination; all other
client chunks and both CSS hashes are identical. Nine warm homepage GETs have
median88.90->74.93ms, within the prior138.90ms laboratory guard. No additional
warm data reads; cached initial after-read count0 versus baseline cold5 is not
a production read-count measurement. Data-loader source is byte-unchanged and
ordinary anchors introduce no new data reader or prefetch. This is local QA
with an empty catalogue fixture, not a field Core Web Vitals claim.

Only this existing PR600 evidence file is updated. Guide text, nutrition,
snapshots, metadata, lifecycle, sitemap, styles and protected experiments/
PR597/598/599 remain byte-unchanged. Raw paired-build, navigation and asset
proofs are in the ignored task evidence directory (nav-*). Exact final HEAD
and full/Guardian/GitGuardian CI receipts are read back on PR600 before handoff.
Keep Draft; no merge, deployment, production write, Google submission or
OpenSEO/private-research export. Stop before publication.

## 7 December 2026 — owner-approved PR600 production release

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

The normal squash API required exact approved HEAD; GitHub returned MERGED at
2026-12-07T12:47:08Z. No protection settings were created, changed or bypassed.
Public performance medians (five complete warm GETs): homepage779.31->912.76ms,
research reference268.62->331.49ms; new hub216.71ms, monthly249.42ms, clear226.25ms.
These remain within the comparable1.5x/+50ms laboratory guard; they do not show
production field-CWV improvement. Approved isolated client bytes/CSS and reader
contracts are unchanged; production-wide database counts are NOT MEASURED.
All27 article internal links and six protected product URLs return200.
No confirmed Google indexation; all3 initial URL Inspection results are unknown.
The read-only OAuth scope cannot submit URLs, and IndexNow remains untouched.
Closeout validation: PASS — focused94, status-count regression47, quick1633 and
full4661 PASS;0 failures,3 prior skips,5 prior lint warnings. TS/ESLint/build,
baseline and Guardian PASS. A historical exact other-live-guide count12 was
updated to14 after verified publication of two more articles; strict checks
remain intact, and no pricing/content assertion was changed. Final exact main SHA, its CI and deployment receipt
are recorded on PR600 after the ordinary evidence-only fast-forward closeout.
