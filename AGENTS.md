# Repository Guidelines

## Stack
- Node.js with CommonJS modules; Express 4 and body-parser provide the HTTP server and JSON request parsing.
- `server.js` serves `public/`, mounts the API routers, and renders HTML invoices.
- Persistent application data is stored in `data/db.json` through `lib/store.js`.
- The repository currently has no test files or configured test framework.

## Module Map
- `routes/customers.js` - customer listing and Khata settlement endpoints.
- `routes/orders.js` - order listing, lookup, placement, and cancellation endpoints.
- `routes/products.js` - product catalog and active coupon endpoints.
- `routes/reports.js` - dashboard, GST reconciliation, pricing preview, and export endpoints.
- `lib/coupons.js` - coupon lookup, validation, and discount calculation.
- `lib/dates.js` - local date formatting, date-key normalization, and fiscal-year labels.
- `lib/inventory.js` - product lookup, sellable stock checks, stock reserve/release, and summaries.
- `lib/invoice.js` - invoice figures and printable HTML rendering.
- `lib/ledger.js` - customer balances, Khata charges/reversals, and settlements.
- `lib/orders.js` - order creation, lookup, cancellation, and filtering.
- `lib/pricing.js` - cart subtotal, coupon discount, line GST, and totals.
- `lib/reports.js` - dashboard summary and invoice/ledger reconciliation.
- `lib/store.js` - read, write, and audit-log operations for the JSON datastore.
- `lib/tax.js` - GST rate resolution and CGST/SGST split.

## Commands
- `npm start` - run the app with `node server.js` (default port 3000 unless `PORT` is set).
- `node --test` - discover and run tests using Node's built-in test runner; no test files are present currently.
- `npm test` is a placeholder that exits with an error; it is not the test command.

## Rules
1. Write characterization tests before changing behaviour.
2. Change only the module(s) the ticket is about.
3. Tests never read or write `data/db.json`; use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current Ticket
- Cannot sell the last sellable unit in stock, and cancelling an order never restores stock.
- Allowed files: `lib/inventory.js` and `lib/orders.js` (`cancel` only).
