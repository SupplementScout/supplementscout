# PPLabs 812-offer publication and next identity decisions

Production retailer **17** has **812 offers**, with **685 in stock** and **127 out of stock**. **49 new offers** were published from the 59-row authorization. Independent readback found 49 new mappings and 49 initial price-history rows, nine new canonical products and 33 new variants. All prior product and variant metadata and the existing retailer records were verified unchanged.

All 49 public variant pages returned 200 and displayed the correct canonical heading, size and case count. Delivered prices were visible on 46 in-stock pages. Three out-of-stock purchase links were suppressed. All 49 replay attempts against consumed approvals rejected with zero writes. Direct and tracked URLs preserve the native Shopify variant ID, and each tracked URL has one BixGrow parameter.

[Independent production receipt](PPLABS-812-PRODUCTION-PUBLICATION-2026-12-09.json)

## Original approved publication

| Group | Original profile | Authorized | Published | Production total after verification |
| --- | --- | ---: | ---: | ---: |
| A | frontier-19-production-bound-siblings-v2-paid-1 | 19 | 19 | 782 |
| B | next-commercial-family-wave-existing-v2-paid-1 | 20 | 10 | 792 |
| B | next-commercial-family-wave-existing-v2-paid-2 | 4 | 4 | 796 |
| B | next-commercial-family-wave-creation-v2-paid-1 | 8 | 8 | 804 |
| C | next-commercial-follow-on-wave-existing-v2-paid-1 | 2 | 2 | 806 |
| C | next-commercial-follow-on-wave-creation-v2-paid-1 | 6 | 6 | 812 |

## Ten V2 flavour holds

The first four rows of the affected profile committed and verified independently. The fifth plan was rejected by the live flavour guard after its single-use approval was issued. The read-only validator had passed it. The failed plan created zero business records and its approval was never consumed. Six unaffected rows resumed under the original profile seal, and the other independently approved profiles completed. Nine other source options differed from their canonical labels under the same guard and were held before execution.

| Native Shopify option | Shopify variant | Canonical product / variant | Canonical label |
| --- | --- | --- | --- |
| Orange & Passionfruit | `60729727779150` | 778 / 4084 | Orange & Passion Fruit |
| Caramel Biscuit | `60726491611470` | 888 / 1451 | Caramel Biscuit Box Of 12 |
| Chocolate Brownie | `60726491644238` | 888 / 1452 | Chocolate Brownie Box Of 12 |
| Chocolate Caramel | `60726491677006` | 888 / 1453 | Chocolate Caramel Box of 12 |
| Chocolate Peanut Butter | `60726491709774` | 888 / 1454 | Chocolate Peanut Butter Box Of 12 |
| Chocotella | `60726491742542` | 888 / 1455 | Choctella Box Of 12 |
| Cookie Dough | `60726491775310` | 888 / 1456 | Cookie Dough Box Of 12 |
| Dubai Chocolate | `60726491808078` | 888 / 1458 | Dubai Chocolate Box Of 12 |
| Salted Caramel | `60726491840846` | 888 / 1459 | Salted Caramel Box Of 12 |
| Cookies N Creme | `60879738503502` | 888 / 1457 | Cookies N' Creme Box Of 12 |

All ten passed protected read-only validation through the established V4 exact alias path. The existing identity approval applies. The [new V4 publication package](PPLABS-812-V4-ALIAS-APPROVAL-2026-12-09.json) requires a separate exact publication approval. SHA-256 `c51524ca4dcc3186b152daee6fdd5065e88df036ae854403f9dd5ab851349019`. Scope adds 10 mappings, offers and initial history rows each and zero canonical records.

## Thirty-eight dependent identities

[Identity review](PPLABS-812-DEPENDENT-IDENTITY-2026-12-09.json) SHA-256 `f9bcf7b70ba091ce18589897f419b211e8f1fd0df778a34c7268fabe107ecc90`. [V2 publication package](PPLABS-812-DEPENDENT-APPROVAL-2026-12-09.json) SHA-256 `47f24e1122cf94970cb38b24ac0d041560f0ea21ac27876f34c079344ee5a946`. All 38 are bound to independently read-back production parent IDs and passed protected validation. Publication would add 38 variants, mappings, offers and initial price-history rows each. It requires separate exact identity and publication approval.

### PER4M Creatine Sherbet 93g

Canonical product `1551`, anchor variant `4933`, native Shopify parent `16068549902670`. [Product evidence 1](https://www.tropicanawholesale.com/monthly-offers/Per4m-Creatine-Sherbet-93g-Rainbow-Candy/)

| Source flavour | Shopify variant | SKU | Delivered |
| --- | --- | --- | ---: |
| Cherry Fizz | `60795152367950` | PER416 | £13.64 |
| Fizzy Bubblegum Bottles | `60795152400718` | PER417 | £13.64 |
| Peach Sweets | `60795152433486` | PER418 | £13.64 |
| Rainbow Candy | `60795152466254` | PER419 | £13.64 |

### USN Trust Crunch Protein Bars 12 x 60g

Canonical product `1552`, anchor variant `4934`, native Shopify parent `16080853795150`. [Product evidence 1](https://www.tropicanawholesale.com/shop-by-brand/USN/USN-Trust-Crunch-Bars-12x60g/)

| Source flavour | Shopify variant | SKU | Delivered |
| --- | --- | --- | ---: |
| White Chocolate Cookie Dough | `60870328123726` | USN112 | £32.65 |
| Cookies & Cream | `60870328156494` | USN150 | £32.65 |
| Triple Chocolate | `60943628927310` | USN169 | £32.65 |
| Salted Caramel | `60943628992846` | USN318 | £32.65 |

### Chaos Crew Juicy Protein 2kg

Canonical product `1553`, anchor variant `4935`, native Shopify parent `16054826533198`. [Product evidence 1](https://www.tropicanawholesale.com/shop-by-category/Protein-Powders/Chaos-Crew-Juicy-Protein-2kg/)

| Source flavour | Shopify variant | SKU | Delivered |
| --- | --- | --- | ---: |
| Berry Blast | `60720907878734` | CHA139 | £53.54 |
| Pineapple | `60881497358670` | CHA136 | £56.94 |
| Mixed Slushie | `60881535041870` | CHA138 | £56.94 |
| Strawberry Watermelon | `60943556051278` | CHA141 | £52.43 |
| Strawberry lime | `60943562113358` | CHA137 | £52.43 |

### Neutonic Productivity Drink 12 x 330ml

Canonical product `1554`, anchor variant `4936`, native Shopify parent `16080852615502`. [Product evidence 1](https://www.tropicanawholesale.com/shop-by-brand/Neutonic/)

| Source flavour | Shopify variant | SKU | Delivered |
| --- | --- | --- | ---: |
| Citrus | `60870325240142` | NEU004 | £31.48 |
| Tropical Ice | `61961551315278` | NEU002 | £31.48 |
| Strawberry Lemonade | `61961551348046` | NEU005 | £31.48 |
| Blue Raspberry | `61961551380814` | NEU003 | £31.48 |
| White Peach | `61961551446350` | NEU013 | £31.48 |

### Grenade Protein Shake 8 x 330ml

Canonical product `1555`, anchor variant `4937`, native Shopify parent `16059565637966`. [Product evidence 1](https://www.tropicanawholesale.com/shop-by-category/Ready-To-Drinks/Grenade-Protein-Shake-8x330ml-Strawberries-Cream/)

| Source flavour | Shopify variant | SKU | Delivered |
| --- | --- | --- | ---: |
| Strawberries & Cream | `60752645128526` | GRE117 | £28.09 |
| White Chocolate | `60752645161294` | GRE118 | £28.09 |
| Salted Caramel | `60752645194062` | GRE116 | £28.09 |
| Fudge Brownie | `60752645226830` | GRE115 | £28.09 |

### 10X Athletic EAA 450g

Canonical product `1556`, anchor variant `4938`, native Shopify parent `16093511713102`. [Product evidence 1](https://www.tropicanawholesale.com/shop-by-brand/10X-Athletic/10X-Athletic-EAA-450g/)

| Source flavour | Shopify variant | SKU | Delivered |
| --- | --- | --- | ---: |
| Peacherine | `60943664120142` | 10X034 | £36.23 |
| Appletize | `60943664152910` | 10X030 | £36.23 |
| Watermalone | `60943664185678` | 10X032 | £36.23 |
| Lemonaze | `60943664218446` | 10X033 | £36.23 |

### DY Nutrition HIT BCAA 10:1:1 400g

Canonical product `1557`, anchor variant `4939`, native Shopify parent `16093545791822`. [Product evidence 1](https://www.tropicanawholesale.com/shop-by-brand/DY-Nutrition/DY-Nutrition-Hit-BCAA-10-1-1-400g/)

| Source flavour | Shopify variant | SKU | Delivered |
| --- | --- | --- | ---: |
| Strawberry | `60943779922254` | DYN023 | £28.65 |
| Peach | `60943779955022` | DYN026 | £28.65 |
| Orange | `60943779987790` | DYN024 | £28.65 |
| Pineapple | `60943780020558` | DYN027 | £28.65 |

### NXT Nutrition TNT Nuclear Shots 12 x 60ml

Canonical product `1558`, anchor variant `4940`, native Shopify parent `16093498114382`. [Product evidence 1](https://www.tropicanawholesale.com/shop-by-brand/NXT-Nutrition/NXT-Nutrition-TNT-Nuclear-Shots-12x60ml/)

| Source flavour | Shopify variant | SKU | Delivered |
| --- | --- | --- | ---: |
| Kiwi Lime | `60943622996302` | NXT016 | £25.04 |
| Strawberry | `60943623094606` | NXT020 | £25.04 |
| Pineapple | `60943623127374` | NXT019 | £25.04 |
| Orange | `60943623160142` | NXT018 | £25.04 |

### PER4M Creatine Sherbet Sticks 20 x 6.1g

Canonical product `1559`, anchor variant `4941`, native Shopify parent `16174433108302`. [Product evidence 1](https://www.tropicanawholesale.com/monthly-offers/Per4m-Creatine-Sherbet-Sticks-20x6-1g-Peach-Sweets/)

| Source flavour | Shopify variant | SKU | Delivered |
| --- | --- | --- | ---: |
| Peach Sweets | `61291222958414` | PER476 | £23.63 |
| Cherry Fizz | `61291222991182` | PER474 | £23.63 |
| Rainbow Candy | `61291223056718` | PER477 | £23.63 |
| Fizzy Bubblegum Bottles | `61310225678670` | PER475 | £23.63 |

## Next commercial wave

Thirty-five further offers passed protected validation and the V2 flavour guard. Their packages include 10 existing targets, six variants on existing families and 19 new pack anchors. Fifty-six additional siblings have physical identity evidence and require live anchor IDs. None of these plans grants write authority.

| Exact identity review | Publication packet | Offers | New products / variants |
| --- | --- | ---: | --- |
| [`ca23a1ebe1fe02ff333ee8360fdde6217bdfe6d19b27106def8f33f1267ebb9e`](PPLABS-812-COMMERCIAL-IDENTITY-2026-12-09.json) | [`23303a6e2f8e149409b8a03a925f914c11ed009bf109cd87ee0ca78250d51ae6`](PPLABS-812-COMMERCIAL-EXISTING-APPROVAL-2026-12-09.json) | 10 | 0 / 0 |
| [`ca23a1ebe1fe02ff333ee8360fdde6217bdfe6d19b27106def8f33f1267ebb9e`](PPLABS-812-COMMERCIAL-IDENTITY-2026-12-09.json) | [`6e6c1959c1655108505492e8e36c52da9c0c9375f25da10633c2d309410d6993`](PPLABS-812-COMMERCIAL-CREATION-APPROVAL-2026-12-09.json) | 14 | 8 / 14 |
| [`f55cb1e61ece49fccd4763154e6908c8f7a81e553c6e7a2dc5c05137d579fa9a`](PPLABS-812-COMMERCIAL-FOLLOW-ON-IDENTITY-2026-12-09.json) | [`30631baee2353b6a4664dae75c40f43cf2bb7ffab57a5e18ce1c297018ad6bce`](PPLABS-812-COMMERCIAL-FOLLOW-ON-CREATION-APPROVAL-2026-12-09.json) | 11 | 11 / 11 |

### Per4m Egg White Protein 900g

900g egg albumin powder; the existing 1.8kg product is a different pack. [Pack evidence 1](https://www.tropicanawholesale.com/monthly-offers/Per4m-Egg-Protein-900g-Strawberry-Crme/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Strawberry Creme | `60793533595982` | PER250 | evidence backed requires live anchor |
| Cookies N Cream | `60793533628750` | PER251 | evidence backed requires live anchor |
| Double Chocolate | `60793533661518` | PER252 | new pack anchor |
| Caramel Biscuit | `60793533694286` | PER253 | evidence backed requires live anchor |
| White Chocolate Hazelnut | `60793533727054` | PER254 | evidence backed requires live anchor |

### Chaos Crew Juicy Protein – 680g

680g clear whey tub; preserve the separate 2kg pack. [Pack evidence 1](https://www.tropicanawholesale.com/shop-by-brand/Chaos-Crew/Chaos-Crew-Juicy-Protein-0-68kg/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Mixed Slushie | `60943582658894` | CHA145 | evidence backed requires live anchor |
| Pineapple | `60943582691662` | CHA143 | evidence backed requires live anchor |
| Strawberry Watermelon | `60973689700686` | CHA148 | new pack anchor |
| Cola Bottles | `60973689733454` | CHA147 | evidence backed requires live anchor |

### Applied Nutrition Cream Of Rice 1kg

1kg rice flour powder; separate from 2kg. [Pack evidence 1](https://www.tropicanawholesale.com/shop-by-brand/Applied-Nutrition/Applied-Nutrition-Cream-Of-Rice-1kg/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Unflavoured | `60943826256206` | APP429 | evidence backed requires live anchor |
| Raspberry Ripple | `60943826288974` | APP427 | evidence backed requires live anchor |
| Toffee Biscuit | `60943826321742` | APP428 | evidence backed requires live anchor |
| Apple Crumble | `60943826354510` | APP425 | new pack anchor |

### Applied Nutrition High Protein Shake 8x330ml

Eight 330ml bottles of the 20g line; 500ml bottles differ. [Pack evidence 1](https://www.tropicanawholesale.com/shop-by-brand/Applied-Nutrition/Applied-Nutrition-High-Protein-Shake-8x330ml/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Strawberries and Cream | `60943808889166` | APP359 | new pack anchor |
| Vanilla Ice Cream | `60943808921934` | APP360 | evidence backed requires live anchor |
| Fudge Brownie | `60943808954702` | APP358 | evidence backed requires live anchor |
| White Chocolate | `60943808987470` | APP361 | evidence backed requires live anchor |

### NICK'S Protein Bar 12x50g

12 x 50g bars; distinct from the 40g Nut Bar line. [Pack evidence 1](https://www.tropicanawholesale.com/shop-by-category/Protein-Bars/NICK-S-Protein-Bar-12x50g/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Hazelnut Chocolate | `60870327238990` | NIC003 | new pack anchor |
| Caramel Chocolate | `60870327271758` | NIC002 | evidence backed requires live anchor |
| Salty Peanut | `60870327304526` | NIC004 | evidence backed requires live anchor |
| Dulce De Leche | `60943643214158` | NIC014 | evidence backed requires live anchor |
| Choco Crush | `60943643246926` | NIC013 | evidence backed requires live anchor |

### MaxiNutrition Creamy Core Protein Bars – 12 × 45g

12 x 45g dairy protein bars; keep the vegan line separate. [Pack evidence 1](https://www.tropicanawholesale.com/shop-by-category/Protein-Bars/MaxiNutrition-Creamy-Core-Protein-Bar-12x45g/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Chocolate Cookie & Milk | `60943644328270` | MAX020 | evidence backed requires live anchor |
| Hazelnut Nougat | `60943644361038` | MAX023 | evidence backed requires live anchor |
| White Chocolate Coconut | `60943644393806` | MAX074 | evidence backed requires live anchor |
| Blueberry Muffin | `60943644426574` | MAX022 | new pack anchor |
| Peanut Caramel | `60943644459342` | MAX024 | evidence backed requires live anchor |
| Strawberry Yoghurt | `60943644492110` | MAX025 | evidence backed requires live anchor |

### Per4m Energy Pre Workout Shot 12x100ml

12 x 100ml pre-workout shots; the 390g line is a powder. [Pack evidence 1](https://www.tropicanawholesale.com/search-results/?searchterm=shots)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Rainbow Candy | `60752644112718` | PER359 | evidence backed requires live anchor |
| Gummy Worms | `60752644145486` | PER360 | evidence backed requires live anchor |
| Fizzy Bubblegum Bottles | `60752644178254` | PER358 | evidence backed requires live anchor |
| Cherry Fizz | `60752644211022` | PER357 | new pack anchor |

### Applied Nutrition ABE Stim Free Pump Shots 12x100ml

12 x 100ml stimulant-free bottles; distinct from standard ABE 60ml caffeinated shots. [Pack evidence 1](https://www.tropicanawholesale.com/shop-by-category/Pre-Workout/Applied-Nutrition-ABE-Pump-Shots-12x100ml/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Cherry Cola | `60870315016526` | APP624 | new pack anchor |
| Citrus Twist | `60870315049294` | APP625 | evidence backed requires live anchor |
| Strawberry-Lime | `60870315082062` | APP626 | evidence backed requires live anchor |

### Applied Nutrition L-Carnitine Liquid 3000 with Green Tea 480ml

480ml liquid bottle; no capsule facts copied. [Pack evidence 1](https://www.tropicanawholesale.com/shop-by-brand/Applied-Nutrition/Applied-Nutrition-L-Carnitine-3000-480ml/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Cherry Chill Slush Puppie | `60943594455374` | APP659 | exact existing |
| Tangy Orange | `60943594488142` | APP321 | exact existing |
| Twisted Citrus Slush Puppie | `60943594520910` | APP660 | exact existing |
| Blue Raspberry Slush Puppie | `60943594553678` | APP658 | exact existing |
| Sour Apple | `60943594586446` | APP319 | exact existing |

### Applied Nutrition Critical Cookie 12x73g

12 x 73g exact SKU section and corroborating supplier. [Pack evidence 1](https://www.tropicanawholesale.com/shop-by-brand/Applied-Nutrition/Applied-Nutrition-Critical-Cookie-12x73g/) · [Pack evidence 2](https://www.proteindepot.co.uk/parent-products/applied-nutrition-critical-cookie-12-x-73g-56c981)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Salted Caramel & Choc Chip | `60870337790286` | APP296 | held (Existing mapping, approved reservation or explicit identity hold) |
| Chocolate Chip | `60870337823054` | APP105 | exact existing |
| White Chocolate & Raspberry | `60870337855822` | APP295 | exact existing |
| Double Chocolate | `60870337888590` | APP106 | exact existing |

### GHOST Clear Gains Protein – 1230–1270g (3 Flavours)

1,230g flavour-specific matches. [Pack evidence 1](https://www.tropicanawholesale.com/shop-by-brand/Ghost/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Blue Raspberry | `60943615689038` | GH0103 | exact existing |
| Orange Cream | `60943615721806` | GH0099 | exact existing |
| Strawberry Watermelon | `61749844672846` | GH0100 | held (Existing mapping, approved reservation or explicit identity hold) |

### Applied Nutrition Critical Whey 2kg

2kg whey with exact trade SKU confirmation. [Pack evidence 1](https://www.tropicanawholesale.com/shop-by-brand/Applied-Nutrition/Applied-Nutrition-Critical-Whey-2kg-Cookies-n-Cream/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Choc Hazelnut | `60729362645326` | APP344 | held (Native flavour requires a reviewed V4 alias plan) |
| Chiquita Banana Strawberry Smoothie | `60729362710862` | APP594 | held (Existing mapping, approved reservation or explicit identity hold) |
| White Choc Pistachio | `60729362743630` | APP595 | held (Native flavour requires a reviewed V4 alias plan) |
| Chocolate Milkshake | `60729362776398` | APP033 | held (Existing mapping, approved reservation or explicit identity hold) |
| Cookies'n'Cream | `60729362841934` | APP346 | held (Native flavour requires a reviewed V4 alias plan) |
| White Choc Hazelnut | `60729362973006` | APP350 | held (Native flavour requires a reviewed V4 alias plan) |

### Per4m Creatine 400g

400g flavoured creatine tubs in verified supplier flavour range. [Pack evidence 1](https://www.tropicanawholesale.com/shop-by-category/Creatine/Per4m-Creatine-400g/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Blue Raspberry | `60943556247886` | PER208 | same pack new variant |
| Rainbow Candy | `60943556280654` | PER409 | same pack new variant |
| Cherry Fizz | `60943556313422` | PER203 | same pack new variant |
| Berry Blast | `60943556346190` | PER204 | same pack new variant |
| Blackberry | `60943556378958` | PER369 | same pack new variant |
| Fizzy Bubblegum Bottles | `60975757263182` | PER209 | same pack new variant |

### USN Trust Protein 50 – 6 x 500ml

6 x 500ml, Trust Protein 50 distinct from Protein Fuel 40. [Pack evidence 1](https://www.tropicanawholesale.com/shop-by-category/Protein-RTDs/?interaction=1&listing_page=3)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Strawberry | `60870324715854` | USN125 | new pack anchor |
| Vanilla | `60870324748622` | USN126 | evidence backed requires live anchor |
| Banana | `60943565619534` | USN121 | evidence backed requires live anchor |

### VOW Nutrition Sparklean Protein Drink 12x330ml

12 x 330ml Sparklean clear protein cans; distinct from Vyomax. [Pack evidence 1](https://www.tropicanawholesale.com/shop-by-category/Protein-RTDs/?interaction=1&listing_page=3)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Orange | `60869754323278` | VOW019 | new pack anchor |
| Strawberry & Lime | `60869754356046` | VOW017 | evidence backed requires live anchor |
| Tropical | `60869754388814` | VOW018 | evidence backed requires live anchor |

### Optimum Nutrition Protein Shake 12x500ml

12 x 500ml bottles of the 50g protein line. [Pack evidence 1](https://www.tropicanawholesale.com/shop-by-category/Protein-RTDs/Optimum-Nutrition-Protein-Shake-12x500ml/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Vanilla | `60870323732814` | OPT242 | new pack anchor |
| Strawberry | `60870323765582` | OPT243 | evidence backed requires live anchor |
| Chocolate | `60870323798350` | OPT241 | evidence backed requires live anchor |

### Optimum Nutrition Protein Shake 12x330ml

12 x 330ml bottles; separate from 500ml. [Pack evidence 1](https://www.tropicanawholesale.com/shop-by-category/Protein-RTDs/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Vanilla | `60943841657166` | OPT245 | new pack anchor |
| Strawberry | `60943841689934` | OPT246 | evidence backed requires live anchor |
| Chocolate | `60943841722702` | OPT244 | evidence backed requires live anchor |

### Applied Nutrition Critical Oats Protein Porridge 3kg

3kg wholegrain porridge with whey and MCT; distinct from 600g tubs. [Pack evidence 1](https://www.tropicanawholesale.com/shop-by-category/Functional-Foods/Applied-Nutrition-Critical-Oats-3kg/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Coconut | `60943856763214` | APP312 | new pack anchor |
| Chocolate | `60943856795982` | APP311 | evidence backed requires live anchor |
| Banana | `60943856828750` | APP309 | evidence backed requires live anchor |

### DY Nutrition Game Changer Mass Gainer 3kg

3kg Game Changer mass-gainer powder. [Pack evidence 1](https://www.tropicanawholesale.com/shop-by-category/Protein-Powders/DY-Nutrition-Game-Changer-Mass-Gainer-3kg/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Almonds | `60943621685582` | DYN041 | new pack anchor |
| Strawberry | `60943621718350` | DYN038 | evidence backed requires live anchor |
| Cookies Cream | `60943621751118` | DYN037 | evidence backed requires live anchor |
| Strawberry Banana | `60943621783886` | DYN039 | evidence backed requires live anchor |
| Chocolate Nuts | `60943621816654` | DYN036 | evidence backed requires live anchor |
| Pistachio | `60943621849422` | DYN040 | evidence backed requires live anchor |
| Chocolate | `60943621882190` | DYN034 | evidence backed requires live anchor |
| Vanilla | `60943621914958` | DYN035 | evidence backed requires live anchor |

### Trained By JP Vegan Protein 2kg

2kg plant-protein blend; separate from ISO PRO whey isolate. [Pack evidence 1](https://www.tropicanawholesale.com/shop-by-brand/Trained-By-JP/Trained-By-JP-Vegan-Protein-2kg/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Banoffee Sundae | `60943636267342` | TBJ058 | new pack anchor |
| Blueberry Muffin | `60943636300110` | TBJ061 | evidence backed requires live anchor |
| Chocolate Caramel Nut | `60943636332878` | TBJ059 | evidence backed requires live anchor |
| Vanilla Almond Chai | `60943636365646` | TBJ060 | evidence backed requires live anchor |

### Sci-MX X-PLODE Pre-Workout 300g

300g caffeinated powder; separate from RTD. [Pack evidence 1](https://www.tropicanawholesale.com/shop-by-brand/Sci-MX/Sci-MX-X-PLODE-Pre-Workout-300g/)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Tropical | `60943846211918` | SMX037 | new pack anchor |
| Blackcurrant | `60943846244686` | SMX038 | evidence backed requires live anchor |
| Watermelon | `60943846277454` | SMX048 | evidence backed requires live anchor |

### Applied Nutrition Complete Breakfast 490g

490g breakfast smoothie powder. [Pack evidence 1](https://www.tropicanawholesale.com/shop-by-brand/Applied-Nutrition/?interaction=1&listing_page=4)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Apple & Cinnamon | `60943643115854` | APP682 | new pack anchor |
| Coconut & Mango | `60943643148622` | APP684 | evidence backed requires live anchor |
| Banana & Berries | `60943643181390` | APP683 | evidence backed requires live anchor |

### Applied Nutrition ABE Pre-Workout Shots 12 x 60ml

12 x 60ml caffeinated shots, separate from 100ml stimulant-free shots. [Pack evidence 1](https://www.evolutionsupplements.co.uk/collections/muscle-pumps/products/applied-nutrition-abe-shot-60ml-box-of-12-or-singles-in-choice-of-flavours)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Cherry Cola | `60870308593998` | APP523 | new pack anchor |
| Blue Lagoon | `60870308626766` | APP256 | evidence backed requires live anchor |
| Fruit Candy | `60870308659534` | APP257 | evidence backed requires live anchor |
| Energy | `60870308692302` | APP369 | evidence backed requires live anchor |

### Creatime Creatine Protein Bars – 12 × 50g

12 x 50g creatine protein bars. [Pack evidence 1](https://www.evolutionsupplements.co.uk/collections/flavoured-creatine/products/creatine-protein-bar)

| Source flavour | Shopify variant | SKU | Decision |
| --- | --- | --- | --- |
| Cookie Crunch | `60943682404686` | TIM004 | new pack anchor |
| Salted Caramel | `60943682437454` | TIM002 | evidence backed requires live anchor |
| Nutty Caramel | `60943682470222` | TIM005 | evidence backed requires live anchor |

## Preserved holds and separate public correction

All prior USN 2 kg, Optimum small-pack, NXT Cola, Double Rich Chocolate, Naughty Boy Hydration barcode and other owner holds remain in force. No refresh profiles or observation producers are active for PPLabs.

Live NOCCO, USN and Optimum still show the previously recorded pack presentation defects. The shared correction is independently scoped in [draft PR #616](https://github.com/SupplementScout/supplementscout/pull/616). It requires its own release approval before any deployment or held USN and Optimum publication review.
