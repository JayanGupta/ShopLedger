# ShopLedger

## Stack

Node.js and Express with CommonJS modules, a static browser UI, and a JSON data file.

## Module map

- `routes/orders.js` lists, creates, and cancels orders.
- `routes/products.js` serves product inventory and active coupons.
- `routes/customers.js` serves Khata accounts and records settlements.
- `routes/reports.js` serves dashboard, GST audit, coupon, and admin endpoints.
- `lib/coupons.js` validates coupons and calculates discounts.
- `lib/dates.js` formats dates and provides order date keys and fiscal years.
- `lib/inventory.js` checks, updates, and summarizes inventory.
- `lib/invoice.js` calculates printable invoice figures and renders invoice HTML.
- `lib/ledger.js` manages Khata balances, credit charges, and settlements.
- `lib/orders.js` adds, finds, lists, and cancels orders.
- `lib/pricing.js` applies discounts and calculates checkout line and cart totals.
- `lib/reports.js` builds dashboard and GST reconciliation figures.
- `lib/store.js` reads and writes the JSON database and maintains the audit log.
- `lib/tax.js` resolves GST rates and splits GST into CGST and SGST.

## Commands

- Run `npm install` and `npm start` in a disposable project copy for live workshop checks.
- After installing the existing dependencies, run `node --test` in the workshop folder.

## Workshop rules

Write characterization tests before changing behavior. Keep fixtures in memory and never read or write `data/db.json` in tests. Stay within each ticket's scope, add no dependencies, and make the smallest fix that works.

## Ticket scope

- Invoice and GST mismatch · `lib/invoice.js` and `lib/tax.js` only if needed.
- Order history and Khata · `lib/orders.js` (list), `lib/dates.js`, `lib/ledger.js`, `routes/customers.js`.
- Stock and cancellation · `lib/inventory.js`, `lib/orders.js` (cancel).
