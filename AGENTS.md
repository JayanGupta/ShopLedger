# ShopLedger

## Stack

- Node.js with CommonJS modules, Express and body-parser.
- Vanilla HTML, CSS and browser JavaScript in `public/`.
- `server.js` serves the UI, mounts routers at `/api`, and serves HTML invoices.
- `config.js` holds shop details, GST slabs, coupons, inventory settings and the admin key.
- `lib/store.js` synchronously reads and rewrites `data/db.json` for persistence.

## Module map

- `routes/products.js`: product listing/filtering and active coupon listing.
- `routes/orders.js`: order listing, lookup, placement and cancellation.
- `routes/customers.js`: customer balances and Khata settlement recording.
- `routes/reports.js`: dashboard, GST reconciliation, pricing preview and admin export.
- `lib/coupons.js`: coupon normalization, lookup, validation, discount calculation and listing.
- `lib/dates.js`: today's date, date-key normalization and fiscal-year labels.
- `lib/inventory.js`: product lookup, sellable stock, checks, deductions, release and summaries.
- `lib/invoice.js`: independently computes invoice figures and renders printable HTML.
- `lib/ledger.js`: customer lookup/balances, Khata charges, reversals and settlements.
- `lib/orders.js`: adds, retrieves, cancels and filters/sorts orders in memory.
- `lib/pricing.js`: checkout subtotals, proportional coupon allocation and post-discount GST totals.
- `lib/reports.js`: dashboard summaries and stored-order versus invoice reconciliation.
- `lib/store.js`: JSON persistence, structural defaults and a capped audit log.
- `lib/tax.js`: item GST rate resolution, slab percentages and CGST/SGST splitting.

## Commands

- Start: `node server.js` (or `npm start`); port is `PORT` or 3000.
- Run tests with Node's built-in runner: `node --test`.
- No project test files currently exist; `npm test` is a placeholder that exits with failure.

## Rules

1. Write characterization tests before changing behaviour.
2. Change only the module(s) the ticket is about.
3. Tests never read or write `data/db.json`; use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket

- Invoice total and GST breakdown do not match what the customer was billed.
- Allowed files: `lib/invoice.js`; `lib/tax.js` only if truly needed.
- Checkout uses `pricing.computeTotals`; invoices independently use `invoice.computeInvoiceFigures`.
- Checkout resolves HSN slabs and taxes discounted lines; invoices ignore HSN and discount after tax.
