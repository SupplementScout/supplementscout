# PPLabs disabled registration release proposal

Status **prepared for owner review**, 11 December 2026. This proposal installs the closed retailer 17 profile in the existing production registrar and parent approval allowlist. It has no activation or business-write authority.

## Exact release boundary

- The [approval index](PPLABS-EXACT-REGISTRATION-2026-12-11-APPROVAL.json) binds the forward and rollback SQL, selector, closeout patch, installed function definitions, owners, ACLs and retained qualification proposals.
- The exact native GB Shopify manifest includes 1,339 existing mapped offers. Segment A has 671 and B has 668, with zero overlap. The six held offers are 4881, 5061, 5062, 6120, 6121 and 6122.
- Each parent may use one segment only, with up to 50 children and 20 rows per child. The three approval roles remain separate. Existing approval, source freshness, before-state, replay and atomic execution checks continue to apply.
- The existing shared runner uses a preparation-only profile. Review Queue publication and Watchdog observation stay disabled. No scheduled or manual workflow is added. Existing URL preservation and the £2.49/£75 shipping rule remain in force. The DB checks the exact existing mapping and preserves the outbound URL.
- Installation adds one allowlist entry with zero operational control plans, approval tokens, catalogue deltas, observations or workflow changes. A hosted migration and any automatic deployment from merging this draft require separate exact release approval.

## Verification and closeout

Run the [sealed selector](PPLABS-EXACT-REGISTRATION-2026-12-11-SELECTOR.json) against the intended production project and compare its single selected file and SHA-256. Verify the read-only before-state and existing function definitions and grants against the index. The selected applicator expects the existing exact environment and confirmation mechanism. Qualify the reviewed application commit and resolve any unrelated main or ledger movement before execution.

The isolated PostgreSQL harness ran the exact forward through the guarded applicator transaction parser. The rehearsal rolled it back and verified the original definitions. The same SQL installed on an isolated production-lineage fixture. Both exact segments registered with 34 children each under the existing ordinary registrar. Invalid retailer, wrong manifest, changed rows, mixed segments, overlapping children, oversized batches, URL drift and shipping drift all failed closed. Duplicate registration and replay left the control ledger unchanged. The rollback refused active plans and restored the exact prior definitions, owners and grants after the test plans were closed. Whey Okay, Holland & Barrett, Gladiator STAGING 12 and PRODUCTION 15 remained compatible with the isolated fixture. The fixture isolates registrar behavior and uses the existing downstream contract fixtures.

Production ledger remains at 278. STAGING remains at 121 with its separate 9 December V3 physical-size overlay and existing staging-only registrar lineage. The shared staging selector's original baseline remains 120. The proposed file is excluded from that selector and fails on a staging-target database. No staging migration is required.

After separately authorised production execution, independently read back ledger 279 and verify that the only new migration, registrar, allowlist, parent approver, ACLs and zero business deltas match the approval index. Use the existing applicator-generated repository closeout receipt and the [sealed closeout package](PPLABS-EXACT-REGISTRATION-2026-12-11-CLOSEOUT.json) to close the selector at 279 with zero pending files. The expected receipt and [exact patch](PPLABS-EXACT-REGISTRATION-2026-12-11-CLOSEOUT.patch) are prepared. The rollback is separately guarded and requires its own recovery approval.

## Qualification after registration

1. Verify the installed disabled profile and its exact manifest. Keep the six held offers unchanged.
2. Obtain approval for the existing zero-write 1,339-offer shadow. Compare the 20 previously applied stock corrections and keep them outside freshness execution.
3. After the shadow passes, obtain exact approval for the four-timestamp canary. Run the two segment parents sequentially through the existing guarded execution path. Independently verify all four before-states, both stock states, both shipping tiers, unchanged URLs, zero history additions, receipts and replay. Compare attributable I/O and interrupted-run recovery using the existing measurement window.
4. Retain the 1,319 timestamp-only candidates in the two existing 33-child partitions. Check the source window at execution time. The retained capture expires at 21:13:35.991 UTC on 11 December 2026. If necessary, take one new complete native GB capture and reseal any changed facts or package bytes. Release, shadow and canary success do not issue these execution approvals or enable a schedule.

## Independent Gladiator hold

Natural shared run `48691387429` fetched the complete GB Shopify source and failed at the classifier, before approvals or writes. Offer 4111 is mapping 4298, canonical product and variant 1408/4329 and Shopify parent and variant 7460054630445/41651419906093. The canonical description is empty. The native reader already classifies raw Shopify descriptions and carries the policy result into the offer classifier.

The retailer and manufacturer describe PEA, tart cherry and amino acids, with a CBD comparison and a melatonin reference in the surrounding copy. Those references reproduce the existing ingredient-review decision. The single native item request returned HTTP 429. The public text does not seal an exact complete ingredient panel for the mapped Peaches & Dreams pack, and binding the same description through #625 still leaves it subject to that decision. Preserve the hold and record the exact pack evidence for owner review through the existing policy path when available. [Gladiator product page](https://gladiatornutrition.co.uk/products/twp-sleep-e-a-a-zzzy) · [TWP product page](https://twpnutrition.com/products/sleep-e-a-azzzy-sleep-formula)
