# ShopLedger

## Stack
- Node.js with CommonJS modules, Express 4, and body-parser 1.
- Plain HTML, CSS, and browser JavaScript in `public/`, served by `server.js`.
- `lib/store.js` synchronously reads and rewrites `data/db.json`.
- `config.js` defines shop details, GST rates, coupons, inventory settings, and the admin export key.

## Module map
- `routes/customers.js` lists Khata accounts and recent settlements, and records repayments.
- `routes/orders.js` lists, retrieves, creates, and cancels orders.
- `routes/products.js` lists products with stock and GST details, and active coupons.
- `routes/reports.js` serves dashboard and GST reconciliation reports, pricing previews, and keyed data export.
- `lib/coupons.js` normalizes, validates, lists, and calculates coupon discounts.
- `lib/dates.js` formats dates, normalizes date filter strings, and derives fiscal years.
- `lib/inventory.js` finds products, checks sellable stock, changes stock/reservations, and summarizes inventory.
- `lib/invoice.js` independently recalculates invoice figures and renders printable HTML with a total mismatch notice.
- `lib/ledger.js` calculates customer balances, charges/reverses Khata debits, and records settlements.
- `lib/orders.js` adds, retrieves, filters, and cancels orders using the supplied database object.
- `lib/pricing.js` allocates coupon discounts across lines and computes post-discount GST and checkout totals.
- `lib/reports.js` summarizes sales, inventory, and Khata, and compares saved orders with invoice figures.
- `lib/store.js` reads/writes the JSON database and keeps the latest 100 audit entries.
- `lib/tax.js` resolves explicit or exact-HSN GST rates with a default fallback and splits CGST/SGST.

## Commands
- Start the app with `node server.js` (the `start` script runs this command).
- Run tests with `node --test`.
- No repository test files currently exist; the package test script is a placeholder that exits with failure.

## Rules
1. Write characterization tests before changing behaviour.
2. Change only the module(s) the ticket is about.
3. Tests never read or write `data/db.json`; they use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket
- Invoice total and GST breakdown do not match what the customer was billed.
- Allowed files are `lib/invoice.js`, plus `lib/tax.js` only if truly needed.
- Checkout applies HSN GST to discounted lines; invoices use explicit percentage rates or the default and apply coupons after GST without checkout eligibility/cap checks.
