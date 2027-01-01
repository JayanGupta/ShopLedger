# ShopLedger verification

[Workshop pull request #769](https://github.com/JayanGupta/ShopLedger/pull/769) · [Upstream baseline](https://github.com/JayanGupta/ShopLedger/commit/68c85a9) · [Reviewed code](https://github.com/YogeshvariS/ShopLedger/commit/f177af00e86a42cf9e96ef719963d6138f595f6f)

The screenshots compare the original app and the revised app in Chrome 159. Each run used the same eight synthetic orders and a fresh in-memory store for independent scenarios. Product names are abbreviated and customer names are fictional. The dates, prices, HSN codes, reservations and balances reproduce the reported cases. No database export is needed.

## [Issue #1 • Invoices and GST](https://github.com/JayanGupta/ShopLedger/issues/1)

| Check | Original | Revised |
| --- | --- | --- |
| GST Audit | [7 of 8 mismatches](gst-before.png) | [8 balanced, ₹0 variance](gst-after.png) |
| Order #1002 | [₹1,083.24](invoice-1002-before.png) | [₹963.90](invoice-1002-after.png) after ₹102 off and ₹45.90 GST |
| Order #1004 | [₹2,378.88](invoice-1004-before.png) | [₹2,194.50](invoice-1004-after.png) after the ₹150 cap and ₹104.50 GST on groundnut oil |

For a new sale add one Rice, one Butter and one Tea. Apply `SAVE10` to ₹1,040 across 5%, 12% and 18% slabs. The [preview](mixed-preview-after.png), saved order and [printable invoice](mixed-invoice-after.png) agree on ₹1,015.56. [GST Audit](mixed-audit-after.png) reconciles all nine. The automated suite also changes a saved tax amount and verifies that the report still flags the discrepancy.

## [Issue #2 • Inventory and cancellation](https://github.com/JayanGupta/ShopLedger/issues/2)

| Check | Original | Revised |
| --- | --- | --- |
| DRY-001, one physical and none reserved | [Last jar blocked](ghee-before.png) | [Sale succeeds](ghee-after.png), zero left |
| SPC-001, four physical and three reserved | [Last packet blocked](last-unit-before.png) | [Sale succeeds](last-unit-after.png), all three reserved units remain |
| Cancel pending #1007 | [Status changes](cancellation-before.png) | [Status changes](cancellation-after.png) and the debit is reversed |
| Stock after cancellation | [Ghee 1, sunflower oil 22](restored-before.png) | [Ghee 3, sunflower oil 24](restored-after.png), four oil units still reserved |

The API rejects a second cancellation. If a product, the original account or a valid debit is missing, no stock is restored and no reversal is posted. Repeated lines cannot together exceed the sellable stock.

## [Issue #3 • History and Khata](https://github.com/JayanGupta/ShopLedger/issues/3)

| Check | Original | Revised |
| --- | --- | --- |
| Newest first | [#1004 first](history-before.png) | [#1008 then #1007](history-after.png) |
| 1–31 January 2022 | [Eight orders](january-before.png) | [#1004, #1003, #1002](january-after.png) |
| Demo Buyer pays ₹500 | [−₹1,198,067.99 due](khata-before.png) | [₹1,700 settled, ₹732.01 due](khata-after.png) |

A separate browser run verified a credit sale, payment and reversal. Starting at ₹1,232.01, selling one chilli packet increased the balance to ₹1,478.41. A ₹500 payment reduced it to ₹978.41. Cancelling the sale left ₹732.01 due and restored four physical units with three reserved. The payment remained on the account.

## Reproduce and review

1. From the project root run `npm install`, `npm test` and `npm run demo`. Open the loopback URL printed by the server.
2. Use GST Audit, Order History, Customer Khata and New Order to repeat the checks. Restart the demo before each independent example.
3. Review [HTTP tests](../../test/api.test.js), [invoice fixtures and tests](../../test/invoice.test.js), [business rules tests](../../test/workshop.test.js) and [the shared dataset](../../fixtures/workshop.js).

### Codex review record

Codex traced checkout, invoice and cancellation paths, checked the issue examples against the fixtures, wrote regression tests and drove the browser through the real Express routes. Two new tests initially failed. Non-decimal ID strings could select the wrong record, and a malformed saved debit allowed a partial reversal. Decimal ID validation and a preflight check before releasing stock fixed both cases. The review also covered inclusive date bounds, same-day ordering, coupon eligibility and caps, credit limits, and rejected requests that must leave state unchanged.

- A clean installation resolved Express 4.22.3 and body-parser 1.20.9. Node.js 26.15.0 ran 36 tests with 36 passes and no skips.
- ESLint 9.39.5 passed with the recommended JavaScript rules and Node/browser globals in an isolated QA environment. The repository has no lint script.
- All 24 JavaScript source, fixture, demo and test files passed `node --check`. Express serves static files with no build script. The demo served HTML, JavaScript, CSS and an invoice and accepted a cancellation without a database file.
- Chrome ran the original and revised flows without uncaught page errors. The images in this folder are direct captures of the relevant app sections.
