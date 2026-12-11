# UK pre-workout price per serving study

The [article](/guides/uk-pre-workout-price-per-serving-study) describes the 11 December 2026 snapshot. Included checks span 10 December at 21:13:35 UTC to 11 December at 19:34:05 UTC. The snapshot cutoff was 20:11:06 UTC on 11 December.

| File | Contents |
| --- | --- |
| [Exact variants](eligible-variants.csv) | Each exact flavour and pack with the cheapest eligible delivered offer and the source of the serving declaration |
| [Eligible offers](eligible-offers.csv) | All 95 direct observations with item price, recorded delivery, delivered total and timestamp |
| [Dataset](dataset.json) | Both extracts in structured JSON |
| [Statistics](statistics.json) | Main statistics and sensitivity calculations |
| [Charts](charts.html) | Family medians with a text equivalent |
| [Reproduction script](reproduce.mjs) | Offline checks and deterministic generation of both CSVs, the statistics and chart |

Item, delivery and delivered figures are integer UK pence. Per-serving results are in pounds. The exact public variant ID also appears in the product link. Each stock check was within 24 hours of the cutoff. The eligible extract requires a canonical exact pack, an applied serving declaration, known delivery and a current in-stock offer. Marketplace offers are excluded. GYM HIGH and Whey Okay count as one analytical group where applicable.

Download the files together and run `node reproduce.mjs` with Node.js 22 or newer to reproduce and verify the downloadable results. Use `--write` to regenerate the derived files. The script uses the lowest delivered offer per exact variant and retains the lowest eligible offer per retailer group for same-variant spreads. Family sensitivity uses the median of within-family medians. The item-only sensitivity independently selects the lowest item price per variant.

Cite SupplementScout, the snapshot date, the relevant exact variant or statistic and the [methodology](/guides/uk-pre-workout-price-per-serving-study#methodology). The convenience sample includes repeated flavours. The price observations do not represent current checkout prices or imply equivalent formulation, quality or effect.
