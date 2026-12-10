# PPLabs 1,306-offer production checkpoint

Production retailer **17** has **1,306 offers**, **1,085 in stock** and **221 out of stock**. The five approved scopes added 13 mappings, 13 offers, 13 initial history rows, six products and seven variants. Independent reconciliation confirmed the previous 1,293 rows. All 13 exact public pack checks passed. Nine in-stock selections had their purchase links and delivered price. Four out-of-stock offers had purchasing suppressed. Tracked destinations preserved Shopify variant IDs and one BixGrow key. All 13 consumed replays had zero writes.

[Publication receipt](PPLABS-1306-PRODUCTION-PUBLICATION-2026-12-10.json) | [Public verification](PPLABS-1306-EXACT-PUBLIC-VERIFICATION-2026-12-10.json) | [Gorillalpha readback](PPLABS-1306-GORILLALPHA-PRESERVATION-2026-12-10.json)

## PER4M

52 source parents, 354 variants, 299 published across 33 canonical products. Raw coverage **84.46%**. Available coverage **233/264 (88.26%)**. Supplement-only coverage **299/353 (84.7%)**, with **233/263 (88.59%)** available. 55 variants remain unpublished and 31 are available in the raw source count. Liquid Chalk is an accessory and there are zero confirmed permanent exclusions.

All 19 exact dependents passed protected V2 qualification, including 16 out of stock. Parent / variant / offer IDs are PER182 1633 / 5317 / 6093, PER274 1634 / 5318 / 6094 and PER431 1635 / 5319 / 6095. All 19 would extend raw coverage to 318/354. PER264 passed exact protected V4 qualification. CNP281, APP680 and APP513 passed live V2 read-only qualification. The sealed execution scopes require separate owner approvals.

[Family report and exact holds](PPLABS-1306-PER4M-BRAND-RECONCILIATION-2026-12-10.json) | [Approval index](PPLABS-1306-NEXT-APPROVAL-INDEX-2026-12-10.json)

## Canonical metadata

PER064 and five legacy null-format proposals passed protected read-only preflight. The exact before and after values, mappings and evidence are in the grouped review. Counts and servings are separate. Physical dimensions without a guarded write contract or complete pack crosswalk remain held.

All four pancake variants retain their canonical IDs, flavours, 16-serving structure and existing retailer mappings. Current pages show servings. Existing shared presentation renders 1.2 kg and 16 servings with the verified variant nutrition override. Exact owner review is required for protected dry-run and separate execution. Verify all four live selections after enrichment before qualifying publication.

[Grouped legacy review](PPLABS-1306-LEGACY-DIMENSION-REVIEW-2026-12-10.json) | [Pancake proposal](PPLABS-1306-PANCAKE-ENRICHMENT-REVIEW-2026-12-10.json)

## Release and operating state

PR #619 is merged and the exact reviewed tree is live on Vercel. Guarded operations ran from the matching origin/main commit. The next natural Shared Retailer Offer Refresh has yet to prove the released code. The intervening Watchdog reported a schedule failure and stale or unavailable retailer coverage, with zero writes.

Production ledger remains 277. The PR #617 Review Queue RPC fingerprint is unchanged. Gorillalpha products 1276 and 1280, their 52 offers and existing refresh bindings were preserved. Supplier requests remain unsent. PPLabs refresh has zero registered profiles and observation producers. PR #615 remains draft and deployment-disabled. No additional infrastructure or recurring cost.

[Release and scheduler evidence](PPLABS-1306-POLICY-RELEASE-2026-12-10.json)

## Resume

Use the exact package files and SHA-256 values in the approval index. Protected execution materials are retained in C:/Projects/supplementscout/.worktrees/pplabs-main-20261210-1073 under tmp/retailer-feeds/pplabs/production-expansion-qualification-20261209/owner-next-1293/. Keep credentials and execution approvals local. Refresh source and production before-state before each separately approved scope.

[Previous checkpoint](PPLABS-1293-CHECKPOINT-2026-12-10.md)
