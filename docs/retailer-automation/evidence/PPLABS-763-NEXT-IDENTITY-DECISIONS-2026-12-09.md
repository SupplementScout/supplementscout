# PPLabs production publication and catalogue decisions

Production retailer **17** has **763 verified offers** with **639 in stock** and **124 out of stock**. Published coverage is **28.43%** of 2,684 Shopify variants. 1,921 remain unpublished.

Independent readback verified 87 new mappings, offers and initial history rows each, 3 canonical products and 73 canonical variants. Existing canonical metadata and prior retailer records showed zero mutations. All 87 consumed approvals rejected replay with zero writes. Public checks verified 74 available offers and 13 out-of-stock suppressions.

Stored outbound URLs preserve the Shopify variant ID and exactly one BixGrow parameter. Direct product URLs remain separate. The checks opened no outbound links.

[Production receipt](PPLABS-763-PRODUCTION-PUBLICATION-2026-12-09.json)

## Exact publication scopes

Consolidated SHA-256 `59d46e2b4eb4f76bfa7259c0695beff44a81d6a0ba5b7ba2b5b2c6bae253eaf2`. The mixed profiles applied the selected original plans under their original seals.

| Group | Profile | Added | In stock | Out of stock | Held from profile |
| --- | --- | ---: | ---: | ---: | --- |
| A | cnp-five-approved-exact-alias-v4-paid-1 | 5 | 2 | 3 | None |
| B | frontier-25-production-bound-siblings-v2-paid-1 | 20 | 16 | 4 | None |
| B | frontier-25-production-bound-siblings-v2-paid-2 | 5 | 4 | 1 | None |
| C | next-bulk-commercial-existing-v2-paid-1 | 9 | 8 | 1 | None |
| D | next-bulk-commercial-creation-v2-paid-1 | 19 | 19 | 0 | `60793911214414` |
| D | next-bulk-commercial-creation-v2-paid-2 | 16 | 14 | 2 | `60870225068366`, `60870225101134`, `60943638528334`, `60943638593870` |
| D | next-bulk-commercial-creation-v2-paid-3 | 7 | 5 | 2 | None |
| E | ghost-optimum-additional-variants-v2-paid-1 | 6 | 6 | 0 | `60943561982286`, `60943562015054`, `61487827222862`, `61487827255630` |

The automatic review initially rejected the 82-plan execution because its scope appeared only in an attachment. The owner then confirmed the exact 82 directly in chat. The original seals were retained and fresh Shopify and production checks passed.

## Nine excluded weight decisions

The 676-offer ledger populated its **Source family** column using canonical product names. This table shows the raw Shopify title and canonical family separately.

| Raw Shopify title | Canonical family | Shopify variant | Flavour | Saleable variant |
| --- | --- | --- | --- | --- |
| USN Muscle Fuel Anabolic 2kg | USN Muscle Fuel Anabolic 4kg (296) | `60870225068366` | Vanilla | 2000g powder |
| USN Muscle Fuel Anabolic 2kg | USN Muscle Fuel Anabolic 4kg (296) | `60870225101134` | Cookies & Cream | 2000g powder |
| USN Muscle Fuel Anabolic 2kg | USN Muscle Fuel Anabolic 4kg (296) | `60943638528334` | Caramel Peanut Butter | 2000g powder |
| USN Muscle Fuel Anabolic 2kg | USN Muscle Fuel Anabolic 4kg (296) | `60943638593870` | Chocolate Caramel | 2000g powder |
| Optimum Nutrition Gold Standard 100% Whey 450–480g | Optimum Nutrition Gold Standard 100% Whey 2.27kg (7) | `60943561982286` | Vanilla Ice Cream | 450g powder |
| Optimum Nutrition Gold Standard 100% Whey 450–480g | Optimum Nutrition Gold Standard 100% Whey 2.27kg (7) | `60943562015054` | Banana Cream | 450g powder |
| Optimum Nutrition Gold Standard 100% Whey 450–480g | Optimum Nutrition Gold Standard 100% Whey 2.27kg (7) | `61487827222862` | Chocolate Peanut Butter | 480g powder |
| Optimum Nutrition Gold Standard 100% Whey 450–480g | Optimum Nutrition Gold Standard 100% Whey 2.27kg (7) | `61487827255630` | Cookies & Cream | 480g powder |
| NXT Nutrition Amino Fuel 300g (eight flavours) | NXT Nutrition Amino Fuel 300g (1533) | `60793911214414` | Cola | Manufacturer lists 330g |

USN family 296 already holds separate 2kg and 4kg variants. The public selections showed each weight and delivered price. The heading still shows the legacy 4kg title on the 2kg page. [USN exact UK packs](https://www.tropicanawholesale.com/shop-by-brand/USN/USN-Muscle-Fuel-Anabolic-2kg/)

Optimum family 7 already holds 450g and larger sizes. The four reviewed SKUs are two 450g and two 480g packs. The public main price and comparison calculations matched exact variant IDs. The retailer list can show a separately priced 450g offer on the 2.27kg page, and the 450g selection retains the legacy 2.27kg heading. Double Rich Chocolate has a separate 450g versus 465g conflict under GTIN 5060245600507. [Retailer weight by SKU](https://www.precisionperformancelabs.co.uk/products/optimum-nutrition-gold-standard-whey-450-480g) · [Trade size corroboration](https://www.tropicanawholesale.com/shop-by-brand/Optimum-Nutrition/Optimum-Nutrition-Gold-Standard-100-Whey-450g/)

All nine named exclusions remain outside production. Eight passed protected read-only validation for separate draft scopes. A public size presentation decision is still required for USN and Optimum. Cola stays held until there is variant-level evidence resolving the 300g versus 330g conflict. [NXT formulation and weight](https://nxtnutrition.com/products/nxt-nutrition-amino-fuel)

## Public pack presentation

The six NOCCO cases store 12 cans of 330ml and a delivered price of £28.81 each. The public page shows 330ml and the selected flavour but omits the 12-can count. The source, stored mappings and retailer destinations agree on the case. NOCCO Apple remains held as a separate caffeine-free formulation. [Caffeinated case evidence](https://www.tropicanawholesale.com/shop-by-brand/NOCCO/NOCCO-BCAA-12x330ml-Caribbean-2/) · [Caffeine-free Apple formulation](https://nocco.co.uk/product/nocco-apple/)

The three new anchors publicly show their exact size or case count, the selected flavour and delivered price. PER4M Whey Hydrate 1.8kg is £68.36, UFIT 25g Protein Milkshake 10 x 330ml is £25.60, and Applied Nutrition Protein Cookie Dough 1kg is £36.77.

## Nineteen dependent siblings

The existing Gladiator V2 anchor procedure bound the rows to three active production parents. Protected validation checked the exact source parent, physical pack, raw option values and duplicate guards.

### PER4M Whey Hydrate 1.8kg

Production parent `1548` and Shopify parent `16054811590990`.

| Flavour | Shopify variant | SKU | Stock | Delivered |
| --- | --- | --- | --- | ---: |
| Mango Coconut | `60720809804110` | PER323 | In stock | £68.36 |
| Blueberry Peach | `60756452081998` | PER321 | In stock | £68.36 |
| Raspberry Peach | `60756452114766` | PER322 | In stock | £68.36 |
| Strawberry Lime Daiquiri | `60756452147534` | PER325 | In stock | £68.36 |
| Strawberry Watermelon | `60756452180302` | PER320 | In stock | £68.36 |
| Orange and Pineapple | `60756452213070` | PER326 | Out of stock | £68.36 |

### UFIT 25g Protein Milkshake 10 x 330ml

Production parent `1549` and Shopify parent `16093477011790`.

| Flavour | Shopify variant | SKU | Stock | Delivered |
| --- | --- | --- | --- | ---: |
| Chocolate | `60943563161934` | UFT023 | In stock | £25.60 |
| Vanilla | `60943563194702` | UFT025 | In stock | £25.60 |
| Strawberry | `60943563227470` | UFT022 | In stock | £25.60 |
| Banana | `60943563260238` | UFT026 | In stock | £25.60 |
| Salted Caramel | `60943563293006` | UFT017 | In stock | £25.60 |
| Iced Latte | `60943563325774` | UFT024 | In stock | £25.60 |

### Applied Nutrition Protein Cookie Dough 1kg

Production parent `1550` and Shopify parent `16080851697998`.

| Flavour | Shopify variant | SKU | Stock | Delivered |
| --- | --- | --- | --- | ---: |
| Choco Bueno | `60870322848078` | APP502 | Out of stock | £36.77 |
| White Choc Pistachio | `60870322880846` | APP508 | In stock | £36.77 |
| White Choco Bueno | `60870322913614` | APP509 | Out of stock | £36.77 |
| Baklava | `60870322946382` | APP501 | In stock | £36.77 |
| White Choc Lemon Drizzle | `60931562275150` | APP507 | In stock | £37.53 |
| Double Chocolate | `60943595569486` | APP503 | In stock | £36.77 |
| Toffee Biscuit | `60943595602254` | APP505 | In stock | £36.77 |

[Dependent identity review](PPLABS-763-DEPENDENT-IDENTITY-2026-12-09.json) SHA-256 `53e824c5f08f440ea15183324cbc3dd979f3eca5540bb1b50e44179ab1c18a6a`.
[Dependent publication package](PPLABS-763-DEPENDENT-APPROVAL-2026-12-09.json) SHA-256 `f22b0fc16134adf472a5ce0ee6c592ca2d45a84358e8bcb10fba31e118a72e3f`.
The package adds 19 canonical variants, mappings, offers and initial history rows each, with zero new canonical products. It requires separate exact identity and publication approval.

## Draft grouped approval packages

The following byte-sealed draft scopes require exact owner approval and fresh preflight.

| Scope | Identity SHA-256 | Publication SHA-256 | Offers | Canonical products / variants |
| --- | --- | --- | ---: | --- |
| [USN-2KG](PPLABS-681-USN-2KG-APPROVAL-2026-12-09.json) | [`17c1dea74cf5dc6cacdf87a77f6116e7db18492625a2d459aa6f3960595aca37`](PPLABS-681-HELD-WEIGHT-IDENTITY-2026-12-09.json) | `a1152471dcd0f47e38f7fb8ad095f11870c9711cb7a16bcc2730e295309fd16e` | 4 | 0 / 4 |
| [OPTIMUM-SMALL-PACK](PPLABS-681-OPTIMUM-SMALL-PACK-APPROVAL-2026-12-09.json) | [`17c1dea74cf5dc6cacdf87a77f6116e7db18492625a2d459aa6f3960595aca37`](PPLABS-681-HELD-WEIGHT-IDENTITY-2026-12-09.json) | `4a286b05df9959eb2758cfd30b7ba29fb038265044394d21e41656b2a291e48c` | 4 | 0 / 4 |
| [COMMERCIAL-EXISTING](PPLABS-681-COMMERCIAL-EXISTING-APPROVAL-2026-12-09.json) | [`95b128137120e855086bb4ab933f044b9e377867740e790d6e94e634ddf7e35d`](PPLABS-681-COMMERCIAL-WAVE-IDENTITY-2026-12-09.json) | `0dc17f095dc54d81df0af355207a346513abba321ac735f7a9f7e6e07f054ef9` | 24 | 0 / 0 |
| [COMMERCIAL-CREATION](PPLABS-681-COMMERCIAL-CREATION-APPROVAL-2026-12-09.json) | [`95b128137120e855086bb4ab933f044b9e377867740e790d6e94e634ddf7e35d`](PPLABS-681-COMMERCIAL-WAVE-IDENTITY-2026-12-09.json) | `bf3468441e665e462040779852c8226505f5b9a190ba785d0ea888ca7929f130` | 8 | 3 / 8 |
| [FOLLOW-ON-EXISTING](PPLABS-681-FOLLOW-ON-EXISTING-APPROVAL-2026-12-09.json) | [`afcde4660b387e282830e3e21c4905d7cbc8a6a5419f290f8b2b256a4697399b`](PPLABS-681-FOLLOW-ON-IDENTITY-2026-12-09.json) | `17e2881f6fbee019e355b5cb7d60dc72745af69fde518418f2c38f89556e8240` | 2 | 0 / 0 |
| [FOLLOW-ON-CREATION](PPLABS-681-FOLLOW-ON-CREATION-APPROVAL-2026-12-09.json) | [`afcde4660b387e282830e3e21c4905d7cbc8a6a5419f290f8b2b256a4697399b`](PPLABS-681-FOLLOW-ON-IDENTITY-2026-12-09.json) | `4d312ae704b8019a5ab7ca459b8fdd1d2ee9316e271a5f17435e2f5f8bf3033a` | 6 | 6 / 6 |

The two next commercial groups contain 40 additional protected-validated offers and 38 evidence-backed siblings awaiting new live anchor IDs. Earlier held formulations, ambiguous barcodes and conflicting sizes stay outside those groups.

### Naughty Boy Energy 390g

Saleable pack 390g / 30 x 13g servings. Existing target `778`. [Product evidence 1](https://www.tropicanawholesale.com/shop-by-brand/Naughty-Boy/Naughty-Boy-Energy-390g/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Blue Raspberry Bon Bon | `60729727844686` | NAU195 | Canonical variant `4081` |
| Candy Bubblegum | `60729727975758` | NAU196 | Canonical variant `4082` |
| Fizzy Peach Sweets | `60729800851790` | NAU197 | held |
| Pineapple Crush | `60729727811918` | NAU198 | Canonical variant `972` |
| Tropical Punch | `60729728106830` | NAU199 | Canonical variant `4088` |
| Orange & Passionfruit | `60729727779150` | NAU200 | Canonical variant `4084` |
| Pick N Mix | `60729728074062` | NAU201 | Canonical variant `4085` |
| Strawberry Mango | `60729728008526` | NAU203 | Canonical variant `1978` |
| Pink Lemonade | `60729727942990` | NAU205 | Canonical variant `4086` |

### Naughty Boy Menace V2 420g

Saleable pack 420g / 60 x 7g servings. Existing target `763`. [Product evidence 1](https://www.tropicanawholesale.com/shop-by-brand/Naughty-Boy/Naughty-Boy-Menace-420g/) · [Product evidence 2](https://unclegym.co.uk/products/naughty-boy-menace-v2-420g)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Strawberry Mango | `60943611789646` | NAU176 | same pack new variant |
| Sour Apple | `60966343934286` | NAU188 | same pack new variant |
| Gotti Grape | `60966343967054` | NAU189 | Canonical variant `920` |
| Pina Colada | `60966343999822` | NAU187 | same pack new variant |
| Sour Gummy | `60966344032590` | NAU186 | held |

### Per4m Protein Bar 12x62g

Saleable pack 12 x 62g bars. Existing target `888`. [Product evidence 1](https://www.tropicanawholesale.com/new-products/Per4m-Protein-Bar-12x62g/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Caramel Biscuit | `60726491611470` | PER245 | Canonical variant `1451` |
| Chocolate Brownie | `60726491644238` | PER246 | Canonical variant `1452` |
| Chocolate Caramel | `60726491677006` | PER373 | Canonical variant `1453` |
| Chocolate Peanut Butter | `60726491709774` | PER244 | Canonical variant `1454` |
| Chocotella | `60726491742542` | PER249 | Canonical variant `1455` |
| Cookie Dough | `60726491775310` | PER248 | Canonical variant `1456` |
| Dubai Chocolate | `60726491808078` | PER278 | Canonical variant `1458` |
| Salted Caramel | `60726491840846` | PER247 | Canonical variant `1459` |
| Sticky Toffee | `60726491873614` | PER405 | same pack new variant |
| White Chocolate Hazelnut | `60726491906382` | PER374 | same pack new variant |
| Cookies N Creme | `60879738503502` | PER243 | Canonical variant `1457` |

### GHOST Energy Drink – 12 × 500ml

Saleable pack 12 x 500ml UK caffeinated cans. Existing target `1297`. [Product evidence 1](https://www.tropicanawholesale.com/shop-by-category/Energy-Drinks/Ghost-GHOST-ENERGY-12x500ml-pink-lemonade/) · [Product evidence 2](https://www.hancocks.co.uk/brands/ghost-energy)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| OG' Original | `60726134014286` | GH0056 | Canonical variant `3880` |
| Blue Raspberry | `60726134047054` | GH0057 | Canonical variant `3777` |
| Cherry Limeade | `60726134079822` | GH0058 | Canonical variant `3879` |
| Warheads Sour Watermelon | `60726134112590` | GH0059 | Canonical variant `3882` |
| Sour Pink Lemonade | `60726134145358` | GH0098 | Canonical variant `3881` |
| Raspberry Cream | `60726134178126` | GH0110 | Canonical variant `3878` |

### Per4m Creatine Sherbet 93g

Saleable pack 93g retail tub; distinct from 310g and box of sticks. [Product evidence 1](https://www.tropicanawholesale.com/monthly-offers/Per4m-Creatine-Sherbet-93g-Rainbow-Candy/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Original | `60795152335182` | PER415 | new pack anchor |
| Cherry Fizz | `60795152367950` | PER416 | evidence backed requires live anchor |
| Fizzy Bubblegum Bottles | `60795152400718` | PER417 | evidence backed requires live anchor |
| Peach Sweets | `60795152433486` | PER418 | evidence backed requires live anchor |
| Rainbow Candy | `60795152466254` | PER419 | evidence backed requires live anchor |

### USN Trust Crunch Bars 12x60g

Saleable pack 12 x 60g bars; canonical 1075 is a single. [Product evidence 1](https://www.tropicanawholesale.com/shop-by-brand/USN/USN-Trust-Crunch-Bars-12x60g/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| White Chocolate Cookie Dough | `60870328123726` | USN112 | evidence backed requires live anchor |
| Cookies & Cream | `60870328156494` | USN150 | evidence backed requires live anchor |
| Triple Chocolate | `60943628927310` | USN169 | evidence backed requires live anchor |
| Chocolate Brownie | `60943628960078` | USN110 | new pack anchor |
| Salted Caramel | `60943628992846` | USN318 | evidence backed requires live anchor |

### Chaos Crew Juicy Protein 2kg

Saleable pack 2kg clear whey protein tub. [Product evidence 1](https://www.tropicanawholesale.com/shop-by-category/Protein-Powders/Chaos-Crew-Juicy-Protein-2kg/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Berry Blast | `60720907878734` | CHA139 | evidence backed requires live anchor |
| Pineapple | `60881497358670` | CHA136 | evidence backed requires live anchor |
| Mixed Slushie | `60881535041870` | CHA138 | evidence backed requires live anchor |
| Strawberry Watermelon | `60943556051278` | CHA141 | evidence backed requires live anchor |
| Strawberry lime | `60943562113358` | CHA137 | evidence backed requires live anchor |
| Blue Raspberry | `60943562146126` | CHA135 | new pack anchor |

### Neutonic Productivity Drink – 12 × 330ml

Saleable pack 12 x 330ml caffeinated ready-to-drink cans. [Product evidence 1](https://www.tropicanawholesale.com/shop-by-brand/Neutonic/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Citrus | `60870325240142` | NEU004 | evidence backed requires live anchor |
| Tropical Ice | `61961551315278` | NEU002 | evidence backed requires live anchor |
| Strawberry Lemonade | `61961551348046` | NEU005 | evidence backed requires live anchor |
| Blue Raspberry | `61961551380814` | NEU003 | evidence backed requires live anchor |
| Orange Sunrise | `61961551413582` | NEU001 | new pack anchor |
| White Peach | `61961551446350` | NEU013 | evidence backed requires live anchor |

### Grenade Protein Shake 8x330ml

Saleable pack 8 x 330ml bottles; canonical 107 is a single-size listing. [Product evidence 1](https://www.tropicanawholesale.com/shop-by-category/Ready-To-Drinks/Grenade-Protein-Shake-8x330ml-Strawberries-Cream/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Strawberries & Cream | `60752645128526` | GRE117 | evidence backed requires live anchor |
| White Chocolate | `60752645161294` | GRE118 | evidence backed requires live anchor |
| Salted Caramel | `60752645194062` | GRE116 | evidence backed requires live anchor |
| Fudge Brownie | `60752645226830` | GRE115 | evidence backed requires live anchor |
| Cookies & Cream | `60752645259598` | GRE114 | new pack anchor |

### 10X Athletic EAA 450g

Saleable pack One 450g tub; EAA with electrolytes. [Product evidence 1](https://www.tropicanawholesale.com/shop-by-brand/10X-Athletic/10X-Athletic-EAA-450g/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Tangerine | `60943664087374` | 10X031 | new pack anchor |
| Peacherine | `60943664120142` | 10X034 | evidence backed requires live anchor |
| Appletize | `60943664152910` | 10X030 | evidence backed requires live anchor |
| Watermalone | `60943664185678` | 10X032 | evidence backed requires live anchor |
| Lemonaze | `60943664218446` | 10X033 | evidence backed requires live anchor |

### DY Nutrition Hit BCAA 10:1:1 400g

Saleable pack Single 400g tub; the 10:1:1 line is distinct from the 4:1:1 450g release. [Product evidence 1](https://www.tropicanawholesale.com/shop-by-brand/DY-Nutrition/DY-Nutrition-Hit-BCAA-10-1-1-400g/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Mango | `60943779889486` | DYN025 | new pack anchor |
| Strawberry | `60943779922254` | DYN023 | evidence backed requires live anchor |
| Peach | `60943779955022` | DYN026 | evidence backed requires live anchor |
| Orange | `60943779987790` | DYN024 | evidence backed requires live anchor |
| Pineapple | `60943780020558` | DYN027 | evidence backed requires live anchor |

### NXT Nutrition TNT Nuclear Shots 12x60ml

Saleable pack 12 x 60ml caffeinated shots; powder ranges distinct. [Product evidence 1](https://www.tropicanawholesale.com/shop-by-brand/NXT-Nutrition/NXT-Nutrition-TNT-Nuclear-Shots-12x60ml/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Kiwi Lime | `60943622996302` | NXT016 | evidence backed requires live anchor |
| Ice Burst | `60943623029070` | NXT015 | held |
| Blue Raspberry | `60943623061838` | NXT014 | new pack anchor |
| Strawberry | `60943623094606` | NXT020 | evidence backed requires live anchor |
| Pineapple | `60943623127374` | NXT019 | evidence backed requires live anchor |
| Orange | `60943623160142` | NXT018 | evidence backed requires live anchor |

### Per4m Creatine Sherbet Sticks – 20 Sticks

Saleable pack 20 sachets of 6.1g, containing 5g creatine each; distinct from the tubs. [Product evidence 1](https://www.tropicanawholesale.com/monthly-offers/Per4m-Creatine-Sherbet-Sticks-20x6-1g-Peach-Sweets/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Peach Sweets | `61291222958414` | PER476 | evidence backed requires live anchor |
| Cherry Fizz | `61291222991182` | PER474 | evidence backed requires live anchor |
| Original | `61291223023950` | PER473 | new pack anchor |
| Rainbow Candy | `61291223056718` | PER477 | evidence backed requires live anchor |
| Fizzy Bubblegum Bottles | `61310225678670` | PER475 | evidence backed requires live anchor |

### GHOST Clear Whey Isolate – 640–710g (Flavour & Size Options)

Saleable pack 640g flavours only. Preserve all native option text.. Existing target `1228`. [Product evidence 1](https://www.tropicanawholesale.com/shop-by-category/Protein-Powders/Ghost-Clear-Whey-640g/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Orange Cream – 640g | `60943686566222` | GH0087 | Canonical variant `3691` |
| Blue Raspberry – 640g | `61749838971214` | GH0086 | Canonical variant `3650` |
| Strawberry Watermelon – 700g | `61749848080718` | GH0088 | held |
| Blue Raspberry – 710g | `61749859582286` | GH0123 | held |
| Rainbow Candy Sour Strips – 710g | `61749859615054` | GH0124 | held |

## Operating boundary

Automatic refresh is disabled with zero registered PPLabs profiles and zero enabled observation producers. Eight Naughty Boy Hydration barcode conflicts, Fizzy Peach, Cocomelon, PER4M Chocolate Mochaccino, both disputed Chocolate Egg’splosion packs, NXT Professional Ice Burst, NOCCO Apple and PER4M Meal Replacement remain held. No GTIN changes, runtime changes, migrations, deployments or scheduled jobs were made.
