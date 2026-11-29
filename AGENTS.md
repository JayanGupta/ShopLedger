# ShopLedger

## Stack
- Node.js with CommonJS modules, Express `^4.17.1`, and body-parser `^1.19.0`.
- Browser UI uses HTML, CSS, plain JavaScript, and XMLHttpRequest in `public/`.
- `server.js` serves the UI, mounts routers under `/api`, and serves printable invoices.
- `config.js` holds shop settings, GST slabs, coupons, inventory defaults, and the port.
- `lib/store.js` persists application data in `data/db.json` using synchronous file I/O.

## Module map
- `routes/products.js` lists products with stock and GST information and lists active coupons.
- `routes/orders.js` lists, retrieves, creates, and cancels orders.
- `routes/customers.js` lists customer balances and settlements and records repayments.
- `routes/reports.js` serves dashboard and GST reconciliation reports, pricing previews, and keyed data export.
- `lib/coupons.js` normalizes and validates coupons, calculates discounts, and lists active coupons.
- `lib/dates.js` formats today's date, normalizes date strings, and calculates fiscal years.
- `lib/inventory.js` finds products, checks sellable stock, deducts stock, releases reservations, and summarizes inventory.
- `lib/invoice.js` uses checkout pricing to calculate invoice figures and renders printable HTML invoices.
- `lib/ledger.js` finds customers, calculates balances, charges and reverses Khata debits, and records settlements.
- `lib/orders.js` adds, retrieves, cancels, filters, and sorts orders.
- `lib/pricing.js` calculates subtotals, coupon discounts, post-discount line GST, and checkout totals.
- `lib/reports.js` summarizes dashboard data and compares saved order figures with invoice calculations.
- `lib/store.js` reads and writes the JSON database, fills missing collections and counters, and appends audit entries.
- `lib/tax.js` resolves GST rates from explicit rates or HSN codes and splits GST into CGST and SGST.

## Commands
- Start from the repository root with `npm start` (`node server.js`). The default port is 3000.
- Run tests from the repository root with `node --test`.
- `test/invoice.test.js` covers invoice calculations with in-memory orders. `npm test` is a placeholder that exits with an error.

## Rules
1. Write characterization tests before changing behaviour.
2. Change application code only in the module(s) the ticket is about.
3. Tests never read or write `data/db.json`. Use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket
Invoice total and GST breakdown do not match what the customer was billed.
Allowed application files are `lib/invoice.js` and, only if truly needed, `lib/tax.js`.
