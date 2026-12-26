# Order history, Khata and inventory fixes

## Ticket 1 — Order history and settlements

- Sort by calendar date descending, then by descending order ID for same-day sales. Keep stored and displayed dates in DD/MM/YYYY. Accept both DD/MM/YYYY and YYYY-MM-DD for inclusive, independently optional bounds. Preserve status and search filters.
- The sample history starts at #1008 and ends at #1001. January 30 through March 4, 2022 returns #1007, #1006, #1005 and #1004 in that order.
- Accept numeric payments and decimal strings from the browser. A ₹500 payment against ₹1,200 settled and ₹1,232.01 due must leave ₹1,700 settled and ₹732.01 due. Store the payment as a number and keep balances at paise precision.
- Reject invalid, non-finite and nonpositive payments with HTTP 400 before changing the account, settlement history or audit log.

## Ticket 2 — Last unit and cancellation

- Sellable quantity is physical stock minus wholesale reservations, floored at zero. Allow the exact sellable quantity. Reject excess demand across all lines for the same product with HTTP 409.
- Selling one DRY-001 or SPC-001 leaves zero sellable units. SPC-001 keeps three reserved units.
- On a fresh copy, cancelling #1007 restores two DRY-001 and two OIL-001 units. Physical counts rise from 1 to 3 and 22 to 24. Preserve reservations, cancellation metadata and the existing Khata reversal. A second cancellation must have no effect.

## Verification

Run `node --test` with in-memory fixtures. Compare the original database SHA-256 and lockfile state before and after testing. Exercise the API only on a disposable copy with fresh data for each run. Cancel any test sales before checking #1007. Verify persisted results through fresh GET requests and stop the temporary server.
