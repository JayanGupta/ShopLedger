# Repository Guidelines

## Stack
- Node.js with CommonJS modules, Express 4, and `body-parser` JSON middleware.
- Browser UI: HTML, CSS, and browser JavaScript in `public/`.
- Persistence: synchronous JSON file storage through `lib/store.js` in `data/db.json`.

## Module map
- `routes/customers.js` — customer listing and Khata settlement endpoints.
- `routes/orders.js` — order listing, lookup, placement, and cancellation endpoints.
- `routes/products.js` — product catalog and active coupon endpoints.
- `routes/reports.js` — dashboard, GST reconciliation, pricing preview, and admin export endpoints.
- `lib/coupons.js` — coupon normalization, validation, lookup, and discount calculation.
- `lib/dates.js` — date formatting, normalization, and fiscal-year helper.
- `lib/inventory.js` — product lookup, sellable stock, stock checks, reserve/release, and summary.
- `lib/invoice.js` — printable invoice rendering and invoice figure calculation.
- `lib/ledger.js` — customer balances, Khata charges/reversals, and settlements.
- `lib/orders.js` — order creation, lookup, cancellation, and filtering.
- `lib/pricing.js` — subtotal, discount delegation, and checkout totals with per-line GST.
- `lib/reports.js` — dashboard summary and invoice-to-order GST reconciliation.
- `lib/store.js` — read, write, initialize, and audit the JSON database.
- `lib/tax.js` — HSN/default GST rate lookup and CGST/SGST split.

## Commands
- `npm start` — starts the app with `node server.js` (default port 3000; configurable with `PORT`).
- `node --test` — runs tests using Node's built-in test runner. No test files currently exist; `npm test` is a placeholder that exits with an error.

## Rules
1. Write characterization tests before changing behaviour.
2. Change only the module(s) the ticket is about.
3. Tests never read or write `data/db.json`; use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket
Invoice total and GST breakdown do not match what the customer was billed. Allowed files: `lib/invoice.js` (`lib/tax.js` only if truly needed).
