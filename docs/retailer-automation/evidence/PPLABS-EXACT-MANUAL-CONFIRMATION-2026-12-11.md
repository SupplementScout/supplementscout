# PPLabs exact manual confirmation canary

Status **prepared for exact owner review**, 11 December 2026. Production registration, ledger 279 and the independent 1,339-offer zero-write shadow were verified before preparation. The source capture and exact four read-only plans are reused.

## Existing controls

Gladiator used the existing shared manual APPLY path with its existing registration, roles and independent postflight. Fit House PR #518 sealed its exact owner-approved confirmation subset and checked the validated rows before registration. Holland & Barrett explicitly released its full preparation-only profile before ordinary execution. The PPLabs runner retains preparation-only, with no workflow admission, Review Queue publication, Watchdog observation or price-observation producer.

This change extends the existing exact-confirmation guard to one pinned local package. The shared runner validates its exact target, migration ledger, source fingerprints, expiry, segment, offer and mapping pairs, prior SQL validator evidence and timestamp-only plan deltas. A fresh bounded before-state read and fresh SQL validation are mandatory. The existing registrar, separate approver and executor, and transaction-scoped receipt accounting operate on the approved segment only. Retained parent and child UUIDs plus the old timestamp condition prevent replay. The independently read after-state must demonstrate the exact timestamp changes and unchanged catalogue and history. Full profile writes still fail with `REFRESH_PROFILE_NOT_ACTIVATED`.

## Exact package and release boundary

| Artifact | SHA-256 |
|---|---|
| [Owner approval index](../../../config/retailers/precision-performance-labs-exact-manual-confirmation-20261211.json) | `e321100327517e00773162bf3ab002bc670e505017f6324e2261bdf512c22a4a` |
| Prior read-only package | `c0c5ad6a57700c706a94db0846cd43e042296e227c5bf318f4025559bd78c228` |
| Prior conditional proposal | `400965cf50b161387d5221f81784d842b09dca434298afdcae168a07d752f127` |

The retained source expires **2026-12-11 21:13:35.991 UTC**. The existing parent approval requires at least 30 minutes remaining in that window. The runner tests that condition before registration and caps the approval at the original source expiry.

Separate approval of the exact code release and resulting deployment is required. For live execution, obtain exact owner approval of the sealed index above, both segment commands and the identified released head. The raw prior validation package and retained native capture remain in the protected local evidence area. Use the existing role credentials from clean local `main` matching current `origin/main`. The new mode rejects scheduled and GitHub Actions environments.

For each authorised segment, run the shared `scripts/fit-house-offer-refresh.js` entrypoint with `RETAILER_REFRESH_PROFILE=precision-performance-labs`, `--target=production`, `--mode=apply`, `--scope-segment=A` or `--scope-segment=B`, `--manual-confirmation=<exact owner approval index SHA-256>`, `--validated-package=<sealed read-only package path>` and `--source-capture=<retained native GB Shopify JSON path>`. Each command applies one child. Complete Segment A and its independent postflight before Segment B.

Segment A is **4794 / 4981**, **4798 / 4985** and **5109 / 5296**. Segment B is **5471 / 5658**. Expected business delta is four verified timestamps, with zero price, stock, shipping, history, mapping or catalogue changes. Verify the per-segment committed receipts, scoped after-state and replay rejection. An ambiguous or partially applied attempt requires existing recovery and independent readback before any further operation.

After successful canary qualification, reconcile the consumed rows against the 1,319 timestamp-only candidates. Later bulk freshness still requires its own exact authority. Preserve the previous 68-call shadow I/O record and use the existing observation SQL and Dashboard window for the live canary.
