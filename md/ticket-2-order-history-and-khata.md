# Ticket 2 — Order History dates and Khata settlements

## Order History

Order History compared dates as day-first text, so the day of the month took precedence over the month and year. `lib/dates.js` now converts stored dates and date-picker values to `YYYY-MM-DD` keys. `lib/orders.js` uses those keys to sort newest first and apply inclusive date-range filters. Orders on the same day sort by descending order ID. The displayed dates still use the format stored on each order.

The Order History API returned #1008 first and #1001 last. The January 2022 filter returned #1004, #1003, and #1002 in that order. A range from 28 December 2021 through 5 January 2022 returned both boundary orders, #1002 and #1001.

## Customer Khata

The settlement form sends the amount as text. Adding that text directly to Meera Joshi's ₹1,200 settled total produced `1200500`. `lib/ledger.js` now converts the amount to a number, rounds it to two decimal places, and validates it before updating the ledger. Balance calculations also handle numeric fields saved as text. `routes/customers.js` uses the recorded amount in the audit entry.

An API test using an isolated copy of the ledger recorded the form value `'500'` and confirmed that Meera's Total Settled rose from ₹1,200.00 to ₹1,700.00 and Balance Due fell from ₹1,232.01 to ₹732.01. Invalid amounts returned HTTP 400 before any ledger write. The saved ledger was left intact.
