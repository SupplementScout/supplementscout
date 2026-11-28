# SEO-17 owner-approved whey switching notes — 28 November 2026

## Authority and scope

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

## Validation and release boundary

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

## One next acquisition priority — recommendation only

SEO-12 already has four tailored, unsent messages in
`docs/SEO-Retailer-Outreach-Drafts-2026-08-17.md`; creating another draft system
would repeat completed preparation. The next acquisition task is owner review
of one existing retailer message for a useful, factual resource/partner mention,
then the existing pre-send accuracy check and one separately authorized manual
send. Old contact/coverage snapshots must be rechecked before any send; no
affiliate application, external commitment, email or new implementation occurs
in this SEO-17 task. No link, traffic or AI-citation outcome is promised.
