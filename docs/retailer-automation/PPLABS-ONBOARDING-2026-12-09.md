# Precision Performance Labs: configuration and controlled pilot

Status: **PREPARED — PRODUCTION APPROVAL PENDING**. Starting main:
`35f7df4fec4ff596e9b4d03a980f625eec92a424`. The owner authorised preparation,
full matching, tests and one focused PR on 9 December 2026, then required a
configuration-first audit of every Shopify integration. No production mutation,
workflow dispatch, deployment, automatic publication or scheduling activation
is part of this preparation. Existing reliability recovery and SEO priorities
remain unchanged.

## Configuration-first architecture audit

| Existing integration | Source/onboarding implementation inspected | Reuse decision |
| --- | --- | --- |
| Discount Supplements | `scripts/adapters/discount-supplements-shopify.js`, `discount-supplements-stage1.js`, both JSON configurations | Older adapter validates retailer ID 4, its exact domain, six approved entries and historical baseline. Do not change its guards or copy it. Shared reader/projector supersedes the need for another source adapter. |
| Fit House | `scripts/adapters/fit-house-shopify.js`, `fit-house-shopify.json`, `fit-house-offer-sync.json` | Adapter binds the Fit House identity, historical product batches and fixed shipping. Reuse the shared refresh engine and typed policies, not its historical adapter. |
| KIOR | `scripts/adapters/kior-shopify.js`, `kior-shopify.json`, `kior-offer-sync.json` | Fixed 11-row source/export join, `kior.uk` URL check and one-brand assumptions make it unsuitable as an unchanged multi-brand onboarding CLI. No need to generalise it. |
| Jon's | `scripts/adapters/jons-supplements.js`, `scripts/config/retailers/jons-supplements.js`, `jons-supplements-offer-sync.json`, `scripts/jons-offer-refresh.js` | Historical CSV/JSON join and fixed pilots; dedicated refresh already uses the common Shopify reader. Reuse underlying source, identity and reviewed-package contracts. |
| Simply Supplements | `simply-supplements-offer-sync.json`, shared engine, existing identity/bootstrap scripts and historical Awin importer path | Current Shopify configuration proves threshold shipping and URL preservation. No Awin behaviour is applicable to PPLabs. |
| Gladiator Nutrition | Production/staging `gladiator-nutrition-*-offer-sync.json`, shared engine, reviewed catalogue packages and registration tests | **Closest pattern:** multi-brand Shopify, row manifest, threshold shipping, clean mapping URLs and tracked offer URLs. Reuse these mechanisms. |

The common `projectShopifyCanonicalRecords` already preserves product/variant
IDs, named options, prices, availability, SKU, optional barcode and variant URL.
`retailer-canonical-matcher` and `feed-variant-guards` already provide matching
and collision protection. No new adapter, parser, normaliser, matcher,
dependency or executable preparation command is included in this PR. One-off
assessment artifacts remain outside Git.

### Can this be configuration only?

Source acquisition, canonical matching, reviewed offer preparation, shipping
and affiliate destinations can use existing mechanisms plus PPLabs data.
There is no existing general affiliate query-parameter generator: the importer
accepts an already tracked `affiliate_url`, reviewed V2/V3 binds that URL, and
the refresh classifier supports `preserve_existing_urls`. A new generator or
BixGrow SDK is unnecessary. Prepare the URL using the standard URL API and
store it in the reviewed input.

End-to-end scheduled activation is **not currently config-only**: the shared
runner has an explicit `PROFILE_CONFIGS` allowlist, registration RPCs bind
approved retailer scopes, and workflows select approved profiles. Those controls
must remain closed until a real retailer ID, mappings, registration scope and
owner activation decision exist. Do not add a fake ID, route PPLabs through
Gladiator's registration RPC, or make the runner accept arbitrary paths.
No profile allowlist, RPC, workflow or permission change is included now.

The only executable changes proposed are two cases in existing test files:
the shared classifier must preserve PPLabs tracking and reject an unapproved
offer host/missing source, and the existing redirect must retain the exact
stored tracked variant destination in its click record. Runtime production
code changes are zero. Test filenames are unchanged; inventory stays 377.

## Source and commercial policy

Primary operational source: native Shopify `/products.json`, explicit `GB`
context, existing bounded retry, complete pagination, schema/byte limits and
raw/semantic fingerprints. Reference only:
<https://ppl-supplementscout-catalogue.onrender.com/feed.json>. No Render parser,
automatic fallback, keepalive service or new infrastructure is introduced.

`config/retailers/pplabs-shopify.json` is **PREPARATION_ONLY**, not a registered
refresh profile. It records the supplied commercial confirmation: BixGrow,
`bg_ref=1MzLuFD8Vv`, 5% standard, 7.5% Naughty Boy, retailer-confirmed lifetime
customer commission. The affiliate identifier is a public tracking ID, not a
credential. Purchase attribution, commission calculations and lifetime behaviour
remain independently untested. No commission subsystem is introduced.

Published standard UK shipping is GBP 2.49 below GBP 75, free from GBP 75;
applicable exclusions remain governed by the retailer's current policy at
<https://www.precisionperformancelabs.co.uk/policies/shipping-policy>.
The existing threshold policy supports this without code changes. Never infer
free shipping from missing data.

Keep `retailer_products.external_url` as the direct variant URL and `offers.url`
as the tracked copy. Construct the tracked copy with
`url.searchParams.set("bg_ref", "1MzLuFD8Vv")`, after checking the configured
HTTPS origin, product path and single exact variant parameter. This preserves
other parameters, replaces duplicate affiliate parameters and is idempotent.
All 2,679 URL transformations were checked in memory; no tracked live click or
SupplementScout `/go` request was made. Existing Next image configuration
already accepts the Shopify CDN. There are no frontend changes or runtime feed
requests.

## Full catalogue assessment

The new five-page capture at **2026-12-09T10:16:38.355Z** contains 1,075 products,
2,679 variants, 2,207 in stock and 472 out of stock. One availability differs
from the earlier read-only assessment; historical numbers were not frozen as
current truth. All records were passed through the existing projector/matcher,
global canonical-target collision check, existing commercial-source exclusions
and a strict comparison using the existing `brandFamily` normalisation. No
unapproved brand aliases were added.

| Terminal assessment outcome | Variants |
| --- | ---: |
| Exact existing variant candidates | 326 |
| Ambiguous product review | 1,127 |
| High-confidence product review, not auto-safe | 19 |
| Unmatched product review | 1,048 |
| Missing/ambiguous variant review | 116 |
| Brand review | 25 |
| Canonical-target collision | 2 |
| Existing commercial exclusion / missing brand | 16 |
| **Total** | **2,679** |

The unmatched rows cover **527 source product families**. Missing/ambiguous
variants cover **52 families**; this is not a claim that 116 new variants should
be created. The 326 exact candidates comprise **265 in stock / 61 out of stock**.
All barcodes remain null; none was invented or promoted to canonical GTIN.

Brand holds include `Strom Sports` versus canonical `Strom` and `CNP Professional`
versus `CNP`. Size/flavour review examples include HydraMAX 420g Berrylicious /
Sour Appletasic and capsule-count variants whose source options require review.
Two separate Bulk DOPE 510g Strawberry & Lime source variants target the same
canonical identity and share SKU `BLK002`; both are held. Native SKU coverage is
2,678/2,679, with that one duplicate group. No name-only deduplication is performed.

An additional existing importer preflight accepted **321 candidates (260 in
stock / 61 out of stock)** and held five: three `90 Tabs`/`200 Tabs` count-size
cases, one `44 Packs` case and one missing canonical variant. These are **local
planner candidates**, not approved or independently SQL-validated publishable
offers. Production-publishable/approved offers remain **zero**.

## Exact proposed pilot

`config/retailers/pplabs-pilot-proposal.json` contains the exact **20 in-stock
variants across eight existing canonical families**: one Naughty Boy Menace,
six flavoured creatines and thirteen protein variants. It includes multi-flavour
families, both shipping tiers, direct/tracked URLs, source capture/fingerprint
and canonical IDs. It explicitly forbids execution and has no retailer ID.

The initial proposal excludes new canonical products, new canonical variants,
default/count ambiguities and every held row. Existing importer dry-run over
these 20 gives 20 planned / zero blocked, with only mapping/offer/initial history
creates. This uses a clearly synthetic, local-only retailer identity because
production PPLabs does not yet exist. The resulting artifact cannot be reused
for production. A simulated typed after-state returns **20 mapping/offer/history
no-ops**, zero blockers and zero database writes on repeat. This proves planner
replay, not database atomicity or live idempotency.

Independent GET-only readback of eight direct Shopify `.js` endpoints at
**2026-12-09T10:30:31.962Z** confirms **20/20** product relationships, variant
labels, prices and stock states. No GTIN or nutrition enrichment was performed.

## Guarded activation operations, prepared but not executed

1. Obtain explicit owner approval for identity-only registration of
   `Precision Performance Labs`, slug `precision-performance-labs`, origin
   `https://www.precisionperformancelabs.co.uk`. Expected delta is one retailer
   and zero products, variants, mappings, offers or history. Bind a fresh source
   artifact hash, authorization correlation ID, expiry and production identity
   using `buildRetailerIdentityBootstrapPlan`.
   The exact prepared plan is
   `docs/rollouts/pplabs-retailer-registration-plan-2026-12-09.json`, fingerprint
   `f945526cbee57461db5ef44e28ac5546`. The installed production validator accepted
   it in a READ ONLY transaction at 10:36:25 UTC, proving zero slug/name/origin
   matches and the identity-only delta. It expires at 12:36:25 UTC; regenerate
   and revalidate if expired. Its authorization UUID is a correlation binding,
   not an owner approval, and no approval receipt has been created.
2. Use existing role-separated functions:
   `validate_retailer_identity_bootstrap_plan(jsonb,text,uuid,timestamptz)` under
   the validator; after owner approval,
   `approve_retailer_identity_bootstrap(jsonb,text,uuid,timestamptz)` under the
   approver and `apply_approved_retailer_identity_bootstrap(uuid,text,text,text,uuid,text,text,text)`
   under the executor. Re-read the returned real retailer ID and exact delta.
   Never allocate or guess the production ID during preparation.
3. Re-capture/revalidate this exact pilot, bind the real ID and current before
   state, and seal the existing Reviewed Catalogue V2 package for
   `map_existing_variant` only. V2 already supports separate affiliate URLs and
   these existing explicit variants. Do not add V3 evidence mechanisms or new
   canonical facts just for onboarding. Obtain the required exact package owner
   review; do not turn this proposal into `OWNER_APPROVED` automatically.
4. Use `scripts/import-products.js --mode=feed --dry-run` with its existing
   `--target`, `--csv`, `--reviewed-manifest`, `--reviewed-manifest-sha256` and
   `--reviewed-profile` bindings. Use existing
   `scripts/reviewed-catalogue-package-executor.js --mode=preflight` with target,
   exact manifest/hash/profile and output arguments for protected SQL validation.
   Run staging and atomicity/rollback verification before requesting publication.
5. Only after the established approval/verification requirements are satisfied,
   use that same executor's `--mode=apply`; approval and apply stay role separated.
   Require independent full postflight, exact 20/20 mapping/offer/initial-history
   deltas, canonical-data stability and fresh no-op idempotency. Never substitute
   a direct database write, broad CSV apply or workflow dispatch.
6. Extend the one approved mapping manifest in further reviewed batches from the
   321 planner candidates. Register a PPLabs shared refresh profile only after
   actual identities and scope receipts exist. Keep new discovery review-only,
   fail closed on missing/collapsed sources, retain tracking and threshold
   shipping, and preserve existing freshness/commercial guards. Scheduling needs
   its separate activation approval and observed natural scheduled completion.

## Verification and remaining boundaries

Project Guardian passed before and after preparation. Quick/full gates and 44
focused tests pass, including TypeScript, ESLint (five existing warnings), sealed
test inventory, baseline migration validation and the isolated production build.
Exact test totals are recorded in the companion evidence. Two existing
PostgreSQL static checks pass; two database integration checks skip because the
Docker daemon is unavailable. No isolated atomicity/rollback result is claimed.

The standard protected staging validator credential is absent. Production
validator preflight used verified TLS, the existing protected login/role and a
READ ONLY transaction; all six identity-bootstrap/V3 validation/approval/apply
functions are installed. No approval or apply function was called. Function
digests and artifact hashes are in
`docs/rollouts/pplabs-onboarding-preparation-2026-12-09.json`.

Production registration approval, staging/atomicity verification, real-ID-bound
pilot validation/publication, live postflight/idempotency, purchase attribution
and scheduling evidence remain outstanding. No unrelated retailer reliability
status is changed or represented as recovered.
