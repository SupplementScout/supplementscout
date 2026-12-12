# PPLabs 1,333-offer production checkpoint

Production retailer **17** has **1,333 offers**, with **1,093 in stock** and **240 out of stock**. PER300, PER261 and PER260 published as offers 6124, 6125 and 6126. The package added exactly three mappings, offers and initial history rows. Independent readback verified the existing canonical state, original Shopify selectors, merchant and BixGrow URLs, and the three consumed-approval rejections. The three selected public pages passed the 1.2 kg, 16-serving and protein checks. Blueberry Muffin showed the exact £28.13 delivered offer. The two out-of-stock PPLabs offers suppressed their own purchase links.

[Production receipts and public verification](PPLABS-1333-PRODUCTION-AND-PRESERVATION-2026-12-10.json)

## Next commercial decisions

PER262's exact Cookies N Cream to Cookies & Cream alias passed the production read-only validator and the isolated outer V4 approval, apply, replay and rollback. A separately sealed one-offer publication now awaits owner approval. The PER191 Chocolate identity passed a scoped isolated rehearsal of the historical owner-only correction procedure. Only flavour_code and flavour_label changed. Both attached retailer identities and offers stayed exact. Replay failed and rollback restored the exact prior state. Its guarded package needs separate metadata execution approval and fresh preflight.

[Exact publication, metadata proposal and approvals](PPLABS-1333-EXACT-APPROVAL-INDEX-2026-12-10.json)

PER4M coverage is **323/354 overall (91.24%)**, **323/353 supplements (91.50%)** and **238/263 available supplements (90.49%)**. Thirty-one exact variants are outstanding, including 26 available source variants and the PER148 Liquid Chalk accessory. The complete fresh source capture contains 2,694 variants across 1,090 parents. All 354 PER4M variant IDs and their availability matched the preceding capture.

[Exact remaining variants and family counts](PPLABS-1333-PER4M-FAMILY-RECONCILIATION-2026-12-10.json)

## Shared releases

PR #621 is held. July commits 25dd99e8, ab4794e0, 699e9d58, e9de712f and db205d2e already implemented and populated verified unit and serving counts and the shared unit-price display. 5b81223a separated serving-price eligibility, 927dbd52 aligned the structural serving unit, and b93e6767 added guarded variant nutrition override enrichment. GYM HIGH CREA-4 product 1 has 240 verified capsules and 60 verified servings. Its selected variant 2965 displays both facts and verified price per serving; the current selected route suppresses price per capsule. The existing owner-reviewed variant enrichment shape accepts powder facts. The unchanged V2 and V4 approval and apply paths require correction at their structural and physical count boundaries.

The original proposed PR #621 variant-level contract accepted all ten exact owner-reviewed fact rows in a disposable production-lineage fixture. The owner-only metadata apply changed ten overrides, returned zero writes on consumed replay and rejected private helper access. All twenty outer V2 and V4 attempts passed and their publication writes rolled back. The same draft introduces a public verification defect. A digest-shaped override enabled unit pricing while its verification flag was false, and existing valid serving facts disappeared when the new override lacked its own serving count. Staging is on ledger 121 and different V2/V3 cores and lacks the production V4 comparator. The exact production-lineage proposal is unsuitable for that staging lineage.

Each of the ten products has one active explicit variant and an unused active default. The existing product-level model therefore supports a smaller approach for the nine capsule/tablet cases, after an exact owner decision and refreshed family binding. The isolated V4-only prototype used the existing apply core and owner data mechanism with changes limited to the V4 canonical comparator and read-only option-size projection; nine exact outer wrapper tests passed and the same-serving different-capsule negative case failed as required. A comparator-only prototype failed at the installed read-only Size guard. The existing reviewed product importer validated all nine proposed capsule/tablet records and excludes the softgel unit type. Preserve PER169 as an exact softgel case and qualify its support separately. Keep PER394, PER332, PER039 and PER147 held.

PR #620 is held at the reviewed head. The executor's locked write accounting and role-separated exact receipt check preserve forbidden-write detection, and the existing workflow sequence makes independent postflight mandatory for all six scheduled writer jobs examined. The postflight allowlist omits active profiles from its receipt requirement. A missing receipt was accepted using legacy evidence for Holland & Barrett, 10 Reps, Gladiator Nutrition, Dolphin, Discount Supplements and KIOR Health. Require the transaction receipt on every current writer profile before release. The existing executor halt and ambiguous-commit handling do not automatically replay an apply. The original historical Jon's and Simply after-state snapshots are still unavailable.

[Target lineages, all ten metadata rows and runtime review evidence](PPLABS-1333-QUALIFICATION-AND-OPERATIONS-2026-12-10.json)

## Operating state

The latest natural worker run remains successful run 48502412713 at 08:12 UTC on 10 December. The latest natural shared refresh remains successful run 48430782821 at 23:28 UTC on 9 December. The GitHub scheduled-run creation gap has no verified platform cause. The 10 Reps approved source remains blocked by the prior supplier-side HTTP 403. PPLabs has zero active refresh profiles and zero enabled observation producers. No supplier requests were sent. Production migration ledger 277 and the PR #617 Review Queue function fingerprint were independently preserved. Gorillalpha products 1276 and 1280 remain active with 52 offers, 25 10 Reps bindings, and the four unpublished holds intact.

[Previous 1,330-offer checkpoint](PPLABS-1330-CHECKPOINT-2026-12-10.md)
