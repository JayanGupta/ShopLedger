# ShopLedger

## Stack

- Node.js application using Express 4 and body-parser.
- Static browser UI: HTML, CSS, and vanilla JavaScript in `public/`.
- File-backed persistence in `data/db.json`.

## Module map

- `routes/customers.js` — customer list and Khata settlement endpoints.
- `routes/orders.js` — order list, creation, retrieval, and cancellation endpoints.
- `routes/products.js` — product catalogue and active coupon endpoints.
- `routes/reports.js` — dashboard, GST reconciliation, pricing preview, and export endpoints.
- `lib/coupons.js` — coupon normalization, validation, calculation, and listing.
- `lib/dates.js` — date formatting, normalization, and fiscal-year helpers.
- `lib/inventory.js` — product lookup, stock checks, reservation, release, and summaries.
- `lib/invoice.js` — printable invoice figures and HTML rendering.
- `lib/ledger.js` — customer balances, Khata charges, reversals, and settlements.
- `lib/orders.js` — order creation, lookup, cancellation, and filtering.
- `lib/pricing.js` — subtotal, discount, and tax-total calculation.
- `lib/reports.js` — dashboard and invoice/ledger reconciliation calculations.
- `lib/store.js` — JSON database reads, writes, and audit entries.
- `lib/tax.js` — GST rate resolution and CGST/SGST splitting.

## Commands

- Start the app: `node server.js`
- Run tests: `node --test`

## Rules

1. Write characterization tests before changing behaviour.
2. Change only the module(s) the ticket is about.
3. Tests never read or write `data/db.json`; use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket

Invoice total and GST breakdown do not match what the customer was billed.
Allowed files: `lib/invoice.js` (`lib/tax.js` only if truly needed).
