# ShopLedger release verification

All three tickets were verified on December 6, 2026 using the organizer’s ShopLedger v0.8.4 starter. The original and fixed copies were exercised on loopback. The workshop deck describes each ticket separately. This release integrates them in one app. [Workshop deck](https://codex-workshop.aridwave8.chatgpt.site/)

| Ticket | Starter behavior | Fixed result |
| --- | --- | --- |
| Invoice & GST | Seven of eight orders mismatched. Invoice #1002 showed ₹1,083.24. | All eight original orders match on subtotal, discount, GST, and total. The browser audit reports zero mismatches. Printable #1002 shows ₹45.90 GST and ₹963.90 total. #1004 applies the ₹150 discount cap and bills ₹2,194.50. |
| Order history | #1004 was first and the Jan 30 through Mar 15 filter returned no rows. | #1008 is first. The same date filter returns #1008, #1007, #1006, #1005 and #1004, in that order. HTTP verification also covered combined date and status filtering. |
| Khata settlement | A string payment of `"500"` set the settled total to `"1200500"`. | The browser records a numeric ₹500 settlement. Meera has ₹1,700.00 settled and ₹732.01 due. Five invalid API inputs returned HTTP 400 and made no writes. |
| Stock & cancellation | The browser rejected the last sellable units. Cancelling #1007 left stock unchanged. | The browser sold the last units of ghee and chilli and rejected another purchase. After cancelling the new order and #1007, ghee had 3 physical units and sunflower oil had 24 physical, 4 reserved, and 20 sellable. Repeating cancellation returned HTTP 400 and made no additional stock or Khata change. |

The invoice reuses the checkout calculation, while the GST audit still compares against separate saved checkout figures. Order History shares one validated calendar key for the stored and date-picker formats. Khata uses numeric currency amounts before saving. Previously corrupted ledger records are outside this repair. Inventory counts cumulative quantities and restores physically deducted items using their saved IDs.

## Automated checks

| Suite | Cases | Coverage |
| --- | --- | --- |
| Invoice | 7 | Percentage and flat coupons, caps, mixed and single HSN rates, cent rounding, printable totals, reconciliation warning. |
| History | 6 | Both calendar formats, inclusive and one-sided filters, same-day ordering, invalid dates, search and status, fiscal year. |
| Khata | 9 | Numeric and string payments, invalid and sub-cent inputs, rounding, recorded numeric strings, unknown customer, and invalid stored balances. |
| Inventory | 8 | Exact and excessive quantities, wholesale holds, duplicate lines, one-time physical restock, and Khata reversal. |

**30 passed.** The earlier ticket-specific test outputs record the failing starter regressions and the final suite covers all three. [Passing unit suite](../Workshop%20evidence/all-tickets-unit.txt) · [Starter HTTP evidence](../Workshop%20evidence/all-tickets-starter-http.txt) · [Final HTTP and persistence evidence](../Workshop%20evidence/all-tickets-final-http.txt) · [Browser evidence](../Workshop%20evidence/all-tickets-browser.txt) · [Verified invoice screenshot](../Workshop%20evidence/all-tickets-invoice-1002.jpg)

The original ZIP and workspace fixture matched their recorded SHA-256 checksums. The release adds an npm lockfile for reproducible installs without adding dependencies and connects `npm test` to the built-in Node test runner. Temporary servers were stopped after verification. [Starter integrity record](../Workshop%20evidence/starter-integrity.txt)
