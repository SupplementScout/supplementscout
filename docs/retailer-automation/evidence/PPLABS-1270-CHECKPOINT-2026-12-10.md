# PPLabs production checkpoint, 10 December 2026

Retailer 17 has **1,270 production offers**. Independent production readback verified 1,062 in stock and 208 out of stock. This wave added 47 mappings, 47 offers, 47 initial history rows, two products and 15 variants. All 1,223 existing offer records reconciled exactly. Public verification passed for all 47 rows and consumed-approval replays were rejected with zero writes.

| Owner package | Result | Offers |
| --- | --- | ---: |
| A, V4 alias publication | Both sealed profiles passed | 28 |
| B, production-bound siblings | Passed | 13 |
| C1, existing targets | Passed | 4 |
| C2, missing variants | Entire original seal held | 0 |
| C3, new pack anchors | Passed | 2 |

C2 contains four unresolved Gorillalpha Yeti Juice variants (GOR001, GOR066, GOR071 and GOR067). GOR001 is verified as a powder with Gummy Bears as its flavour. Historical contamination evidence does not establish the formulation of current lots. The separately qualified APP687 replacement requires new exact publication approval. Existing identity, barcode, formulation and physical-pack holds are preserved.

The read-only all-retailer audit found zero confirmed live violations among 12 targeted canonical candidates across 15 retailers. Two melatonin products were already withdrawn. Existing Yeti and Ibiza pages remain live with the exact current lots unresolved. All eight historical PPLabs peptide rows were verified as nutritional products and remain unpublished pending product identity review.

Raw and policy-eligible coverage both stand at **47.23%** against 2,689 source variants. The source capture has 1,419 unpublished variants, 1,156 in stock. The catalogue evidence records the distinct 72 accessory holds and eight nutritional identity reviews.

## Pending exact approvals

The [next approval index](PPLABS-1270-NEXT-APPROVAL-INDEX-2026-12-10.json) covers 13 qualified offers, nine in stock. It binds four existing variants, six additional variants on verified families and three new pack anchors. The 13 offers would raise the total to 1,283 upon separate approval and successful guarded execution. Four additional flavours depend on verified activation of the new anchors.

Offer 4833 (PER093) has a separately sealed out-of-stock correction. There is no price change. The correction requires separate exact owner approval.

## Verified contracts and remaining controls

Production migration ledger 277 and the PR #617 Review Queue RPC fingerprint were independently verified. Retailer 17 has zero registered refresh profiles, zero enabled producers and zero unexpired write approvals at the checkpoint. Automatic refresh remains disabled.

The policy change is on [draft PR #618](https://github.com/SupplementScout/supplementscout/pull/618) for separate release approval. No production migration or deployment is included.

## Execution evidence

- [Production publication receipts](PPLABS-1270-PRODUCTION-PUBLICATION-2026-12-10.json)
- [Public exact-pack verification](PPLABS-1270-EXACT-PUBLIC-VERIFICATION-2026-12-10.json)
- [Cross-retailer policy audit](PPLABS-1270-EXISTING-CATALOGUE-POLICY-AUDIT-2026-12-10.json)
- [Eight peptide identity decisions](PPLABS-1270-HISTORICAL-PEPTIDE-REVIEW-2026-12-10.json)
- [Commercial efficiency and remaining workload](PPLABS-1270-COMMERCIAL-EFFICIENCY-2026-12-10.json)
- [Variant-level catalogue disposition](PPLABS-1270-CATALOGUE-DISPOSITION-2026-12-10.json)

Guarded execution from origin/main `3292e333db6e017f15e66672ae9650081c876c57` used the isolated execution worktree `C:/Projects/supplementscout/.worktrees/pplabs-main-20261210-1073`. Pending package references preserve their exact ignored artifact paths under `tmp/retailer-feeds/pplabs/production-expansion-qualification-20261209/owner-next-1223/`. Restricted execution artefacts remain local.
