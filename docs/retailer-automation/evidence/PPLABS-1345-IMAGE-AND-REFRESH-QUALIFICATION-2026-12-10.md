# PPLabs 1,345-offer image and refresh qualification

10 December 2026. Retailer 17 has 1,345 production offers, with 1,105 in stock and 240 out of stock. The complete native GB capture at 21:13:35 UTC contains 1,089 products and 2,691 variants. Current mapped source coverage is 1,342 of 2,691 (49.87%). The reference feed corroborates membership only. Clean production baseline `0a6b09e98704a0a7654b7a8a80c6523e64d9e1ae`.

## Catalog Health missing images

The current counter selects active canonical products that are neither marked merged nor given a merge target. It counts null and trimmed-empty product image fields even if a variant image exists. It does not test URL validity, rendering, route indexing or current offer availability. The 21:23 UTC read-only inventory reproduced **109**. All 109 meet those identity flags, 107 have an in-stock offer, and none has a variant image fallback. There were zero counter mismatches. The owner-reported historical count of one could not be independently verified.

**108 products** are linked to the PPLabs creation cohort on 9–10 December. Product 1141, 7Nutrition Lactoferrin & Prebiotic 20 Sachets, is a July 6 Pack Supplements record. No image removal was evidenced. The native snapshot retained Shopify gallery images. The canonical projection omitted them, and 51 exact historical creation artifacts show blank input and null planned image for matched records. The reviewed importer accepts the existing `image` or `merchant_image_url` field and the guarded writer stored the planned null. The omission can affect any creation preparation that relies on that projection. Existing-identity refresh and the public fallback and optimisation contracts are separate.

Existing image assets and renderer conventions were reused, including the approved Shopify CDN and the existing product image input. The Fit House exact migration demonstrated guarded missing-image-only updates but is a sealed historical operation. The whey thumbnail work supplied the existing fallback and optimisation evidence. Neither provides an installed general image-only approval path. The current typed metadata executor grants pack and flavour fields. The smallest recovery path, if no other existing path can be qualified, is an explicit image-only field and exact null-before check through the same closed reviewed metadata lifecycle, with exact postflight and replay. [Separate image evidence draft #623](https://github.com/SupplementScout/supplementscout/pull/623) preserves the pinned reader and provides a creation-review projection. The reviewed creation packet must explicitly bind the accepted image or carry an existing reviewed hold or exception. That draft adds no global refresh rule or network request.

**103 technically eligible candidates** passed a fresh HTTPS image-header check. There are 80 exact variant assignments, 18 family images showing the same pack, and five gallery candidates tied to their exact pack and flavour. An eleven-batch review index names the exact null-before and URL-after for each. Display permission and an installed guarded image-only contract are prerequisites to execution. If approved and applied, the only delta is 103 canonical product image fields, leaving six missing images. Product 1141 lacks a verified exact image. Product 1602 is a QNT 12 × 330 ml pack and only single-unit imagery was verified. Products 1582, 1616, 1617 and 1620 are Fighter Shots holds with unresolved formulation-image identity.

## Stock, price and source absence

The read-only validator accepted all **20 stock changes**, including 18 now available and two newly unavailable. Existing stock and last-checked fields are the only expected changes. No price or history rows are due. The alternate manual V4 preparation rejected conflicting size evidence before execution. The reviewed proposal uses the existing exact stock planner and validator. **1,319 verified-no-change rows** qualify locally for timestamp-only plans, with five representative live validations and 948 of these rows stale at the checkpoint. The total stale count is **964**. No price differences were observed. A future execution needs fresh source and before-state and the exact guarded approval route for its control scope.

All three absent variants share Shopify product 16093550772558 and canonical product 750. Both complete source views missed the variants. Keep all three historical records in place and exclude them only from the new proposed control scope. Existing public eligibility is left to the normal rules.

| SKU | Offer | Mapping | Canonical variant | Shopify variant | Stored stock |
| --- | ---: | ---: | ---: | --- | --- |
| APP437 | 5061 | 5248 | 859 | 60943802368334 | Out of stock |
| APP438 | 4881 | 5068 | 861 | 60943802433870 | In stock |
| APP439 | 5062 | 5249 | 862 | 60943802401102 | Out of stock |

The existing catalogue policy also rejected three source-present bindings from the proposed scope, CNP281 (offer 6120), APP680 (6121) and APP513 (6122). They require controlled reconciliation. No offer, mapping, stock, freshness or withdrawal change follows from either hold.

## Shared qualification and operating boundaries

Use the same native Shopify reader, existing scope planner, shared runner and exact parent/child approval contracts as Gladiator. Two disjoint sections bind **671 and 668 offers**, **34 children each**, out of a ceiling of 50 children of 20 rows. Segment one has 12 stock changes and 659 timestamp updates. Segment two has eight stock changes and 660 timestamp updates. The source and exact before-state are shared. Standard price anomaly routing, incomplete-source stops, canonical no-create, transaction accounting and interrupted-run safeguards remain required. Existing source and stored commercial evidence checks preserved GBP 2.49 below GBP 75, free shipping from GBP 75, both stock states, separate direct URLs and exactly one BixGrow parameter on each tracked URL with its exact Shopify variant.

The staging row-manifest reader ran in a read-only production transaction and rejected a contradictory identity. Seven chunks returned 243 products, 1,567 variants, and 1,345 each of mappings, offers and latest history rows in 5.149 seconds. The deployed broad read retrieves the global canonical and history scope. The bounded result is an output-volume measurement. Production use still requires equivalent history accounting and exact independent postflight under concurrent activity. Compare the existing SQL and Dashboard Disk I/O baselines during a capped authorised qualification. No global production refresh ran.

The newer scheduled Simply Supplements run returned six applied exact-child receipts for 114 refreshed rows, six held rows, zero price-history writes, independent postflight PASS and successful replay protection. Dolphin also succeeded. Jon’s newer run stopped at preflight. No newer natural shared-runner or Review Queue worker run was found. The 10 Reps HTTP 403 is a separate source issue. [Simply Supplements receipt run](https://github.com/SupplementScout/supplementscout/actions/runs/48643560030)

Approval order is exact scope and absence isolation, retailer 17 protected profile and Review Queue and Watchdog bindings, bounded shadow and reviewed canary, then scheduling after measured I/O, independent postflight, replay and interrupted-run qualification. Reuse the existing producer registration only if the selected workflow requires it. The proposal is held locally with disabled settings and exact segmentation. No production profile or producer is registered. No previous retailer’s registration or authority may be reused.

## Preserved checkpoint and local review seals

PER4M stands at 335/353 (94.90%) of supplement variants and 250/263 (95.06%) among source-available supplements. PER147 remains held on product 680, variant 2989 and Fit House mapping 690. The other 17 supplement holds, PER148 Liquid Chalk hold and existing catalogue holds were preserved. Supplier requests stay unsent and broad expansion and the Applied Nutrition sprint stay paused.

Ledger 278, PR #617 Review Queue RPC, released PRs #620–622, Gorillalpha products 1276 and 1280, 52 offers, 25 approved 10 Reps bindings and four unpublished holds were preserved. No production writes, registrations, deploys, workflow dispatches, scheduling, new infrastructure or costs were introduced. PR #615 remains draft and deployment-disabled.

| Local review artifact | SHA-256 |
| --- | --- |
| Exact missing-image inventory | `7f825ed47ef3240404f1708694e7326c2a4763960f758cb5366a310b15ace07e` |
| Eleven-batch image owner review index | `18fdf23f8ea9b2cb6c4d3b6d2d3071cf1b23d4229e0abe4f7ed10f0e6c92de7e` |
| Stock and verified-no-change owner review index | `a85e5687dbcb11e14257484fff83f91bc7e39ac70b122945bed8cbca538d1edc` |
| Exact presence, absence and policy partition | `3d3c4b95be651de9388ba8badf9515816126f60168c6c83dbe166cb6fc649a2f` |
| Two-parent planning qualification | `1a67352046ea0aecbf79c0e1c6e35294b41ac324477abee46ee33002b5116c7d` |
| Disabled PPLabs profile and registration proposal | `21296e037f416118d821275717d6f6ae9538f2e724f0c9e8e308299a9c03921c` |
| Bounded read-only qualification | `884ac8ba6ffc868cc9d3e7cfcbb7cb81da3ea5d0ff9595cefe220765593917cc` |

The review files are retained locally. These seals carry no production execution authority.

## Owner-confirmed image display permission and protected qualification

The owner subsequently confirmed permission for the exact 103-image scope. The [updated guarded readiness checkpoint](PPLABS-1345-GUARDED-IMAGE-AND-REFRESH-READINESS-2026-12-10.md) records the permission seal, the two image drafts, all 1,339 live read-only validator passes and exact proposed approval files. The reviewed owner permissions and package hashes in that checkpoint supersede the earlier permission prerequisite.