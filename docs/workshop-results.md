# ShopLedger workshop results

The [architecture diagram](architecture.svg) maps the order flow from the browser through checkout, inventory, and the JSON store. The project instructions are in [AGENTS.md](../AGENTS.md).

Each ticket followed the same sequence. Characterization tests passed first, the running app reproduced the issue, and the new regression failed before any production code changed for that ticket. After the fix, the suite passed and the app was checked again. The tests use in-memory fixtures. Live checks used the ZIP seed data in a disposable project copy started with `npm start`.

| Ticket and test file | Suite before the fix | New regression on original behavior | Suite after the fix |
| --- | ---: | --- | ---: |
| 1. [Invoice and GST](../test/invoice.test.js) | 4 passed | 1 failed | 5 passed |
| 2. [Order history and Khata](../test/orders-ledger.test.js) | 13 passed | Both subtests failed | 16 passed |
| 3. [Stock and cancellation](../test/inventory.test.js) | 19 passed | Both subtests failed | 22 passed |

Test counts include earlier tickets and, where present, parent tests and their subtests.

## 1. Invoice and GST

| Running app check | Before | After |
| --- | --- | --- |
| GST Audit mismatches | 7 of 8 orders | 0 of 8 orders |
| Printable invoice #1002 | ₹1,083.24 total, ₹183.60 GST | ₹963.90 total, ₹45.90 GST |
| Reconciliation notice on #1002 | Shown | Cleared |

The failed regression recorded ₹109.80 GST on a mixed 5% and 12% fixture, where checkout computed ₹50.10. The invoice now uses checkout's totals and per-line breakdown. The characterization assertions for the HSN rates, pre-tax SAVE10 discount, and ₹150 cap were updated. The all-18%, no-coupon assertion was retained. The mixed-rate test follows the guide's description, and the live checks use the actual ZIP orders.

## 2. Order history and Khata

| Running app check | Before | After |
| --- | --- | --- |
| Default order history | #1004 appeared first | #1008 appeared first |
| January 30 to March 15, 2022 inclusive | Empty | #1008, #1007, #1006, #1005, #1004 |
| ₹500 string settlement | Total settled became the string `1200500`, balance went to −₹1,198,067.99 | Total settled ₹1,700, balance ₹732.01 |
| Non-numeric settlement | Accepted by the ledger in the characterization test | HTTP 400 in the running app |

The date keys now sort by year, month, and day. Final review added coverage for orders placed on the same date and retained newest-first order for those orders by using descending order ID. Settlements validate and convert amounts before updating the ledger. The audit entry uses the value recorded in the settlement. The characterization assertions for date order, date filtering, date keys, string settlement totals, and invalid string rejection were updated. The fiscal-year, numeric settlement, and zero and negative settlement assertions were retained.

## 3. Stock and cancellation

| Running app check | Before | After |
| --- | --- | --- |
| Buy the last sellable unit of DRY-001 or SPC-001 | HTTP 409 for either product | HTTP 201 for either product |
| Buy more stock than is sellable | HTTP 409 | HTTP 409, including when quantity is split across lines |
| Cancel pending order #1007 | DRY-001 physical stock stayed at 1 | DRY-001 went from 0 to 2 after the last unit had sold |
| Retry the cancellation | HTTP 400 | HTTP 400, with DRY-001 stock still at 2 |

The regression exposed duplicate cart lines exceeding the available quantity and a cancellation that left three units deducted. The stock check combines quantities by product. Cancellation restores physical stock by the order item's ID, preserves wholesale reservations, and uses the existing guard against cancelling twice. The three characterization assertions were updated to reflect exact-stock sales and physical restocking. Checks for excessive quantity and the inventory helper's zero-quantity behavior were retained.

## Final verification

`node --test` finished with **22 passed, 0 failed**. Final live checks passed for all three tickets. All temporary servers were stopped.

The ZIP baseline comparison identified changes in `lib/invoice.js`, `lib/orders.js`, `lib/dates.js`, `lib/ledger.js`, `routes/customers.js`, and `lib/inventory.js`. The original `data/db.json` SHA-256 stayed `5EB8A81A552CA87E4D0A1A5C78AE0312AF93E45CB70F490470A761460C141B09`. The workspace had no lockfile before or after the fixes. No dependencies were added to the project, and the architecture diagram retained its original checksum.
