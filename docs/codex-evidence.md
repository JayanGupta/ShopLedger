# Codex Evidence Pack

## Problem

Three ShopLedger tickets covered invoice GST, order history and Khata payments,
and sellable inventory and cancellations. The goal was to reconcile billing and
restore reliable stock counts.

## Lifecycle record

| Stage | Decision and evidence | Model / reasoning effort |
| --- | --- | --- |
| Understand | Traced checkout, invoice, date, ledger and stock flows. Baseline GST audit had 7 mismatches. | Codex / unavailable |
| Plan | Reuse checkout pricing; compare chronological date keys; convert payment amounts; restore physical stock. | Codex / unavailable |
| Implement | Updated invoice, dates, orders, ledger, inventory and customer route. | Codex / unavailable |
| Test | Six synthetic regression tests in test/billing.test.js passed locally. | Codex / unavailable |
| Review | Checked invoice totals and GST for orders 1002, 1004, 1007 and 1008. Reconciliation fell from 7 mismatches to 0. | Codex / unavailable |
| Document | Added AGENTS.md and this evidence record. | Codex / unavailable |
| Release | Run npm install and npm start with Node 22+. No hosted deployment claimed. | Codex / unavailable |
| Automate | Billing tests run on pushes and pull requests through GitHub Actions. | Codex / unavailable |

The environment identified Codex based on GPT-6. Exact per-stage model IDs and
reasoning effort were not exposed. This record describes the current session.

## Prompt and decisions

Request summary: fix the three billing tickets and prepare a clean submission.
The work was reimplemented from the upstream baseline after reviewing an earlier
attempt. Existing public history remains available separately.

Invoice figures are recalculated from line items and coupons through checkout
pricing. Stock checks combine repeated product IDs. Cancellation restores
physical stock without modifying wholesale reservations. Settlements are
converted to numbers before addition.

## Verification

- npm test: 6 passed locally.
- GST audit: 7 mismatches before, 0 after.
- 1002: total 963.90, GST 45.90.
- 1004: discount 150.00, total 2194.50.
- 1007: total 1407.00, GST 127.00.
- 1008: total 590.00, GST 90.00.

No customer records or administrative keys are included in this record.
