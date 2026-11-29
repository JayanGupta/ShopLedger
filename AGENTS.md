# ShopLedger Repository Guide

## Stack

- CommonJS Node.js application using Express; `server.js` serves `public/` and mounts API routers.
- Browser files are under `public/`; configuration is in `config.js`.
- `lib/store.js` reads and writes the JSON datastore at `data/db.json`.

## Module map

- `routes/customers.js` — customer and Khata settlement endpoints.
- `routes/orders.js` — order listing, placement, and cancellation endpoints.
- `routes/products.js` — product and active coupon listing endpoints.
- `routes/reports.js` — dashboard, GST reconciliation, pricing preview, and data export.
- `lib/coupons.js` — coupon normalization, validation, and discount calculation.
- `lib/dates.js` — local dates, date-key normalization, and fiscal-year calculation.
- `lib/inventory.js` — product lookup, sellable stock checks, stock updates, and inventory summary.
- `lib/invoice.js` — invoice figures and printable HTML rendering.
- `lib/ledger.js` — customer balances, Khata charges, reversals, and settlements.
- `lib/orders.js` — order creation, lookup, cancellation, and listing.
- `lib/pricing.js` — subtotal, discount, and order tax/total calculations.
- `lib/reports.js` — dashboard summary and GST reconciliation.
- `lib/store.js` — JSON database reads, writes, and audit log updates.
- `lib/tax.js` — item GST rate resolution and CGST/SGST splitting.

## Commands

- Start the app: `npm start` (runs `node server.js`; default port is 3000).
- Run tests: `node --test` (Node's built-in test runner; no test files are currently present).

## Rules

1. Write characterization tests before changing behaviour.
2. Change only the module(s) the ticket is about.
3. Tests never read or write `data/db.json`; use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket

- Invoice total and GST breakdown do not match what the customer was billed.
- Allowed files: `lib/invoice.js` (`lib/tax.js` only if truly needed).
