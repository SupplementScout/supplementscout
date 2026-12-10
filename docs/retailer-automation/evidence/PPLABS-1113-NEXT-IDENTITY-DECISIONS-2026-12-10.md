# PPLabs catalogue checkpoint and next owner decisions

On 10 December 2026, independent production readback confirmed **1,113 offers**, **927 stored in stock** and **186 out of stock** for retailer 17. The latest UK Shopify capture contained 1,084 products and 2,689 variants, giving 41.39% published coverage. [Production receipt](PPLABS-1113-PRODUCTION-PUBLICATION-2026-12-10.json)

## Production publication

| Approved operation | Completed | Verified production effect |
|---|---:|---|
| A. Bound siblings | 21 of 21 | 21 variants, mappings, offers and initial price-history rows |
| B. Exact existing targets | 7 of 7 | 7 mappings, offers and initial price-history rows |
| C. Commercial creations | 18 of 18 | 4 canonical products, 18 variants, mappings, offers and initial price-history rows |
| D. PER4M Cookie Dough stock | 1 of 1 | Offer 5545 is out of stock at the same £44.84 and £47.33 delivered price |
| E. CNP Lemon Drop stock | Prepared | Existing offer 5471 has a protected-read-only-qualified V4 plan and awaits exact execution approval |

The full delta is 46 new mappings, offers and initial history rows, four products and 39 variants. All 47 applied single-use approvals rejected replay with zero additional writes. Compared with the starting production snapshot, 1,066 existing offer records were identical. Offer 5545 changed stock status and freshness only. Its public purchase link is suppressed.

All 46 individual public product pages displayed the selected canonical variant and pack or serving count. The 40 in-stock offers displayed the correct delivered price and purchase link. The six unavailable offers suppressed their purchase links. Stored destinations preserve the exact Shopify variant ID and exactly one BixGrow parameter. Separate direct URLs were verified. The 10X PUMP and Mutant GEAAR selections use serving-based labels at 50 and 30 servings. The corresponding 600 g and 378 g sizes are supported by the reviewed source facts, with no separate gram value visible on those pages. [46 individual public checks](PPLABS-1113-EXACT-PUBLIC-VERIFICATION-2026-12-10.json)

Offer 5471 retains the existing Lemon Drop to Lemon equivalence for CNP Loaded EAA 300 g. The stock-only plan binds the current identity, source, before-state, £21.43 price and £23.92 delivered total. Separate exact execution approval is required for `f4b3b39b22423fcef1d06745e3d74fff65119b26a401074860107133519d8d74`. [Sealed execution package](PPLABS-1113-LEMON-DROP-STOCK-EXECUTION-APPROVAL-2026-12-10.json)

## Next grouped publication scope

The largest immediately reviewable scope is **57 offers**, including **50 in stock**. The consolidated index SHA-256 is `4744ca17d01f39ac7ddcf2b700a584fae3378ce616474667b65d365d1de7f94e`. It binds each identity file and publication package. Exact owner identity and publication approval, fresh source and before-state, single-use per-batch controls and independent readback are required. If all 57 pass, the cumulative verified scope rises to 1,170 offers, with no scope for the separate stock correction. [Consolidated approval index](PPLABS-1113-CONSOLIDATED-NEXT-APPROVAL-2026-12-10.json)

| Identity scope | Rows | In stock | Products added | Variants added | Identity SHA-256 |
|---|---:|---:|---:|---:|---|
| [Live-anchor dependents](PPLABS-1113-DEPENDENT-IDENTITY-2026-12-10.json) | 14 | 11 | 0 | 14 | `a0ba4c75dd96f06979211384610e22bf153fc72ad71fb0fd748c55b877b527f9` |
| [Fighter Shots distinct formulations](PPLABS-1113-FIGHTER-SHOTS-IDENTITY-2026-12-10.json) | 6 | 5 | 6 | 6 | `b3ce51bf935dfa6377a9d086bacf90f2fc02ff7ccf1db8e3b8450c45b757bec8` |
| [Ranked commercial families](PPLABS-1113-RANKED-FAMILIES-IDENTITY-2026-12-10.json) | 28 | 25 | 16 | 19 | `8ca6fa63bcaa588b453afb7adc25adbf1a15d62c65ebec255b7c27a5efbb502b` |
| [Further ranked commercial families](PPLABS-1113-RANKED-FAMILIES-B-IDENTITY-2026-12-10.json) | 9 | 9 | 2 | 4 | `5f8ce45ebd3c731cf11c877a2754b1fe6a7ec76895d261ff042f486dfdc7d3a6` |

| Publication package | Offers | SHA-256 |
|---|---:|---|
| [14 siblings](PPLABS-1113-DEPENDENT-APPROVAL-2026-12-10.json) | 14 | `dc764839b3087b9aacf4acade06deed2a50ea06a525633d08b04241462fb5274` |
| [6 distinct Fighter Shots formulations](PPLABS-1113-FIGHTER-SHOTS-APPROVAL-2026-12-10.json) | 6 | `716a2eaad3ff8525cb75014666c8b9d8209a3b456b895b266b044e9349d8b4b8` |
| [Ranked exact existing targets](PPLABS-1113-RANKED-EXISTING-APPROVAL-2026-12-10.json) | 9 | `83fecbb58dbf61525d1bb2a60dc711a02871d54d8b81d0b7491baa31a4d35716` |
| [Ranked missing variants](PPLABS-1113-RANKED-MISSING-VARIANTS-APPROVAL-2026-12-10.json) | 3 | `1bf04ccb641eb85bc597db54e320938f071e348968ae6d42f78fb3728923b135` |
| [Ranked new pack anchors](PPLABS-1113-RANKED-ANCHORS-APPROVAL-2026-12-10.json) | 16 | `64ce7afa98a3ed4b9fce48035f46dd35992eeec0606996a3ab49fade5b94cda6` |
| [Further exact existing targets](PPLABS-1113-RANKED-B-EXISTING-APPROVAL-2026-12-10.json) | 5 | `842ca2207ca9c449061778498951b0386fcdcd935d49803c888322472859b59a` |
| [Further missing variants](PPLABS-1113-RANKED-B-MISSING-VARIANTS-APPROVAL-2026-12-10.json) | 2 | `67ff465fca9b378ba448e754454c70a13a70006dd2726bd1da57b65086aefa67` |
| [Further new pack anchors](PPLABS-1113-RANKED-B-ANCHORS-APPROVAL-2026-12-10.json) | 2 | `18e516c45b49405fba81f99a7fa27b8ead66e7064da9dd83d12c49aead019465` |

The four independently read production anchors are Huel Complete Nutrition Bar box of 12 × 55 g (1593), NutriSport H3avyweight Whey Complex 6 kg (1594), Nutri Vegan Pure Plant Protein 1.2 kg (1595) and Alpha Neon Pumped TF 380 g (1596). All 14 known siblings passed read-only qualification, with 11 in stock. The Huel saleable carton and exact Alpha Neon formulation were preserved.

The shared canonical matcher screened 948 current unpublished Shopify parents. Detailed evidence review covered 52 ranked families and 144 variants, separate from the Fighter Shots review. The ranked pass produced 37 qualified offers, 34 in stock. It also found 38 reasonable siblings, 35 in stock, that need live anchor IDs. Exact trade SKUs exposed physical discrepancies, including four NXT BCAA, Glutamine and Vitamin D rows marketed under a 360 g heading with 300 g supplier labels. The Optimum Chocolate Peanut Butter source states 768 g against a 780 g target. Both remain held. The shared matcher alone produced seven prospective existing matches, several of which have count-default or physical-pack conflicts. Those cannot support a 150–250 row publication batch today. The evidence-backed path is 57 immediate plans, followed by independent binding and protected qualification of the 38 siblings.

## Fighter Shots formulation decisions

The only existing canonical Fighter Shots product found is the 12 × 60 ml Ginger Beetroot anchor under product 1582. Each of the following six saleable cases warrants its own canonical product under the existing reviewed V2 structure. Their native Shopify selection and shared source parent stay intact. The scope has no nutrition claims or copied ingredient values. [Manufacturer and trade identity proof](PPLABS-1113-FIGHTER-SHOTS-IDENTITY-2026-12-10.json)

| SKU | Proposed formulation | Basis | Stock |
|---|---|---|---|
| FIG003 | Fighter Shots Ginger + Marine Collagen 12 x 60ml | Hydrolysed marine collagen is a distinct active and adds a fish allergen. | In stock |
| FIG001 | Fighter Shots Carrot + Ginger + Turmeric 12 x 60ml | Carrot and turmeric with ginger and black pepper, a separate honey-free formulation. | In stock |
| FIG002 | Fighter Shots Original Ginger 12 x 60ml | Ginger, lemon and honey formulation without the beetroot, collagen, added D3 or turmeric used in other products. | In stock |
| FIG005 | Fighter Shots Ginger + Manuka Honey 12 x 60ml | MGO50+ Manuka honey is explicitly part of the named formulation, distinct from the ordinary honey in the base Ginger Shot. | In stock |
| FIG007 | Fighter Shots Ginger + Pomegranate + Vitamin D3 12 x 60ml | Pomegranate and added vitamin D3 are identified in both the merchant and manufacturer evidence. Exact ingredient ratios and quantities require label confirmation. | Out of stock |
| FIG004 | Fighter Shots Ginger + Turmeric 12 x 60ml | Turmeric, ginger and honey formulation, distinct from the carrot-based, honey-free formula. | In stock |

## Exact planned offer rows

| Product or pack | Shopify SKU / ID | Canonical product / variant | Pack | Stock | Action |
|---|---|---|---|---|---|
| Huel Complete Nutrition Bar 12 x 55g / chocolate fudge brownie | HUE028 / `60920644665678` | 1593 / new variant | 12 × 55 g | In stock | Create variant on existing family |
| Huel Complete Nutrition Bar 12 x 55g / dark chocolate and raspberry | HUE029 / `60920644698446` | 1593 / new variant | 12 × 55 g | In stock | Create variant on existing family |
| Huel Complete Nutrition Bar 12 x 55g / chocolate cookie dough | HUE030 / `60920644731214` | 1593 / new variant | 12 × 55 g | In stock | Create variant on existing family |
| NutriSport H3avyweight Whey Protein Complex 6kg / vanilla | NSP180 / `60935490208078` | 1594 / new variant | 6000 g | In stock | Create variant on existing family |
| NutriSport H3avyweight Whey Protein Complex 6kg / strawberry | NSP179 / `60935490240846` | 1594 / new variant | 6000 g | In stock | Create variant on existing family |
| NutriSport H3avyweight Whey Protein Complex 6kg / banana | NSP177 / `60935490273614` | 1594 / new variant | 6000 g | In stock | Create variant on existing family |
| Nutri Vegan Pure Plant Protein 1.2kg / strawberry | NSP205 / `60870328549710` | 1595 / new variant | 1200 g | Out of stock | Create variant on existing family |
| Nutri Vegan Pure Plant Protein 1.2kg / chocolate | NSP204 / `60870328582478` | 1595 / new variant | 1200 g | Out of stock | Create variant on existing family |
| Nutri Vegan Pure Plant Protein 1.2kg / banana | NSP203 / `60870328615246` | 1595 / new variant | 1200 g | Out of stock | Create variant on existing family |
| Nutri Vegan Pure Plant Protein 1.2kg / unflavoured | NSP208 / `60870328680782` | 1595 / new variant | 1200 g | In stock | Create variant on existing family |
| Nutri Vegan Pure Plant Protein 1.2kg / raspberry | NSP207 / `60870328713550` | 1595 / new variant | 1200 g | In stock | Create variant on existing family |
| Alpha Neon Pumped TF 380g / energy | NEO021 / `60870329565518` | 1596 / new variant | 380 g | In stock | Create variant on existing family |
| Alpha Neon Pumped TF 380g / rainbow candy | NEO020 / `60870329598286` | 1596 / new variant | 380 g | In stock | Create variant on existing family |
| Alpha Neon Pumped TF 380g / raspberry lemonade | NEO022 / `60870329631054` | 1596 / new variant | 380 g | In stock | Create variant on existing family |
| Fighter Shots Ginger + Marine Collagen 12 x 60ml / ginger collagen | FIG003 / `60870228705614` | New family | 12 × 60 ml | In stock | Create separate family and anchor |
| Fighter Shots Carrot + Ginger + Turmeric 12 x 60ml / ginger turmeric carrot | FIG001 / `60870228738382` | New family | 12 × 60 ml | In stock | Create separate family and anchor |
| Fighter Shots Original Ginger 12 x 60ml / ginger | FIG002 / `60870228771150` | New family | 12 × 60 ml | In stock | Create separate family and anchor |
| Fighter Shots Ginger + Manuka Honey 12 x 60ml / ginger manuka honey | FIG005 / `60870228803918` | New family | 12 × 60 ml | In stock | Create separate family and anchor |
| Fighter Shots Ginger + Pomegranate + Vitamin D3 12 x 60ml / ginger pomegranate | FIG007 / `60870228836686` | New family | 12 × 60 ml | Out of stock | Create separate family and anchor |
| Fighter Shots Ginger + Turmeric 12 x 60ml / ginger turmeric | FIG004 / `60870228869454` | New family | 12 × 60 ml | In stock | Create separate family and anchor |
| Applied Nutrition Pump 3G Zero Stim 375g / fruit burst | APP225 / `60943858827598` | 744 / 815 | 375 g | In stock | Map exact existing variant |
| PER4M Egg White Protein 1.8kg / caramel biscuit | PER258 / `60870328910158` | 843 / 1222 | 1800 g | In stock | Map exact existing variant |
| PER4M Egg White Protein 1.8kg / white chocolate hazelnut | PER259 / `60975860646222` | 843 / 1224 | 1800 g | In stock | Map exact existing variant |
| PER4M Egg White Protein 1.8kg / double chocolate | PER257 / `60975860678990` | 843 / 2770 | 1800 g | Out of stock | Map exact existing variant |
| PER4M Egg White Protein 1.8kg / strawberry creme | PER255 / `60975860711758` | 843 / 3231 | 1800 g | Out of stock | Map exact existing variant |
| USN Blue Lab 100% Whey Premium Protein 2kg / salted caramel | USN263 / `60943764422990` | 11 / 1720 | 2000 g | In stock | Map exact existing variant |
| USN Blue Lab 100% Whey Premium Protein 2kg / caramel popcorn | USN314 / `60943764455758` | 11 / 1721 | 2000 g | In stock | Map exact existing variant |
| USN Blue Lab 100% Whey Premium Protein 2kg / vanilla | USN043 / `60943764488526` | 11 / 1714 | 2000 g | In stock | Map exact existing variant |
| Mutant Mass (Mass Gainer) 2.27kg / vanilla-ice-cream | MUT069 / `60943557624142` | 517 / 1973 | 2270 g | In stock | Map exact existing variant |
| NXT Nutrition Beef Protein Isolate Professional 1.8kg / ice burst | NXT225 / `60870226051406` | 1535 / new variant | 1800 g | In stock | Create variant on existing family |
| Strom Sports LipidMax 400g / mango | STM053 / `60943822061902` | 929 / new variant | 400 g | In stock | Create variant on existing family |
| PhD Nutrition Diet Whey 2kg / belgian chocolate | PHD038 / `60870227886414` | 1234 / new variant | 2000 g | Out of stock | Create variant on existing family |
| Trained By JP Performance Fuel Intra Workout 1kg / orange and mango | TBJ065 / `60943906439502` | New family | 1000 g | In stock | Create separate family and anchor |
| Applied Nutrition Endurance Recovery 1.5kg / strawberry | APP285 / `60943823536462` | New family | 1500 g | In stock | Create separate family and anchor |
| USN Diet Fuel Ultralean 2kg / vanilla | USN064 / `60870329893198` | New family | 2000 g | In stock | Create separate family and anchor |
| Applied Nutrition Protein Crunch Bar 12 x 62g / white chocolate caramel | APP300 / `60943617392974` | New family | 12 × 62 g | In stock | Create separate family and anchor |
| Warrior Creatine Protein Bars 12 x 75g / chocolate peanut | WAR173 / `60720079733070` | New family | 12 × 75 g | In stock | Create separate family and anchor |
| QNT Delicious Whey Shake Tetra 12 x 330ml / chocolate | QNT010 / `60870342574414` | New family | 12 × 330 ml | In stock | Create separate family and anchor |
| Conteh Sports The Stim 255g / blue slush | CON056 / `60870321668430` | New family | 255 g | In stock | Create separate family and anchor |
| Mountain Joe's Protein Brownie 10 x 60g / white chocolate blondie | MOU013 / `60870334415182` | New family | 10 × 60 g | In stock | Create separate family and anchor |
| Misfits Plant-Based Protein Bar 15 x 50g / brownie batter | MIS015 / `60943589146958` | New family | 15 × 50 g | In stock | Create separate family and anchor |
| MyProtein Extra Protein Cookie 12 x 75g / double chocolate | MYP300 / `61148354675022` | New family | 12 × 75 g | In stock | Create separate family and anchor |
| Applied Nutrition Hydration+ Electrolyte & Vitamin Powder Sticks 7 x 8g / lemon and lime | APP566 / `60746140320078` | New family | 7 × 8 g | In stock | Create separate family and anchor |
| NXT Nutrition TNT Nuclear 12 x 330ml / ice burst | NXT202 / `60721027645774` | New family | 12 × 330 ml | In stock | Create separate family and anchor |
| NXT Nutrition CRE Hydrate 360g / apple and blackcurrant | NXT166 / `60774254051662` | New family | 360 g | In stock | Create separate family and anchor |
| NutriSport 90+ Protein 4 Phase Blend 1kg / banana | NSP214 / `60943598780750` | New family | 1000 g | In stock | Create separate family and anchor |
| PhD Nutrition Diet Whey 600g / belgian choc | PHD171 / `60870330384718` | New family | 600 g | In stock | Create separate family and anchor |
| MARCHON Whey Protein 900g / chocolate | MCH010 / `60870329401678` | New family | 900 g | In stock | Create separate family and anchor |
| BSN NO-Xplode 390g (New formula) / green burst | BSN061 / `60943823274318` | 292 / 787 | 390 g | In stock | Map exact existing variant |
| BSN NO-Xplode 390g (New formula) / purple power | BSN063 / `60943823307086` | 292 / 788 | 390 g | In stock | Map exact existing variant |
| BSN NO-Xplode 390g (New formula) / red rush | BSN062 / `60943823339854` | 292 / 789 | 390 g | In stock | Map exact existing variant |
| Applied Nutrition Pump 3G Pre-Workout 375g / rainbow unicorn | APP291 / `60870225559886` | 38 / 728 | 375 g | In stock | Map exact existing variant |
| Applied Nutrition Pump 3G Pre-Workout 375g / fruit burst | APP224 / `60870225592654` | 38 / 726 | 375 g | In stock | Map exact existing variant |
| Optimum Nutrition Gold Standard 100% Whey Protein 780g / banana cream | OPT302 / `60943583281486` | 1371 / new variant | 780 g | In stock | Create variant on existing family |
| Optimum Nutrition Gold Standard 100% Whey Protein 780g / delicious strawberry | OPT297 / `60943583314254` | 1371 / new variant | 780 g | In stock | Create variant on existing family |
| Pharma Grade PUMP 400g / blue raz | GRA006 / `60943836938574` | New family | 400 g | In stock | Create separate family and anchor |
| UFIT 50g High Protein Milkshake 8 x 500ml / white chocolate | UFT041 / `60714123886926` | New family | 8 × 500 ml | In stock | Create separate family and anchor |

## Remaining catalogue

| Disposition | Variants | In stock at Shopify |
|---|---:|---:|
| Already published | 1,113 | 926 |
| Exact existing canonical matches awaiting approval | 14 | 12 |
| Bounded brand or family alias review | 30 | 28 |
| Flavour alias review | 33 | 24 |
| Missing variants on existing families | 19 | 15 |
| Genuine missing canonical families | 56 | 53 |
| Separate or unresolved formulations | 13 | 12 |
| Physical pack, count or barcode conflicts | 39 | 36 |
| Duplicate source identities | 2 | 0 |
| Commercial scope holds or policy review | 80 | 74 |
| Insufficient evidence | 1,290 | 1,038 |

There are 1,576 unpublished variants, 1,292 in stock at Shopify. The remaining difference between Shopify stock and production is offer 5471. The 56 missing-family rows include 18 qualified anchors and 38 evidence-backed siblings. Six qualified Fighter Shots formulations appear under separate formulations. [Complete disposition](PPLABS-1113-CATALOGUE-BREAKDOWN-2026-12-10.json)

The historical 80 counted 72 accessories outside supplement priorities and eight peptide reviews. All 80 variants remain in Shopify and none has been published. The original projection also flagged three already-published accessories outside that count. Seven peptide reviews remain deferred. The CNP Pro Peptide 900 g Chocolate listing is now recognised by the current classification as a protein powder and remains held for identity review. There are zero confirmed current hard policy exclusions. [Historical source-ID reconciliation](PPLABS-1113-POLICY-RECONCILIATION-2026-12-10.json)

## Unsent label request for the Naughty Boy Hydration conflicts

Hi Dean, could you send front and back photos of the same current 255 g Naughty Boy Hydration tub for each SKU below? Please include the flavour name, net weight and readable barcode digits, and let us know if these SKUs currently ship from more than one packaging or formulation run.

- NAU214 Summer Fruits
- NAU207 Strawberry Kiwi
- NAU213 Blueberry Pineapple
- NAU211 Candy Bubblegum
- NAU212 Pink Lemonade
- NAU209 Strawberry Mango
- NAU216 Pick N Mix
- NAU208 Cherry Mango
- NAU215 Fizzy Peach Sweets
- NAU219 Cocomelon

The eight existing offers and their empty GTINs remain intact. Fizzy Peach Sweets and Cocomelon remain held. The exact SKU list, source variant IDs and conflicting barcode observations are available for review. [Barcode evidence and unsent request](PPLABS-1113-HYDRATION-LABEL-REVIEW-2026-12-10.json)

## Repository and operational state

PR #615 stays draft. Production remains on the existing release, with migration ledger 277 and the PR #617 Review Queue RPC optimisation preserved. Automatic PPLabs refresh has zero registered profiles and zero enabled observation producers. This checkpoint adds no runtime code, deployment, dependencies, infrastructure or recurring costs.

The restricted local source snapshots, dry runs, CSVs, manifests and execution receipts are preserved under `tmp/retailer-feeds/pplabs/production-expansion-qualification-20261209/owner-next-1067/`. The committed scopes and evidence omit approval IDs and credentials.
