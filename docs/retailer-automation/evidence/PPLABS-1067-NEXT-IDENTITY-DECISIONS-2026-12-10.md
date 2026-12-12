# PPLabs catalogue checkpoint and owner decisions

On 10 December 2026, production retailer 17 reached **1,067 offers**. Independent readback found **888 in stock and 179 out of stock**. The 09:11 UTC UK Shopify snapshot held 1,084 products and 2,689 variants. Published coverage was 39.68%. [Independent production receipt](PPLABS-1067-PRODUCTION-PUBLICATION-2026-12-10.json)

## Published and verified

| Approved scope | Published | In stock | Out of stock | Canonical products added | Canonical variants added |
|---|---:|---:|---:|---:|---:|
| A. Siblings on verified families | 58 of 64 | 26 | 32 | 0 | 58 |
| B. Presentation-dependent variants | 12 of 12 | 12 | 0 | 0 | 12 |
| C. Exact existing targets | 7 of 7 | 6 | 1 | 0 | 0 |
| D. New families and variants | 20 of 20 | 15 | 5 | 6 | 20 |

The 97 new offers each have one new mapping and one initial price-history row. Independent readback confirmed identities, prices, availability, shipping and delivered totals. The final checks found zero duplicate bindings and zero additional writes on all 97 replays. Public pages displayed 59 in-stock offers and suppressed all 38 out-of-stock offers. The direct and tracked URLs preserved the same exact Shopify variant ID, with one BixGrow parameter on each tracked URL. Only SupplementScout product pages were requested during public checks.

The 12 live presentation checks covered every selected variant. Both Optimum 480 g selections showed 480 g. The four USN selections showed 2 kg. The four PER4M boxes showed 20 sticks at 6.1 g each and 122 g total. The checks covered delivered prices, comparison scope, affiliate destinations and structured data, including expected suppression on mixed-pack pages. [All 12 live checks and Vercel measurements](PPLABS-1067-PRESENTATION-LIVE-2026-12-10.json)

Naughty Boy Energy Fizzy Peach Sweets SKU NAU197 was independently verified as the 390 g Energy pre-workout, with 30 servings of 13 g. Offer 5834 uses canonical product 778 and variant 971. The separate Naughty Boy Hydration identity and eight existing barcode conflicts remain held. [Trade SKU evidence](https://www.tropicanawholesale.com/shop-by-brand/Naughty-Boy/Naughty-Boy-Energy-390g-Pick-N-Mix/) [Independent 30-serving evidence](https://www.dolphinfitness.co.uk/en/naughty-boy-energy-pre-workout-30-servings/351467/fizzy-peach-sweets)

The six Fighter Shots formulations differed from the live Ginger Beetroot anchor. Ginger Collagen, Ginger + Turmeric + Carrot, Ginger, Ginger Manuka Honey, Ginger Pomegranate and Ginger Turmeric need separate product-identity decisions. All previous barcode, physical-pack and formulation holds were preserved. [Retailer range](https://fightershots.co.uk/en-it/pages/our-stockists) [Independent trade range](https://www.tropicanawholesale.com/shop-by-category/Immune-Support/Fighter-Shots-12x60ml/)

The three separately approved stock changes moved offers 5549, 5662 and 5667 from in stock to out of stock. Postflight confirmed identical prices, shipping, history and identities, public suppression for all three, zero residual unused approvals and zero additional writes on replay. The updates used the approved plan timestamps and current Shopify status was checked before applying them.

## Pending approvals

| Owner decision | Count | SHA-256 |
|---|---:|---|
| [Identity for siblings on the six live anchors](PPLABS-1067-DEPENDENT-IDENTITY-2026-12-10.json) | 21 | `dd48adf221389e5157f9f1c41607c1e1ff3ee3f9e4cd62214d3d28853728f50b` |
| [Publication of the 21 live-anchor siblings](PPLABS-1067-DEPENDENT-APPROVAL-2026-12-10.json) | 21 | `058e033638dfad0376f9db6482016fa08744ca08b46a113d3609f1521aef75e3` |
| [Identity of the immediate ranked commercial candidates](PPLABS-1067-COMMERCIAL-IDENTITY-2026-12-10.json) | 25 | `d17b3c36f5be8db3d423ac23e89532fc2158c16f5e8f5ab0b9d722bc58e451ef` |
| [Publication on exact existing variants](PPLABS-1067-COMMERCIAL-EXISTING-APPROVAL-2026-12-10.json) | 7 | `de364b436d1def6696b1748c5e137e92df4ea9f7a4ddb4adf84426ad953de908` |
| [Publication of creation plans](PPLABS-1067-COMMERCIAL-CREATION-APPROVAL-2026-12-10.json) | 18 | `3d10bd840ad44a3a0f2eecf21dbfadd8498ffa7492f612580f95d943ea9dbf38` |
| [Stock-only update for offer 5545](PPLABS-1067-COOKIE-DOUGH-STOCK-APPROVAL-2026-12-10.json) | 1 | `879a95e4ad0dff077f1ee79d1992db29ba809d51e26c06322eb73b560f12aa96` |
| [Manual V4 stock alias rebinding proposal for offer 5471](PPLABS-1067-LEMON-DROP-STOCK-IDENTITY-PROPOSAL-2026-12-10.json) | 1 | `791f9c4b910575b9132aab208d6d6dc8762c9beae2c572fc606d1e65f3c4085f` |

The 46 publication plans are sealed and passed the protected V2 read-only validator and exact-flavour, source, URL, manifest, CSV and dry-run checks. If all 46 are approved and still pass fresh checks, they add 46 mappings, offers and initial price-history rows, four canonical products and 39 canonical variants. At this capture, 40 of the 46 were in stock. Keep package-level execution guards, single-use approvals and independent postflight.

The four proposed pack anchors are Huel Complete Nutrition Bar 12 × 55 g, NutriSport H3avyweight Whey Protein Complex 6 kg, Nutri Vegan Pure Plant Protein 1.2 kg and Alpha Neon Pumped TF 380 g. Their 14 source-backed siblings include 11 in stock and require actual production anchor IDs and independent qualification. Pending owner packages grant no write authority.

Two other exact published variants went out of stock in Shopify. Offer 5545 has a sealed read-only-qualified stock-only package. Offer 5471, CNP Loaded EAA 300 g, preserves the reviewed Lemon Drop to Lemon identity. The V4 manual alias envelope must be freshly bound to the new stock-update source and expected state under exact owner approval.

The raw source capture, subordinate manifests, CSVs and dry runs are preserved locally under `tmp/retailer-feeds/pplabs/production-expansion-qualification-20261209/owner-next-970/`. The checked-in artefacts contain review scopes and hashes.

## Exact publication candidates

| Source family | Native SKU and flavour | Shopify variant | Canonical target | Reviewed dimension | Stock | Resulting action |
|---|---|---|---|---|---|---|
| PhD Nutrition Smart Bar 12 x 64g | PHD173 · choc peanut butter | `60870330548558` | 1587 / new variant | 12 × 64 g | Out of stock | Create same-pack variant |
| PhD Nutrition Smart Bar 12 x 64g | PHD174 · cookies and cream | `60870330581326` | 1587 / new variant | 12 × 64 g | In stock | Create same-pack variant |
| PhD Nutrition Smart Bar 12 x 64g | PHD178 · dark choc raspberry | `60870330614094` | 1587 / new variant | 12 × 64 g | In stock | Create same-pack variant |
| PhD Nutrition Smart Bar 12 x 64g | PHD176 · choc hazelnut | `60870330646862` | 1587 / new variant | 12 × 64 g | In stock | Create same-pack variant |
| PhD Nutrition Smart Bar 12 x 64g | PHD177 · choc brownie | `60870330679630` | 1587 / new variant | 12 × 64 g | Out of stock | Create same-pack variant |
| Refined Nutrition Ultra Beef 2.04kg | RNU112 · green apple | `60943613165902` | 1588 / new variant | 2040 g | In stock | Create same-pack variant |
| Refined Nutrition Ultra Beef 2.04kg | RNU113 · tropical freeze | `60943613198670` | 1588 / new variant | 2040 g | In stock | Create same-pack variant |
| Refined Nutrition Ultra Beef 2.04kg | RNU115 · pineapple | `60943613231438` | 1588 / new variant | 2040 g | In stock | Create same-pack variant |
| Combat Fuel Cream of Rice 1.8kg | COM013 · simply vanilla | `60869753962830` | 1589 / new variant | 1800 g | In stock | Create same-pack variant |
| Combat Fuel Cream of Rice 1.8kg | COM011 · dreamy toffee | `60869753995598` | 1589 / new variant | 1800 g | In stock | Create same-pack variant |
| Combat Fuel Cream of Rice 1.8kg | COM010 · caramel white chocolate | `60869754028366` | 1589 / new variant | 1800 g | In stock | Create same-pack variant |
| Cadence Core Hydration 12 x 330ml | CAD009 · cola | `60943642460494` | 1590 / new variant | 12 × 330 ml | In stock | Create same-pack variant |
| Cadence Core Hydration 12 x 330ml | CAD012 · orange cream soda | `60943642493262` | 1590 / new variant | 12 × 330 ml | In stock | Create same-pack variant |
| Cadence Core Hydration 12 x 330ml | CAD008 · melonberry | `60943642526030` | 1590 / new variant | 12 × 330 ml | In stock | Create same-pack variant |
| Cadence Core Hydration 12 x 330ml | CAD011 · watermelon mojito | `60943642558798` | 1590 / new variant | 12 × 330 ml | In stock | Create same-pack variant |
| Applied Nutrition NA.11 Hydration 12 x 330ml | APP647 · frozen berries | `60943765504334` | 1591 / new variant | 12 × 330 ml | In stock | Create same-pack variant |
| Applied Nutrition NA.11 Hydration 12 x 330ml | APP649 · orange and strawberry | `60943765537102` | 1591 / new variant | 12 × 330 ml | In stock | Create same-pack variant |
| Applied Nutrition NA.11 Hydration 12 x 330ml | APP646 · citrus twist | `60963998925134` | 1591 / new variant | 12 × 330 ml | In stock | Create same-pack variant |
| Atlas Superweight Gainer 1500 5kg | ATL006 · chocolate | `60870326813006` | 1592 / new variant | 5000 g | In stock | Create same-pack variant |
| Atlas Superweight Gainer 1500 5kg | ATL005 · banana | `60870326845774` | 1592 / new variant | 5000 g | In stock | Create same-pack variant |
| Atlas Superweight Gainer 1500 5kg | ATL008 · vanilla | `60870326878542` | 1592 / new variant | 5000 g | In stock | Create same-pack variant |
| Bloom Greens 180g | OOM009 · Strawberry Kiwi | `60943597338958` | 1290 / 3868 | 180 g | In stock | Map existing variant |
| Bloom Greens 180g | OOM008 · Berry | `61444694212942` | 1290 / 3770 | 180 g | In stock | Map existing variant |
| Bloom Greens 180g | OOM007 · Mango | `61444694245710` | 1290 / 3866 | 180 g | In stock | Map existing variant |
| Bloom Greens 180g | OOM010 · Original | `61444694278478` | 1290 / 3867 | 180 g | In stock | Map existing variant |
| Trained By JP EAA + Hydration 300g | TBJ021 · Sour Watermelon | `60943842574670` | 856 / 1280 | 300 g | In stock | Map existing variant |
| 10X Athletic PUMP Non-Stim Pre Workout 50 servings | 10X023 · Cobra Ki | `60870224609614` | 756 / 1974 | 50 servings (600 g) | In stock | Map existing variant |
| 10X Athletic PUMP Non-Stim Pre Workout 50 servings | 10X026 · Apple Attack | `60870224642382` | 756 / 885 | 50 servings (600 g) | In stock | Map existing variant |
| Huel Complete Nutrition Bar 12 x 55g | HUE027 · Chocolate Caramel | `60920644632910` | New reviewed family | 12 × 55 g | In stock | Create pack family and anchor |
| NutriSport H3avyweight Whey Protein Complex 6kg | NSP178 · Chocolate | `60935490175310` | New reviewed family | 6000 g | In stock | Create pack family and anchor |
| Nutri Vegan Pure Plant Protein 1.2kg | NSP206 · Vanilla | `60870328648014` | New reviewed family | 1200 g | In stock | Create pack family and anchor |
| Alpha Neon Pumped TF 380g | NEO023 · Cherry Cola | `60870329532750` | New reviewed family | 380 g | In stock | Create pack family and anchor |
| Trained By JP EAA + Hydration 300g | TBJ018 · Fizzy Cola | `60943842607438` | 856 / new variant | 300 g | In stock | Create same-pack variant |
| Trained By JP EAA + Hydration 300g | TBJ017 · Sour Peach Ring | `60943842672974` | 856 / new variant | 300 g | In stock | Create same-pack variant |
| Trained By JP EAA + Hydration 300g | TBJ020 · Sour Cherry | `60943842705742` | 856 / new variant | 300 g | Out of stock | Create same-pack variant |
| Gorillalpha Thriller Juice Pre-Workout 520g | GOR043 · Raspberry & Lemonade Slushy | `60730755449166` | 1421 / new variant | 520 g | Out of stock | Create same-pack variant |
| Mutant GEAAR 30 servings | MUT125 · Peach Mango | `60835596140878` | 776 / new variant | 30 servings (378 g) | In stock | Create same-pack variant |
| Mutant GEAAR 30 servings | MUT128 · Rocket Pop | `60835596173646` | 776 / new variant | 30 servings (378 g) | In stock | Create same-pack variant |
| Mutant GEAAR 30 servings | MUT124 · Tropical Fruit Punch | `60835596206414` | 776 / new variant | 30 servings (378 g) | In stock | Create same-pack variant |
| Mutant GEAAR 30 servings | MUT126 · Blue Raspberry | `60835596271950` | 776 / new variant | 30 servings (378 g) | In stock | Create same-pack variant |
| 10X Athletic PUMP Non-Stim Pre Workout 50 servings | 10X028 · Wreck It Raz | `60870224544078` | 756 / new variant | 50 servings (600 g) | Out of stock | Create same-pack variant |
| 10X Athletic PUMP Non-Stim Pre Workout 50 servings | 10X024 · Fruit Bomb | `60870224576846` | 756 / new variant | 50 servings (600 g) | In stock | Create same-pack variant |
| 10X Athletic PUMP Non-Stim Pre Workout 50 servings | 10X029 · Loco Limon | `60870224675150` | 756 / new variant | 50 servings (600 g) | In stock | Create same-pack variant |
| 10X Athletic PUMP Non-Stim Pre Workout 50 servings | 10X027 · Peach Purge | `60870224707918` | 756 / new variant | 50 servings (600 g) | In stock | Create same-pack variant |
| NXT Nutrition Beef Protein Isolate 1.8kg | NXT039 · Blue Coconut | `60727026188622` | 1370 / new variant | 1800 g | Out of stock | Create same-pack variant |
| Darkstims Pump V2 Stim-Free Pre-Workout 520g | DRK025 · Cherry | `61448647016782` | 1275 / new variant | 520 g | In stock | Create same-pack variant |

## Shopify catalogue disposition

| Disposition | Variants | Shopify in stock |
|---|---:|---:|
| Already published | 1,067 | 886 |
| Exact existing targets awaiting publication | 7 | 7 |
| Missing variants on existing families | 35 | 29 |
| Genuine missing canonical families | 18 | 15 |
| Alias review | 56 | 46 |
| Unresolved formulation, barcode or pack conflicts | 37 | 35 |
| Duplicate source identities | 2 | 0 |
| Policy exclusions | 0 | 0 |
| Insufficient evidence | 1,467 | 1,201 |

Shopify lists 1,622 unpublished variants, including 1,333 currently available. This includes 40 in-stock variants in the sealed packages and 11 in-stock variants awaiting new anchor binding. Two merchant records reuse the same SKU under distinct source variant IDs. The shared catalogue policy classifier identified zero hard exclusions from this capture. Historical ambiguous potential matches stayed in the evidence review categories. [Catalogue breakdown and counting basis](PPLABS-1067-CATALOGUE-BREAKDOWN-2026-12-10.json)

## Release and activation boundaries

PR #615 remains draft. The conflict resolution preserves the production ledger at 277, the deployed PR #617 Review Queue RPC and the staging-only V3 restriction. The branch deployment opt-out remains enabled. PR #616 continues serving the same production commit. Automatic PPLabs refresh remains disabled, with zero registered profiles and zero enabled observation producers.

Vercel warm median TTFB on the existing deployment was 751 ms for USN (8 observations), 1,218 ms for PER4M sticks (9), and 1,661 ms for Optimum (9). Earlier comparable medians were 703 ms (2), 1,205 ms (2), and 1,516 ms (4). Recent cold observations were 1,996 ms for USN and 2,962 ms for Optimum, each based on one request. The available samples provide no reliable sustained trend. No additional monitoring or infrastructure was purchased.
