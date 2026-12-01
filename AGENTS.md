# ShopLedger

## Stack

- Node.js app using Express and body-parser; `server.js` serves the static `public/` UI and JSON API.
- Application data is persisted in `data/db.json` through synchronous read/write helpers in `lib/store.js`.
- The package declares Express `^4.17.1` and body-parser `^1.19.0`.

## Module map

- `routes/customers.js`: lists customers and records Khata settlements.
- `routes/orders.js`: lists, creates, retrieves, and cancels orders.
- `routes/products.js`: lists products and active coupons.
- `routes/reports.js`: serves dashboard, GST reconciliation, pricing preview, and admin export.
- `lib/coupons.js`: normalizes, validates, calculates, and lists coupons.
- `lib/dates.js`: formats and normalizes dates and computes fiscal years.
- `lib/inventory.js`: finds products, checks stock, reserves/releases stock, and summarizes inventory.
- `lib/invoice.js`: computes invoice figures and renders printable invoice HTML.
- `lib/ledger.js`: manages customers, Khata debits/reversals, and settlements.
- `lib/orders.js`: adds, gets, cancels, and filters orders.
- `lib/pricing.js`: computes subtotal, discount, GST, and order totals.
- `lib/reports.js`: computes dashboard and GST-reconciliation data.
- `lib/store.js`: reads/writes `data/db.json` and appends audit events.
- `lib/tax.js`: resolves GST rates/slabs and splits CGST/SGST.

## Commands

- Start: `node server.js` (equivalent to `npm start`).
- Tests: `node --test` (there are currently no test files; the `npm test` script intentionally fails).

## Rules

1. Write characterization tests before changing behaviour.
2. Change only the module(s) the ticket is about.
3. Tests never read or write `data/db.json`; they use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket

Invoice total and GST breakdown do not match what the customer was billed.

Allowed files: `lib/invoice.js`; use `lib/tax.js` only if truly needed.
