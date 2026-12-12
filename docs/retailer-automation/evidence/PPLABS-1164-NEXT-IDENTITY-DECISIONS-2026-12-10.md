# Precision Performance Labs production checkpoint

Independent production readback on 10 December 2026 confirmed **1,164 offers**, including **971 in stock** and **193 out of stock**. Shopify contained **2,689 variants across 1,084 products**, giving **43.29% published coverage**. [Production receipt](PPLABS-1164-PRODUCTION-PUBLICATION-2026-12-10.json)

## Production changes

| Approved package | Published | Canonical products | Canonical variants |
|---|---:|---:|---:|
| A | 14 | 0 | 14 |
| B | 0 | 0 | 0 |
| C1 | 9 | 0 | 0 |
| C2 | 3 | 0 | 3 |
| C3 | 16 | 16 | 16 |
| D1 | 5 | 0 | 0 |
| D2 | 2 | 0 | 2 |
| D3 | 2 | 2 | 2 |

The seven completed V2 packages added 51 mappings, 51 offers and 51 initial history rows. All 51 plans rejected consumed-approval replay with zero writes. All 51 public pages passed selected-variant and exact-pack checks, including 45 in-stock purchase links at the correct delivered price and suppression for the six unavailable offers. Stored outbound URLs preserved the exact source variant and one BixGrow parameter. Direct source URLs were verified separately. Verification used product-page GETs without opening outbound links. [Public verification](PPLABS-1164-EXACT-PUBLIC-VERIFICATION-2026-12-10.json)

CNP Loaded EAA 300g Lemon, offer 5471, was updated to out of stock. The price remains ?21.43, shipping ?2.49 and delivered price ?23.92. The current alias, mapping and single history row are unchanged. The public purchase link was suppressed and consumed replay added zero writes. The final snapshot matched all other 1,112 pre-existing business rows.

## Live production anchors

- 1597 / 5210 Trained By JP Performance Fuel Intra Workout 1kg
- 1598 / 5211 Applied Nutrition Endurance Recovery 1.5kg
- 1599 / 5212 USN Diet Fuel Ultralean 2kg
- 1600 / 5213 Applied Nutrition Protein Crunch Bar 12 x 62g
- 1601 / 5214 Warrior Creatine Protein Bars 12 x 75g
- 1602 / 5215 QNT Delicious Whey Shake Tetra 12 x 330ml
- 1603 / 5216 Conteh Sports The Stim 255g
- 1604 / 5217 Mountain Joe's Protein Brownie 10 x 60g
- 1605 / 5218 Misfits Plant-Based Protein Bar 15 x 50g
- 1606 / 5219 MyProtein Extra Protein Cookie 12 x 75g
- 1607 / 5220 Applied Nutrition Hydration+ Electrolyte & Vitamin Powder Sticks 7 x 8g
- 1608 / 5221 NXT Nutrition TNT Nuclear 12 x 330ml
- 1609 / 5222 NXT Nutrition CRE Hydrate 360g
- 1610 / 5223 NutriSport 90+ Protein 4 Phase Blend 1kg
- 1611 / 5224 PhD Nutrition Diet Whey 600g
- 1612 / 5225 MARCHON Whey Protein 900g
- 1613 / 5228 Pharma Grade PUMP 400g
- 1614 / 5229 UFIT 50g High Protein Milkshake 8 x 500ml

## Next approval

The pending V2 scope contains **59 offers**, **54 in stock**, with 12 proposed canonical products and 53 proposed variants. All 59 passed individual protected read-only plan validation. Exact approval must bind the [combined index](PPLABS-1164-NEXT-APPROVAL-INDEX-2026-12-10.json) with SHA-256 `dda51851948e54e0807414a25aba9dac0cb472d1edf10c4fd264ed8237248467`.

| Scope | Offers | In stock | Identity SHA-256 | Publication SHA-256 |
|---|---:|---:|---|---|
| Fighter Shots split packages | 6 | 5 | `b3ce51bf935dfa6377a9d086bacf90f2fc02ff7ccf1db8e3b8450c45b757bec8` | [`d79bce9e2630549849c10dd7d813e09cfb08c856c8ba4f233d401cc5fc16695f`](PPLABS-1164-FIGHTER-SHOTS-SPLIT-APPROVAL-2026-12-10.json) |
| Siblings on the 18 live anchors | 37 | 34 | [`c0d3229f083a493f7e48a31709c1d8508f5e045b594536854846916cb11f16fc`](PPLABS-1164-DEPENDENT-IDENTITY-2026-12-10.json) | [`e8977aaa1fc75898ba7af990eb541025578553d865fd9845e9bfea22e54ef498`](PPLABS-1164-DEPENDENT-APPROVAL-2026-12-10.json) |
| Pharma Grade PUMP 400g Sour Gummy | 1 | 1 | [`dde22afafc491d180449534adf3e62f77c4ece128791d15213c2190a0f4b98ee`](PPLABS-1164-DEPENDENT-GRA004-IDENTITY-2026-12-10.json) | [`4f3d43f87da697b198e42b9f16fa018a43f55445be58dbfc02d03ee127bcc7c4`](PPLABS-1164-DEPENDENT-GRA004-APPROVAL-2026-12-10.json) |
| existing targets | 6 | 5 | [`861167a80ffa668ebd121e68325b9fdf7fcfd381bf42f0eba05908f42afecf73`](PPLABS-1164-HIGH-VALUE-IDENTITY-2026-12-10.json) | [`eea3d572e6cb473ae20dbe2f8708148d887389f7007e1197b88be2562e04c4de`](PPLABS-1164-HIGH-VALUE-EXISTING-TARGETS-APPROVAL-2026-12-10.json) |
| existing family variants | 3 | 3 | [`861167a80ffa668ebd121e68325b9fdf7fcfd381bf42f0eba05908f42afecf73`](PPLABS-1164-HIGH-VALUE-IDENTITY-2026-12-10.json) | [`7fc82bf6fb9c69ba97e40ea390871879ecefd54a95af4f5e9ff040d1ebffa74e`](PPLABS-1164-HIGH-VALUE-EXISTING-FAMILY-VARIANTS-APPROVAL-2026-12-10.json) |
| new family anchors | 6 | 6 | [`861167a80ffa668ebd121e68325b9fdf7fcfd381bf42f0eba05908f42afecf73`](PPLABS-1164-HIGH-VALUE-IDENTITY-2026-12-10.json) | [`11ce3b56fd046a63541de9ac05304ad10d5aa0cd6c4d391d594147e6b76c24a4`](PPLABS-1164-HIGH-VALUE-NEW-FAMILY-ANCHORS-APPROVAL-2026-12-10.json) |

Fighter Shots group B published zero offers. One reviewed package cannot open two new anchors for the same source parent. The split readiness packet preserves the six approved 12 ? 60ml formulations, exact prior row and plan fingerprints, and existing Ginger Beetroot product 1582. It requires approval of the six replacement package hashes. The trade evidence establishes the actual 12-unit case. The manufacturer formulation evidence and the six distinct recipes remain separate.

All 38 siblings passed. Pharma Grade PUMP 400g Sour Gummy, GRA004, Shopify variant 60943837004110, passed as a separate plan using the existing importer?s structured flavour, size and powder format fields. The import generated its usual display name. The initial synthetic display-name field had caused the format parser to classify a flavour word as a dosage form.

The fresh high-value read reviewed 13 families and 40 rows. Fifteen cleared protected V2 qualification, including 14 in stock. Thirteen additional exact source rows depend on six reviewed new anchors. The 900g versus 908g PER4M Chocolate Orange conflict, Optimum flavoured creatine formulation scope, XTEND 30 versus 90 servings and the undimensioned Formula 500g canonical default remain held.

All 63 historical aliases were dispositioned across 48 source families. Twenty-eight, including 21 in stock, have evidence-backed exact matches. Thirty-five are held in the alias scope. Two of those have separate V2 missing-variant decisions. Owner identity approval for [`ed5c0a48343a460e0c4fc5fd3bd520e98e91be5dd6919629c3ecc7dbe94cab77`](PPLABS-1164-ALIAS-IDENTITY-DECISIONS-2026-12-10.json) is required before generating the row-specific V4 envelopes. The [proposed 28-row publication scope](PPLABS-1164-ALIAS-V4-PROPOSED-PUBLICATION-2026-12-10.json) has SHA-256 `88024ffe174158b90d3d34dd2a80828b23bbc7565672add813ceba1dfc7fb86b` and would add 28 mappings, offers and initial history rows with zero canonical changes. It still requires a protected dry run and exact publication approval.

## Remaining catalogue

**1,525 unpublished Shopify variants**, **1,247 in stock**. [Full row-by-row disposition](PPLABS-1164-CATALOGUE-DISPOSITION-2026-12-10.json)

| Disposition | Rows | In stock |
|---|---:|---:|
| Bounded brand or family alias review | 25 | 23 |
| Evidence-backed V4 aliases awaiting identity approval | 28 | 21 |
| Qualified ranked missing variants | 3 | 3 |
| Flavour alias review | 8 | 6 |
| Qualified siblings on live anchors | 38 | 35 |
| Separate or unresolved formulations | 7 | 7 |
| Fighter Shots formulations awaiting revised publication approval | 6 | 5 |
| Physical pack, count or barcode conflicts | 39 | 36 |
| Duplicate source identities | 2 | 0 |
| Commercial scope holds or policy review | 80 | 74 |
| Insufficient evidence | 1,264 | 1,016 |
| Source-backed ranked siblings requiring live anchors | 13 | 10 |
| Qualified ranked new pack anchors | 6 | 6 |
| Qualified ranked existing targets | 6 | 5 |

The previous barcode, formula and pack holds and unsent Naughty Boy Hydration label request are preserved. The historical 80 commercial and peptide holds remain unpublished. The seven peptide deferrals and CNP Pro Peptide protein-identity hold retain their existing dispositions.

PR #615 stays draft. The production migration ledger is 277 and the PR #617 Review Queue RPC fingerprint is preserved. PPLabs has zero registered refresh profiles and zero enabled observation producers. This checkpoint requires no runtime, deployment, migration or infrastructure changes. Restricted execution receipts, manifests and source snapshots remain under `tmp/retailer-feeds/pplabs/production-expansion-qualification-20261209/owner-next-1113/`.
