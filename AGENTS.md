# ShopLedger project instructions

ShopLedger is a Node/Express shop till with inventory, Khata credit accounts, and printable GST invoices. See [the architecture diagram](docs/architecture.svg) for the order flow and ticket boundaries.

## Working in this project

- At initialization, the application source is in `~/Downloads/ShopLedger-main.zip`. The paths below are relative to the application root containing `package.json`. Check the workspace layout before running commands.
- Follow the existing CommonJS conventions. HTTP handlers live in `routes/`, business rules in `lib/`, and browser code in `public/`. The print route is defined directly in `server.js`.
- Treat `data/db.json` as a baseline fixture. For tests, parse a fresh in-memory copy for each case. For HTTP tests that write through `lib/store.js`, isolate the database first. Orders, cancellations, and settlements rewrite the whole file.
- Keep each fix and its regression cases scoped to its ticket. Tickets 2 and 3 share `lib/orders.js` but concern different functions.
- In the supplied package, `npm start` runs `node server.js`. The supplied `npm test` is a placeholder that exits with an error. Check the current package scripts and report the actual test command and result when verifying a fix.

## Ticket 1 — Invoice and GST mismatch

Start in `lib/invoice.js`, especially `computeInvoiceFigures()` and its caller `render()`. Trace checkout through `routes/orders.js` and `lib/pricing.js` before changing invoice math. Checkout apportions the coupon across lines before applying HSN-specific GST and rounding each line’s tax. Use the existing helpers in `lib/coupons.js` and `lib/tax.js` as references. Change the shared tax helper only if the discrepancy originates there.

Check both tax and final total. Order #1002 records ₹45.90 GST and ₹963.90 total with SAVE10. Order #1004 exercises the ₹150 cap. Order #1008 is an existing match. Check the GST reconciliation report as well as the printable output since both use the invoice calculation.

## Ticket 2 — Order history and Khata

For history, scope changes in `lib/orders.js` to `list()` and inspect `lib/dates.js`. Preserve support for stored `DD/MM/YYYY` dates and browser `YYYY-MM-DD` bounds. Verify newest-first ordering across month and year boundaries, equal dates, and inclusive range endpoints.

For repayments, follow `POST /api/customers/:id/settle` in `routes/customers.js` into `lib/ledger.js` → `recordSettlement()`. Exercise the string amount sent by the browser. With a fresh seed copy, a payment of `"500"` for Meera should take total settled from ₹1,200 to ₹1,700 and balance due from ₹1,232.01 to ₹732.01. Check the saved settlement amount and customer totals are numeric.

## Ticket 3 — Stock and cancellation

Focus on `lib/inventory.js` and `cancel()` in `lib/orders.js`. Products use `id`, `stock`, and `reserved`. Saved order lines use `id` and `qty`. Sellable quantity is physical stock minus reserved units, floored at zero. Check exact availability and one unit over, including a product with reserved stock.

Trace `check()`, `reserve()`, and `release()` together. A successful sale deducts physical stock. On a fresh copy of order #1007, cancellation should restore two units each to products 6 and 4, preserve their reservation counts, and reverse the ₹1,407 Khata debit once. Check a repeat cancellation leaves both stock and balance at their first-cancellation values.
