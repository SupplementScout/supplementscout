# Protein powder shopping study · dataset guide

This extract accompanies [Protein powder price versus value in 24 UK shopping observations](/guides/protein-powder-price-vs-value-study). The fixed snapshot was assembled on 11 December 2026 at 17:03:15 UTC. Included offer checks span 10 December at 21:13:35 UTC to 11 December at 01:38:01 UTC. These offers were historical, non-simultaneous observations.

| File | Contents |
| --- | --- |
| [Eligible variants](eligible-variants.csv) | The 24 exact variants, retailer checks and declared nutrition |
| [Dataset](dataset.json) | The same records in structured JSON |
| [Screening outcome](screening.json) | Included variant IDs and the reasons for 48 exclusions |
| [Statistics](statistics.json) | Main results and sensitivities |
| [Charts](charts.html) | Delivered pack prices and protein unit costs for four examples |
| [Reproduction](reproduce.mjs) | Offline numerical checks, with no dependencies |

Variant IDs identify exact product selections in the public product URLs. The item, delivery and delivered amounts describe one pack in UK pence. Stock and freshness refer to the recorded observation and 24-hour cutoff. A positive item price, known delivery and active exact variant mapping are required. Marketplace-only and stale direct offers are excluded.

Six serving counts were explicitly declared on a reviewed retailer page and bound to the matching manufacturer pack or serving basis. Each source URL is supplied with the relevant field. Cost per 25 g in pounds equals delivered pence × 25 ÷ (100 × servings × declared protein per serving). The files retain calculation inputs at full precision. Displayed currency is rounded to the nearest penny.

Download the reproduction script with the dataset, the screening extract and the statistics in one folder. Run `node reproduce.mjs` with Node.js 22 or newer. Family sensitivity uses the median of the seven within-family medians. A secondary sensitivity removes the six retailer-declared serving counts. Another selects the lowest variant ID within each family, independently of price.

When citing a figure, link to the [methodology](/guides/protein-powder-price-vs-value-study#methodology), identify the snapshot and name the relevant variant or statistic. No included exact variant qualified across two retailer groups. The sample does not measure UK-wide prices or nutritional quality.
