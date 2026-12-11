# Dataset guide — 11 December 2026 creatine price snapshot

The data are a public-ready extract from the fixed read-only snapshot at
12:48:22.440 UTC. The selected direct checks took place between 10 December
16:54:31.182 UTC and 11 December 01:38:01.013 UTC. The extract contains
public product, label, manufacturer and merchant URLs. Merchant tracking
parameters were removed, retaining the identifiers needed for variant selection.
Monetary figures are recorded GBP prices. Prices are historical observations.

## Files

| File | Contents |
| --- | --- |
| [All qualifying variants](all-qualifying-variants.csv) | Twenty-five variants including marketplace-only, with exact pack, recipe and public evidence. Use the offers file for channel. |
| [All qualifying offers](all-qualifying-offers.csv) | Thirty-five offers, 28 direct and seven marketplace, with price components, channel, storefront group and date |
| [Selected direct packs](eligible-variants.csv) | Seventeen selected pack units with declared amounts, winning price components and derived comparison prices |
| [Retained direct observations](eligible-offers.csv) | Twenty-one offers retained after direct selection and group deduplication |
| [Marketplace pack sensitivity](marketplace-sensitivity-variants.csv) and [offers](marketplace-sensitivity-offers.csv) | Separate marketplace-included analysis with 20 units and 27 observations |
| [Statistics](statistics.json) | Exact numerical results, group counts and check windows |
| [Charts](charts.html) | Two static, labelled charts with numeric values and a separate caption for dry-scoop powder |
| [Reproduction](reproduce.mjs) | Local verification using the repository's existing CSV parser, with zero network access |

## Reproducing the results

Filter to direct offers for the primary view. Twenty-two exact variants have qualifying direct offers. For each recipe, format and
pack size/count, keep the lowest numeric variant ID with a qualifying offer.
Within each variant and analytical retailer group, keep the lowest delivered
offer, using numeric observation ID as a tie-breaker. The same rule across
groups selects the variant's calculation price. The comparison groups GYM
HIGH and Whey Okay together for analytical purposes.

| Result | Arithmetic |
| --- | --- |
| Delivered price | Item pence + recorded delivery pence |
| Declared grams per pack | Declared servings × declared monohydrate mg per serving ÷ 1,000 |
| Cost per serving in pounds | Delivered pence ÷ 100 ÷ declared servings |
| Cost per 5 g in pounds | Delivered pence ÷ 100 × 5 ÷ declared grams per pack |
| Cost of 30 servings used | 30 × cost per serving |
| Whole-pack count for 30 servings | 30 ÷ declared servings, rounded up to a whole pack |
| Item-only whole-pack cash | Whole-pack count × item pence |
| Separate-delivery model | Whole-pack count × delivered pence |
| Same-variant price gap | Highest minus lowest retained group total, across at least two groups |
| Six-hour sensitivity | Same gap calculation after excluding variants with more than six hours between their earliest and latest retained observations |

Use the powder subset for the main median and range, and the mix-in subset
for the dry-scoop sensitivity. The one-unit-per-family powder sensitivity keeps
the lowest variant ID per recipe family. Quartiles are linearly interpolated
(type 7). The capsule and gummy rows are individual examples. Rounded article
figures are calculated after analysis.

Run `node reproduce.mjs` from this directory in the existing repository
environment. The script checks stored calculations, selection, subgroup counts
and the marketplace view. The CSVs and formula table also support spreadsheet
reproduction.

## Editorial scope

The data represent tracked exact products with sufficient retained label
evidence and qualifying offers. The named compound is creatine monohydrate.
Serving counts were declared on matching sources. A price gap records two or
more observations with their own check times. The whole-pack shipping scenario
assumes separate recorded single-pack postage and can differ from actual basket
charges. The individual nutrient declarations concern labels and are separate
from laboratory measurements.
