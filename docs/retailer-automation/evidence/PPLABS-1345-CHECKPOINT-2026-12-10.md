# PPLabs 1,345-offer production checkpoint

Retailer 17 now has **1,345 offers**, with **1,105 in stock** and **240 out of stock**. The two guarded V4 packages added eleven mappings, eleven offers and eleven initial price-history rows. Existing canonical records and retailer rows remained unchanged. The existing 18 attached offers and 1,036 history rows matched their before-state. Independent replay of all eleven consumed approvals added zero writes. Production ledger 278, PR #617, the Gorillalpha holds and the disabled PPLabs refresh stayed in place.

## Published offers

| SKU | Offer | Canonical product / variant | Item | Shipping | Delivered |
|---|---:|---|---:|---:|---:|
| PER312 | 6128 | 806 / 2812 | £18.32 | £2.49 | £20.81 |
| PER352 | 6129 | 805 / 2811 | £14.09 | £2.49 | £16.58 |
| PER169 | 6130 | 799 / 2883 | £21.14 | £2.49 | £23.63 |
| PER351 | 6131 | 801 / 2794 | £33.74 | £2.49 | £36.23 |
| PER331 | 6132 | 798 / 2793 | £17.61 | £2.49 | £20.10 |
| PER333 | 6133 | 796 / 2882 | £22.94 | £2.49 | £25.43 |
| PER313 | 6134 | 786 / 2880 | £18.32 | £2.49 | £20.81 |
| PER334 | 6135 | 802 / 2795 | £24.29 | £2.49 | £26.78 |
| PER392 | 6136 | 797 / 2792 | £21.14 | £2.49 | £23.63 |
| PER170 | 6137 | 800 / 2893 | £18.32 | £2.49 | £20.81 |
| PER191 | 6138 | 927 / 2927 | £29.69 | £2.49 | £32.18 |

All eleven selected storefront checks returned HTTP 200 and showed the exact pack, item price, shipping, delivered total and relevant serving count or flavour. Both out-of-stock controls suppressed the PPLabs purchase link. Direct and tracked merchant URLs preserve the same Shopify variant, and tracked URLs have exactly one BixGrow parameter. The commercial feed was captured at 2026-12-10T20:49:04.153Z. Raw Shopify options came from the previously reviewed native capture. No outbound link was clicked.

## Remaining PER4M scope

Coverage is **335/353 supplements (94.90%)** and **250/263 source-available supplements (95.06%)**. Eighteen supplements remain unpublished. Thirteen are available at source. The separate Liquid Chalk accessory is also available and held.

### Internal review using retained evidence

| SKU | Product | Physical pack | Flavour | Shopify variant | Stock | Blocker and decisive evidence |
|---|---|---|---|---|---|---|
| PER147 | Per4m Creatine 150g | 150 g | Unflavoured | 60943918137678 | In stock | Exact unflavoured identity still awaits internal review. The 150 g powder and 50 servings are already verified. Use the retained exact PER147 150 g Unflavoured trade evidence and Fit House binding 690 to review the two flavour fields on 680/2989. Use the existing guarded metadata path and obtain separate approval if a change is needed. |

### Exact supplier label or barcode needed

| SKU | Product | Physical pack | Flavour | Shopify variant | Stock | Blocker and decisive evidence |
|---|---|---|---|---|---|---|
| PER039 | Per4m Amino Burn 240g | 240 g | Mango Orange | 60943562375502 | Out of stock | PPLabs has a 240 g Mango Orange SKU. Fit House binding 1155 only confirms Mango Orange and 30 servings. Fit House pack-label photograph showing net weight, or a GTIN linking the attached Fit House pack to the exact 240 g SKU. |
| PER090 | Per4m Plant Protein 2kg | 2 kg | Chocotella/Choconut | 60761308430670 | In stock | The Chocotella/Choconut label has two active canonical candidates, 1481 and 4413. Retail barcode or a current exact 2 kg label that resolves which canonical formulation is sold. |
| PER283 | Per4m Isolate Zero 900g | 900 g | Chocolate Eggs'plosion (Limited Edition) | 60739629547854 | In stock | Trade corroborates 900 g, but the conflicting limited-edition pack label has not been resolved. Current 900 g Isolate Zero limited-edition pack photos and GTIN for PER283. |
| PER284 | Per4m Isolate Zero 2kg | 2 kg | Chocolate Eggs'plosion (Limited Edition) | 60734774640974 | In stock | Trade corroborates 2 kg, but the conflicting limited-edition pack label has not been resolved. Current 2 kg Isolate Zero limited-edition pack photos and GTIN for PER284. |
| PER332 | Per4m Creatine 90 Caps | 90 capsules | No flavour option | 60943629812046 | In stock | Canonical 791/2881 already has 90 capsules and 30 servings. The variant format is unset and the PPLabs feed has no GTIN to corroborate the attached binding. Current exact 90-capsule label or barcode confirming whether it is 5061097260697 and the same 30-serving pack. |

### Unresolved formulation or physical-pack conflict

| SKU | Product | Physical pack | Flavour | Shopify variant | Stock | Blocker and decisive evidence |
|---|---|---|---|---|---|---|
| PER014 | Per4m Isolate Zero 900g | 900 g | Vanilla | 60739629678926 | Out of stock | Trade confirms 900 g Vanilla. Canonical 992 is Vanilla Creme and its format is missing. Variant-specific label or GTIN proving the Vanilla alias and powder identity before any canonical change. |
| PER019 | Per4m Plant Protein 900–908g | 900 g tub | Vanilla | 60870327075150 | Out of stock | Trade confirms the 900 g Vanilla SKU. The candidate canonical flavour is Vanilla Creme. Exact 900 g Vanilla pack and GTIN or a manufacturer confirmation that Vanilla and Vanilla Creme are the same recipe. |
| PER033 | Per4m Plant Protein 900–908g | 908 g stated by source | Chocolate Orange | 61488386474318 | In stock | PPLabs assigns 908 g to the exact Chocolate Orange SKU while trade assigns 900 g. A current PER033 label showing net weight and barcode. |
| PER038 | Per4m Amino Burn 240g | 240 g | Strawberry Lime Twist | 60943562342734 | In stock | The 240 g trade SKU says Strawberry Lime Twist while the canonical flavour omits Twist. Exact pack or formulation panel showing the same recipe, or a matching barcode tying the two labels together. |
| PER086 | Per4m Isolate Zero 900g | 900 g | Strawberry | 60739629121870 | Out of stock | The 900 g trade SKU says Strawberry while the canonical candidate says Strawberry Creme. Exact 900 g Strawberry label and matching barcode or formulation confirmation for the two labels. |
| PER200 | Per4m Advanced Whey Protein 2.01kg – 44 Flavours | 2.01 kg | Chocolate Mochaccino | 60726796157262 | In stock | PPLabs says 2.01 kg while wholesale places the exact Mochaccino SKU under 1.8 kg. Current saleable Chocolate Mochaccino tub with net weight and GTIN. |
| PER281 | Per4m Advanced Whey Protein 900g – 45 Flavours | 900 g | Chocolate Egg'splosion (Limited Edition) | 60793476874574 | In stock | The 900 g Chocolate Egg?splosion identity remains a hypothesis for the limited-edition label and formulation. Current 900 g retail label, GTIN and ingredient or formulation panel for PER281. |
| PER282 | Per4m Advanced Whey Protein 2.01kg – 44 Flavours | 2.01 kg | Chocolate Eggs'plosion (Limited Edition) | 60793468191054 | In stock | PPLabs says 2.01 kg while wholesale places the exact limited-edition SKU under 1.8 kg. Current saleable limited-edition tub with net weight and GTIN. |
| PER394 | PER4M Krill Oil Omega-3 & Astaxanthin 120 Softgels | 120 softgels | No flavour option | 60943921283406 | In stock | PPLabs says 120 softgels. The attached listing describes capsules and the canonical record has only 60 servings. Current SKU-linked label or barcode and serving panel that establish the softgel form, 120-piece pack and 60 servings. |
| PER428 | PER4M Multi-Blend Collagen 301g / 360g | 360 g tub stated by source | Strawberry Blackcurrant | 60943629353294 | In stock | PPLabs and the manufacturer give 360 g. The distributor assigns this exact SKU to 301 g. Current SKU-linked Strawberry Blackcurrant label with net weight and GTIN. |
| PER429 | PER4M Multi-Blend Collagen 301g / 360g | 360 g tub stated by source | Raspberry Cherry | 60973538836814 | Out of stock | PPLabs and the manufacturer give 360 g. The distributor assigns this exact SKU to 301 g. Current SKU-linked Raspberry Cherry label with net weight and GTIN. |
| PER430 | PER4M Multi-Blend Collagen 301g / 360g | 360 g tub stated by source | Apple & Mango | 60943629386062 | In stock | PPLabs and the manufacturer give 360 g. The distributor assigns this exact SKU to 301 g. Current SKU-linked Apple & Mango label with net weight and GTIN. |

### Commercial accessory hold

| SKU | Product | Physical pack | Flavour | Shopify variant | Stock | Blocker and decisive evidence |
|---|---|---|---|---|---|---|
| PER148 | PER4M Liquid Chalk 250ml | 250 ml | No flavour option | 60943947137358 | In stock | Liquid Chalk is a grip accessory outside the supplement priority. Separate owner decision on accessory publication. No supplier evidence needed. |

The bounded PER147 identity review confirmed the source flavour. Existing Fit House binding evidence and the released metadata guards keep execution on hold. The other seventeen supplement variants remain pending exact evidence. Keep Liquid Chalk on its separate accessory hold. The supplier request remains unsent. The latest natural worker is 48502412713 and the latest shared refresh is 48602451449. Neither provides post-#620 scheduled evidence. The existing 10 Reps HTTP 403 hold remains in force.

[Complete family reconciliation](PPLABS-1345-PER4M-FAMILY-RECONCILIATION-2026-12-10.json)

[PER147 decision, commercial coverage and read-only refresh readiness](PPLABS-1345-PER147-COMMERCIAL-REFRESH-READINESS-2026-12-10.md)
