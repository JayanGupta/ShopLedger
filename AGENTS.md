# ShopLedger

## Stack
- Node.js and Express; CommonJS modules.
- JSON file storage in `data/db.json`; no database server.
- Dependencies are declared in `package.json`.

## Module map
- `routes/customers.js`: customer listing and Khata settlements.
- `routes/orders.js`: order listing, creation, and cancellation.
- `routes/products.js`: product and active coupon endpoints.
- `routes/reports.js`: dashboard, GST reconciliation, pricing preview, export.
- `lib/coupons.js`: coupon lookup, validation, and discounts.
- `lib/dates.js`: date formatting and normalization.
- `lib/inventory.js`: stock checks, reservations, release, summary.
- `lib/invoice.js`: printable invoice calculation and HTML rendering.
- `lib/ledger.js`: customer balances, credit billing, settlements.
- `lib/orders.js`: order creation, lookup, cancellation, and listing.
- `lib/pricing.js`: subtotal, discount, GST, and order totals.
- `lib/reports.js`: dashboard and GST reconciliation calculations.
- `lib/store.js`: JSON data read/write and audit log.
- `lib/tax.js`: HSN GST rates and CGST/SGST split.

## Commands
- Start: `npm start`
- Tests: `node --test`

## Rules
1. Write characterization tests before changing behavior.
2. Change only the module(s) the ticket is about.
3. Tests use in-memory data and never read or write `data/db.json`.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket
Invoice/GST mismatch. Allowed source scope: `lib/invoice.js` (`lib/tax.js` only if truly needed). Test: `test/invoice.test.js`. Workshop artifacts: `AGENTS.md` and `docs/architecture.svg`.
