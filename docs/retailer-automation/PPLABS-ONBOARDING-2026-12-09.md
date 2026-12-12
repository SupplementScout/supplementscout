# Precision Performance Labs: configuration and controlled pilot

Status: **IDENTITY LIVE VERIFIED — PILOT STAGING QUALIFICATION BLOCKED**.
Starting main:
`35f7df4fec4ff596e9b4d03a980f625eec92a424`. The owner authorised preparation,
full matching, tests and one focused PR on 9 December 2026, then required a
configuration-first audit of every Shopify integration. A later explicit owner
approval authorised only production retailer identity registration. That step
is complete; do not repeat it. Pilot offer approval/publication, staged fixture
changes, merge, deployment and scheduling remain gated. Existing reliability
recovery and SEO priorities remain unchanged.

## Identity registration outcome and current next boundary

The unchanged approved plan `f945526cbee57461db5ef44e28ac5546` was revalidated
before its 12:36:25 UTC expiry, with the same source hash, deployed function
digests and exact zero-name/slug/origin-match state. Existing role-separated
approval and apply created retailer **17**, Precision Performance Labs, at
10:51 UTC. No plan regeneration or renewed approval was needed.

The guarded receipt reports retailers **14 -> 15**, products **1494 -> 1494**,
variants **4228 -> 4228**, mappings/offers **4665 -> 4665** and history
**72276 -> 72276**. A fresh read-only connection confirmed the exact new row,
one identity match and unchanged digests for every existing retailer and all
five other tables. Exact consumed-approval replay was rejected; the original
absence validator now rejects slug/name/origin counts of one. Another fresh
read confirms no additional business writes. Approval-ledger creation and
consumption are the existing required control writes, not offer approval.

Fresh source capture at **10:59:41.327 UTC** retains semantic fingerprint
`44eb42684624160e12181037b807765bccfd45dfd8b974181cb3c6bef163dfa4`.
All **321/321** frozen candidates, including **20/20** original pilot variants,
pass current identity guards, the existing planner and the installed production
read-only reviewed-plan validator against actual retailer 17. Prices are
unchanged. This validation creates no approval or offer.

The exact pending pilot now uses the existing V2 executor with two input
manifests: `pplabs-pilot-paid-v2.json` (16 rows at GBP 2.49 shipping) and
`pplabs-pilot-free-v2.json` (four rows at GBP 0 shipping). V2 binds one shipping
cost at the manifest retailer level, so splitting data is necessary; changing
the shared validator or delivery policy is unnecessary. Every row passes the
existing `validatePlan` contract. Both loaders intentionally reject
`PENDING_OWNER_APPROVAL`; no owner decision has been manufactured. Canonical
CSVs/dry-run artifacts are retained at their checksummed existing
`tmp/retailer-feeds/pplabs/` paths, outside Git. The proposal is bound to 17,
not an assumed future ID.

The remaining **301** candidates also pass production read-only SQL validation:
**240 in stock / 61 out of stock**, zero new canonical products or variants.
The private, checksummed expansion proposal groups them into **17 batches of at
most 20**, partitioned by stock and shipping tier. Expansion follows successful
pilot postflight/idempotency and separate owner approvals, using the same
reviewed packages and eventual single approved refresh manifest.

Current execution receipts and artifact hashes:
`docs/rollouts/pplabs-identity-registration-2026-12-09.json`. The earlier
preparation evidence below is historical and is not a claim that registration
is still outstanding.

## Staging and database verification

The access blocker is resolved without creating credentials or changing ACLs.
The existing root `.env.staging.validator.local`, approver and executor files
pass the current credential parser; supported
`SUPPLEMENTSCOUT_REVIEWED_STAGING_*_CREDENTIAL_FILE` overrides select them.
Verified TLS and the exact staging validator login/role attest READ ONLY.
Direct table access is correctly denied, so qualification uses the existing
`read_reviewed_catalogue_import_state` bounded RPC. One existing staged mapping
was read successfully; it was not modified.

This exposed a separate qualification boundary. Staging has V3 validation and
approval/apply functions but lacks the V2 reviewed read-validator/approval
interfaces used by the prepared production packages. Its bounded catalogue
matches only five of these 20 source variants (Per4m Sherbet and Applied
Creatine); fifteen need staged identity/fixture qualification. Production IDs
1168, 1170 and 1176 currently denote unrelated staged products, so copying or
forcing production IDs would be unsafe. No existing staged row, schema,
credential or permission was changed. Do not install a production-only migration
unchanged or silently replace a staging requirement with production reads.

The already installed Docker engine and existing PostgreSQL 17 image were
started. The existing atomic import, retailer identity bootstrap, reviewed
bounded-state and URL-identity integration suites now pass **5/5, zero skips**.
They exercise real SQL approval, atomic execution, rollback fault injection,
consumed/expired approvals, replay and migration rollback under separated roles.
Production credentials were removed from the test environment. Disposable test
containers were stopped by the existing harness. No dependencies or
infrastructure were provisioned. This completes isolated mechanism verification,
not a live staged PPLabs pilot execution.

[Staging identity proposal and deployed V3 findings](../rollouts/pplabs-staging-identity-proposal-2026-12-09.md) supersede the limited inventory probe above. The staging audit found a legacy NXT Beef Protein Isolate parent and identified a raw size or count requirement for the 15 proposed variant creations.

**9 December development and staging scope:** the owner accepted the three existing-variant rows. The shared correction is confined to the existing-variant V3 legacy projection. The [staging approval package](../rollouts/pplabs-v3-projection-2026-12-09.md) contains the exact migration, live ledger preflight and guarded retailer bootstrap. Live deployment, staging mutations and production publication remain gated.

**Prior staging assessment:** the existing-variant canary avoids canonical fixtures. Its five initial candidates and two commercial coverage candidates fail the deployed V3 legacy size projection even with reviewed manufacturer evidence. See the [three-row staging proposal, evidence and approval sequence](../rollouts/pplabs-existing-staging-canary-2026-12-09.md). The owner ruled out retailer changes. Production retailer 17, the 20-row pilot and the 301-candidate expansion stay in scope.

**Original approval boundary:** a controlled staging qualification scope for the same
frozen 20 source identities, using existing supported staged interfaces and
independently matched stage IDs/fixtures, with zero production offer writes and
no modification of unrelated staged rows. The six unmatched source families
and exact 15 source variant IDs are retained in the staging qualification
receipt. Owner identity/fixture and any schema-selection decisions must follow
the existing guarded paths; this task does not authorise them automatically.
Only after that qualification may the two exact pilot packages be promoted
through owner review for publication. No stage/approval guard is bypassed.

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
and canonical IDs. It now explicitly forbids execution pending staging/owner
approval and is bound to actual production retailer **17**.

The initial proposal excludes new canonical products, new canonical variants,
default/count ambiguities and every held row. Existing importer dry-run over
these 20 gives 20 planned / zero blocked, with only mapping/offer/initial history
creates. The initial preparation used a clearly synthetic, local-only retailer
identity because PPLabs did not then exist. That historical artifact cannot be
reused for production and has been superseded by the current real-ID packages.
A simulated typed after-state returns **20 mapping/offer/history
no-ops**, zero blockers and zero database writes on repeat. This proves planner
replay, not database atomicity or live idempotency.

Independent GET-only readback of eight direct Shopify `.js` endpoints at
**2026-12-09T10:30:31.962Z** confirms **20/20** product relationships, variant
labels, prices and stock states. No GTIN or nutrition enrichment was performed.

## Guarded activation operations

1. **COMPLETED — do not repeat.** The owner approved identity-only registration of
   `Precision Performance Labs`, slug `precision-performance-labs`, origin
   `https://www.precisionperformancelabs.co.uk`. Expected delta is one retailer
   and zero products, variants, mappings, offers or history. The registered ID
   is **17**. The completed operation bound the source
   artifact hash, authorization correlation ID, expiry and production identity
   using `buildRetailerIdentityBootstrapPlan`.
   The exact prepared plan is
   `docs/rollouts/pplabs-retailer-registration-plan-2026-12-09.json`, fingerprint
   `f945526cbee57461db5ef44e28ac5546`. The installed production validator accepted
   it in a READ ONLY transaction at 10:36:25 UTC, proving zero slug/name/origin
   matches and the identity-only delta. It expires at 12:36:25 UTC; regenerate
   and revalidate if expired. Its authorization UUID is a correlation binding,
   not itself an owner approval. The later explicit owner approval created and
   consumed receipt `3831bf60-42be-4117-9055-e3268d4f6972` exactly once.
2. **COMPLETED.** Existing role-separated functions were used:
   `validate_retailer_identity_bootstrap_plan(jsonb,text,uuid,timestamptz)` under
   the validator; after owner approval,
   `approve_retailer_identity_bootstrap(jsonb,text,uuid,timestamptz)` under the
   approver and `apply_approved_retailer_identity_bootstrap(uuid,text,text,text,uuid,text,text,text)`
   under the executor. Independent real-ID/delta readback and idempotency pass.
3. **PREPARED, NOT APPROVED.** Fresh source/current before-state is bound to the
   real ID in two existing Reviewed Catalogue V2 packages for
   `map_existing_variant` only. V2 already supports separate affiliate URLs and
   these existing explicit variants. Do not add V3 evidence mechanisms or new
   canonical facts just for onboarding. Obtain the required exact package owner
   review after staging qualification; do not turn this proposal into
   `OWNER_APPROVED` automatically.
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
Exact test totals are recorded in the companion evidence. The initial two
database integration skips are historical; current isolated PostgreSQL
verification passes five tests without skips, as recorded above.

The initial preparation used only READ ONLY production validation; its missing
staging credential/default-path and Docker skips have been superseded by the
current access resolution and five passing database tests above. The historical
preparation function digests and artifact hashes are in
`docs/rollouts/pplabs-onboarding-preparation-2026-12-09.json`.

Identity registration and isolated atomicity/rollback verification are complete.
Live staging qualification, pilot approval/publication, live offer postflight/
idempotency, purchase attribution and scheduling evidence remain outstanding.
No unrelated retailer reliability status is changed or represented as recovered.
