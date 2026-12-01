# ShopLedger

## Stack
- Node.js application using CommonJS JavaScript and Express (`^4.17.1`), with `body-parser` (`^1.19.0`).
- Browser UI is static content in `public/`; application records are persisted in `data/db.json` through `lib/store.js`.

## Module map
- `routes/customers.js` — customer and settlement API endpoints.
- `routes/orders.js` — order listing, lookup, creation, and cancellation endpoints.
- `routes/products.js` — product and active coupon endpoints.
- `routes/reports.js` — dashboard, GST reconciliation, pricing preview, and admin export endpoints.
- `lib/coupons.js` — coupon normalization, lookup, validation, discount calculation, and active coupon listing.
- `lib/dates.js` — current date formatting, date-key normalization, and fiscal-year calculation.
- `lib/inventory.js` — product lookup, sellable stock, stock checks, reserve/release, and inventory summary.
- `lib/invoice.js` — invoice figures and printable HTML rendering.
- `lib/ledger.js` — customer balances, Khata charges/reversals, and settlements.
- `lib/orders.js` — order add/get/cancel/list operations.
- `lib/pricing.js` — subtotal, discount delegation, and checkout total calculation.
- `lib/reports.js` — dashboard summary and invoice-versus-ledger GST reconciliation.
- `lib/store.js` — reads, writes, initializes structure, and appends audit entries for `data/db.json`.
- `lib/tax.js` — item GST rate/slab lookup and CGST/SGST split.

## Commands
- Start the app: `npm start` (runs `node server.js`).
- Run tests: `node --test` (Node's built-in test runner; no test or spec files are currently present).
- `npm test` is currently a placeholder that prints an error and exits nonzero.

## Rules
1. Write characterization tests before changing behaviour.
2. Change only the module(s) the ticket is about.
3. Tests never read or write `data/db.json`; use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket
Invoice total and GST breakdown do not match what the customer was billed.

Allowed files: `lib/invoice.js` (`lib/tax.js` only if truly needed).
