# SEO-17 owner-approved whey switching notes — 28 November 2026

## Production release — LIVE VERIFIED

The owner's separate 28 November instruction authorized PR#575 at exact head
`55ee4d6aeee9caefffd578def437ff9dfad39c78`. Normal squash merge at
**2026-11-28T17:03:57Z** produced main
`d3549d6c61f49bdf6206b2cf443d992e0b946ac0`. Both trees are
`adc38de65c62a6c957c68f1062200bc301f7bed9`. No admin bypass, force push,
auto-merge or application edit was used.

[Main Quality Gate](https://github.com/SupplementScout/supplementscout/actions/runs/46168470201)
and [Project Guardian](https://github.com/SupplementScout/supplementscout/actions/runs/46168470149)
are SUCCESS. The one resulting Git-source Production deployment is
[`dpl_99KyCcN4WzWhQ6MFh4gdta1te7PU`](https://vercel.com/supplement-scout/supplementscout/99KyCcN4WzWhQ6MFh4gdta1te7PU),
READY in the correct SupplementScout project, bound to that main SHA and the
`www.supplementscout.co.uk` alias. No additional deployment was requested.

Actual public home, whey, compare and sitemap GETs return HTTP200. The exact
approved v2, H2, attribution, approval date, three strong labels, one comparison
link, SSR and placement pass. Removing only the approved section restores the
original main HTML byte for byte, including offers, controls, explanatory copy,
links and structured data. Title, H1, description, canonical, robots and sitemap
contracts remain intact; whey occurs once in the sitemap. Existing loaders and
eligibility code are the approved unchanged versions.

Real public Chrome responsive QA at1440/390/320px passes without document/body
overflow or runtime exceptions. This release was accessible without Code29 or
any WAF bypass. The existing external Critical Whey2.27kg thumbnail404/fallback
remains unchanged. These are scoped responsive checks, not a full application
interaction or conversion audit. Analytics and affiliate navigation were blocked.

The existing public method uses one warm-up and six sequential warm curl samples
per route, upper-middle median; DNS/connect/TLS remain separate diagnostics.

| Route | Before median TTFB | Released | Existing guard limit | Result |
| --- | ---: | ---: | ---: | --- |
| `/` | 809.58 ms | 992.58 ms | 1,314.38 ms | PASS |
| `/whey-protein` | 366.58 ms | 377.46 ms | 649.87 ms | PASS |
| `/compare` | 390.56 ms | 373.87 ms | 685.84 ms | PASS |

All use unchanged `after <= before * 1.5 + 100ms`. Ten declared immutable public
JS assets retain the same paths/hashes and674,080 uncompressed bytes; only the
deployment query tags differ. Identical immutable paths were downloaded once.
The separate preserved local673,528-byte measurement below used its own build
environment and is not presented as the public byte total. No speed or field-CWV
improvement is claimed.

This document/ledger closeout is a separate Draft and must not be merged under
the already-consumed PR#575 release authorization. Earlier Draft-only limits and
CODE COMPLETE wording below are historical. Public verification does not prove
Google indexing; current URL-inspection evidence for the new note is UNKNOWN.

## Historical implementation authority and scope

The owner approved `seo17-whey-switching-20261128-v2` at
**2026-11-28T15:11:00Z**. Approval covers the exact shorter English text,
corporate attribution, bold list labels, one `/compare` link and local
implementation/tests plus one Draft PR with safe CI. The earlier proposed v1
was not approved and is not implemented. The final commit needs a separate
release decision; merge, Preview and Production deployment are not authorized.

The public date is exactly **Editorial approval: 28 November 2026**. It records
the owner's approval, not a study, source-check date or product-testing date.
There is no named expert, credential, personal product experience or new
health/formulation claim. Existing affiliate disclosure is unchanged.

Approved-display fingerprint:
`7082acf506535db52bb1c01d58bb50dba1fd0f81965e700d71220f887f80e674`.
This is SHA-256 over the original approved Markdown plus the required approval
date and bold labels, normalized to LF with one final LF. The retained payload
records the exact bytes and timestamp in ignored local evidence.

## Implementation

One literal SSR `section` in `app/whey-protein/page.tsx`, after the complete
How prices are compared / When value metrics are shown section and before
Whey Protein comparison questions. All comparison controls and offer cards
remain earlier. Existing typography, section spacing and Next.js Link are
reused; no separate component or content registry is introduced.

The value/pack references are short decision prompts. Existing guides, metrics,
Help Me Choose, CategoryDecisionPanel, Quick Comparison and Better Value
Alternatives are neither reproduced nor changed. The distinct question is
whether switching from a familiar whey has a clear personal benefit.

## Provenance

Public sources below were checked by GET on **28 November 2026, 15:15 UTC**.

| Claim | Type | Source | Limit |
| --- | --- | --- | --- |
| Compare the known delivered price. | Verified platform fact. | [How we compare](https://www.supplementscout.co.uk/how-we-compare) | Unknown delivery is not free; checkout terms can differ. |
| Use cost per 25 g protein where verified. | Verified platform fact. | [Cost per 25 g protein](https://www.supplementscout.co.uk/guides/cost-per-25g-protein) and methodology above. | Requires exact-variant verified nutrition/pack data and a current known delivered total. No calculation is added to this block. |
| Consider a sample or smaller pack for unfamiliar taste/texture. | Owner-approved editorial judgement. | [Existing pack-size guide](https://www.supplementscout.co.uk/guides/protein-powder-pack-size-value) supplies the distinction between upfront cost and unit value. | Not a scientific finding; no promise that samples exist or smaller packs always cost less per unit. |
| Check the exact flavour and formulation. | Verified identity policy plus editorial guidance. | [Product and variant identity](https://www.supplementscout.co.uk/how-we-compare) | Similar names/packaging do not establish equivalence; no specific product's taste or suitability is asserted. |
| Compare two self-selected products. | Verified existing function. | [Compare](https://www.supplementscout.co.uk/compare) | Existing exact-variant selection is retained; personal preference is not predicted. |
| Keeping familiar whey is reasonable if the benefit is unclear. | Owner-approved editorial judgement. | Exact v2 owner decision, 15:11 UTC. | No empirical, medical, savings or effectiveness claim. |
| Corporate attribution and disclosure. | Owner-approved byline; verified existing policy. | [About](https://www.supplementscout.co.uk/about), [affiliate disclosure](https://www.supplementscout.co.uk/affiliate-disclosure) | No individual author credentials or product testing are implied; privacy and association decisions remain intact. |

Recheck methodology and comparison behavior before publication and when wording,
scope, attribution or supporting contracts change. No automatic publication or
new review scheduler is introduced.

## Historical local validation and release boundary

**CODE COMPLETE, not LIVE VERIFIED.** Exact v2 SSR/empty-state regression and
the existing lifecycle, controls, comparison, transparency and Guardian tests:
89 PASS. Quick: 1,453 PASS; full: 4,331 PASS; both have 0 FAIL and the same
three historical artifact-dependent SKIP. TypeScript, ESLint, migration baseline,
Next.js 16.2.9 production build, inventory and Project Guardian PASS. The sealed
inventory remains 373 files; the existing test file was extended, so no test
file or inventory hash changed. No assertion or production guard was weakened.

Updating SEO-17 to CODE COMPLETE leaves only one PLANNED row. The existing
multiple-active-task negative test assumed at least two PLANNED rows; its
fixture now explicitly marks SEO-12/17 active only in an in-memory copy and
asserts all three active IDs plus the same rejection. Guardian policy and
binding sequence are unchanged. Final quick/full gates include this fixture
correction and the final ledger state.

Paired local production builds replay the same retained actual-source catalogue
through the existing GET/HEAD-only harness. Cold reads are 2 to 2 and warm reads
0 to 0, with identical request shapes. Client scripts are byte/hash-identical:
673,528 bytes before and after. Raw HTML grows from 570,764 to 574,876 bytes
(+4,112, including Flight); visible main HTML grows by 1,706 bytes. Removing
only the approved section leaves all original main HTML identical, including
offer cards, controls and structured data. Loader, metadata, H1, canonical,
robots, sitemap, existing links and affiliate mechanisms retain parity.

Five warm HTTP samples after one warm-up give median 67.56 to 71.33 ms,
passing the existing `after <= before * 1.5 + 100 ms` guard (201.33 ms limit).
This is local diagnostic evidence, not field CWV or a speed-improvement claim.
The first after probe reused Next's persisted cache; its results and the owned
fetch cache were preserved before the controlled cold-start comparison. No
application code or cache policy was changed to obtain that comparison.

Real local Chrome QA at 1440/390/320 px confirms no document/body horizontal
overflow, no runtime exceptions, readable exact text, one comparison link and
unchanged offer links/controls before the note. Full-section screenshots are
retained at all three widths. Scrolling past the existing cards also exposes
the already documented external Critical Whey 2.27kg thumbnail HTTP404; its
existing fallback remains intact. No new render error or image repair is
claimed. Local browser evidence is not Production live-browser evidence;
the earlier Vercel Code29 limitation is not bypassed.

Raw source captures, approved payload, paired production-build measurements,
GET/HEAD read traces, screenshots and gate logs are retained under
`tmp/seo17-whey-editorial-decision-notes-2026-11-28/` outside the tracked diff.

The exact feature branch is disabled in `vercel.json` before its first push;
other branch rules and `main` are unchanged. CI uses the existing secret-free
Quality Gate and Project Guardian workflows. Docker/PostgreSQL integration is
NOT_REQUIRED because no SQL or schema changes exist.

The Draft's exact final SHA and CI receipts belong to its GitHub checks and
final handoff, avoiding a self-referential commit hash in this document.

SEO-20 remains frozen and the binding next measurement task. SEO-21–33 remain
LIVE VERIFIED, SEO-15 public Stage 3 stays off/deferred and SEO-34 is not started.
No production business writes, migrations, imports, new queries/API calls,
components, dependencies, credentials, automation, manual business workflows,
eBay calls, membership changes, Google submissions or outreach messages.
Predators Gear is completely excluded.

## Organic Growth Sprint01 — measurement gap, no public implementation

The owner's 28 November instruction supersedes the former outreach
recommendation: no email, contact form, DM, backlink request, affiliate
application, paid service or new outreach draft is permitted in this sprint.
SEO-07 and SEO-12 remain evidence tracks; no SEO-34, binding-sequence change or
Guardian exception is introduced.

### Available business evidence

The newest successful scheduled run45296054570 (24 November) is deduplicated
and has no artifact. The newest actual report remains
[run45260145822](https://github.com/SupplementScout/supplementscout/actions/runs/45260145822),
artifact14860351046, generated **2026-11-23T20:31:17.093Z**. Its retained archive
matches SHA256 `1cf11d7e01bff855e31c475ccabf5f0451c21d2dae5b7c5a4437c51283cd7927`;
the reused JSON matches
`a846f4b37cb064416f17af6806535e30cdfc34c0e91b228be93be872d47ab2f8`.
Previous [run43933467205](https://github.com/SupplementScout/supplementscout/actions/runs/43933467205),
artifact14259172592, generated16November18:53:05UTC, has archive digest
`cf9930fc1dbb8df406adb3bce0b8ff076579e129f6814279c21afe1b83ec9d32`, verified.
No Google API or new workflow was called; local existing Google credentials,
property and site configuration are unavailable.

| Evidence | Latest retained window | Comparable previous window |
| --- | --- | --- |
| Final-activity GSC | 16–21Nov,6 days:10 clicks/2,091 impressions,CTR0.478%,avg position40.32 | 9–14Nov,6 days:21/2,205,CTR0.952%,avg position32.77 |
| GA4 Organic Search | 16–22Nov,7 days:7 users/49 sessions/208 views/5 retailer-offer-click events | 9–15Nov,7 days:13/79/424/3 |
| GA4 AI Assistant channel | 16–22Nov:5 users/5 sessions/11 views | 9–15Nov:6/6/6 |

The requested GSC windows were16–22 and9–15November. Each report labels
FINAL_AND_ALL_DIFFER_WITHOUT_METADATA;22/15November respectively have all-state
activity but no final rows. They are excluded, never zero-filled or called
complete seven-day GSC evidence. The late refreshed historical9–15November
record below includes the later-final15November, so it must not be silently
substituted into this six-day comparison.

An existing validated historical complete28-day GSC record,19October–15November,
has **74 clicks/9,661 impressions**, avg position32.88; its complete7-day9–15Nov
record has21/2,496. This is reused from the completed
[SEO-26 demand pack](content-growth-sprint-6-2026-11-17/search-demand.json), with
its four original run/file hashes, not relabelled as today's last28 days.
The separate fixed UX window15October–11November contains19 search events,
5 result-selection events,76 product-view events,20 retailer-offer clicks and
1 completed-comparison event. Event counts are not unique people, funnel rates,
transactions or evidence for the28November releases.

Current complete7/28-day acquisition windows, current GA4 landing-page/funnel/
returning-user breakdowns and affiliate transactions/revenue are UNAVAILABLE.
Weekly channel rows sum to58 all-site sessions/231 views in16–22Nov; those are
separate from49 organic sessions/208 views. Channel users must not be added to
obtain unique site users. Consented GA4 and testing-filter evidence do not prove
that every reported visit is external. No sale or commission is inferred.

Business Hub Mentions/Discovery/Clicks7D/28D are **AI_INSIGHTS_UNAVAILABLE** in
this session. The owner's published profile is not rebuilt or changed. The
GA4 AI Assistant label supplies limited channel evidence, not verified provider,
Business Hub, citation, endorsement or external-customer counts. No public AI
queries, artificial mentions or clicks were generated.

### Five bounded opportunities and deduplication

Metrics below are returned page rows for final16–21November activity. Query and
page tables reach their100-row caps and page-query pairs reach250; anonymized or
unreturned rows are UNKNOWN, not zero. `/whey-protein` is absent from the latest
capped page rows, although the earlier9–15November snapshot returned124/3; that
absence cannot establish a current zero or a cause. No PER4M experiment result
is evaluated or changed.

| Existing page / intent | Observed impressions/clicks; avg position | Current evidence and customer value | Action / prior work |
| --- | --- | --- | --- |
| `/magnesium`: tablets/supplements and buying prices | 333/0;66.86 | Live title/H1 already target tablets/supplements;42 products and known-delivery cards. No demonstrated snippet or query-page mismatch. | First measurement candidate; no health advice or prophylactic metadata edit. |
| `/mass-gainer`: mass gainer and cheap buying intent | 141/0;56.29 | Live16-product/63-fresh-offer comparison, delivery/verification limits and direct links to existing under£40 and mass-vs-whey guides. | Paired measurement candidate; SEO-25/26 already provide these guides, so no duplicate guide/link implementation. |
| `/creatine`: buying and comparison | 82/0;35.32 | Delivered comparisons,verified cost/5g,under£20 and existing delivery/pack guides. | Preserve recently completed SEO-32 and gather a settled post-change window. |
| `/pre-workout`: UK buying/caffeine-free comparison | 46/0;55.26 | Current comparison and confirmed caffeine-free path, existing under£30/caffeine-free guides. | Reuse existing answers; no second filter,guide or unsupported stimulant claim. |
| `/`: platform/comparison discovery | 143/5;5.14 | Existing home already links protein-under£30 and cost/25g guides, addressing the checked route to those resources. | SEO-28 is complete; no duplicate CTA or homepage rewrite. |

Returned examples are kept distinct: manufacturer brand `applied nutrition`
21/0 at37.62 and frozen `per4m` page-query22/0 at14.41; non-brand category
`magnesium tablets`48/0 at64.96; commercial `cheap mass gainer`10/0 at46;
product-specific `bulk pure whey protein`9/0 at17.67; informational/comparison
question about sites including shipping in protein cost18/0 at1.17 on home.
These examples are descriptive, may overlap intent labels and are not added to
site totals or used to infer CTR causality. Page-query absence is not proof
that Google never serves another page.

No sufficiently supported, high-value public implementation is selected.
Low positions and a small, capped sample do not prove that another title,
paragraph or link will solve acquisition. Existing completed mechanisms already
serve the checked needs, and the newest report predates Search Sprints01/02 and
SEO-17. Any future static copy/link candidate would still need a concrete gap,
zero added reads, no owner-content/policy conflict and its normal gates; risk
and implementation effort are not scored with invented precision.

### One selected measurement action and one next priority

Reuse the **next already-generated ordinary Growth Analytics report** for
`/magnesium` and `/mass-gainer` non-brand category/commercial buying queries.
Verify artifact digest, final-day completeness, caps, page-query alignment and
existing guide paths before deciding on one bounded change. Primary metric:
relevant organic clicks in observed non-brand query-page rows, explicitly
qualified by coverage. Secondary: impressions,CTR,aggregate position and,
where available,consented product-view/retailer-click events. Baselines above
remain dated and separate; no growth,conversion or AI-citation uplift is claimed.
No new report, scheduler, credentials, analytics event or manual dispatch is
created. Until those measurements exist, public Growth implementation is0.
