# ShopLedger contributor guide

## Stack

- Node.js CommonJS application using Express and `body-parser`.
- Vanilla HTML, CSS, and browser JavaScript are served from `public/`.
- Application data is stored in `data/db.json` through synchronous file I/O in `lib/store.js`.
- `package.json` declares `express` `^4.17.1` and `body-parser` `^1.19.0`.

## Module map

- `routes/products.js` — product catalog and active-coupon endpoints.
- `routes/orders.js` — order listing, creation, retrieval, and cancellation endpoints.
- `routes/customers.js` — customer and khata-settlement endpoints.
- `routes/reports.js` — dashboard, GST reconciliation, pricing-preview, and export endpoints.
- `lib/coupons.js` — coupon normalization, validation, calculation, and listing.
- `lib/dates.js` — date formatting, normalization, and fiscal-year helpers.
- `lib/inventory.js` — product lookup, sellable-stock checks, stock deduction/release, and summaries.
- `lib/invoice.js` — invoice figures and printable HTML rendering.
- `lib/ledger.js` — khata customer balances, order charges/reversals, and settlements.
- `lib/orders.js` — order creation, lookup, cancellation, and filtering.
- `lib/pricing.js` — subtotals, discounts, totals, and GST line breakdowns.
- `lib/reports.js` — dashboard and GST-reconciliation calculations.
- `lib/store.js` — JSON database reads, writes, initialization, and audit entries.
- `lib/tax.js` — GST-rate lookup and CGST/SGST splitting.

## Commands

- Start the app: `node server.js`
- Run tests: `node --test`
- There are currently no test files; the `npm test` script intentionally exits with an error.

## Rules

1. Write characterization tests before changing behaviour.
2. Change only the module(s) the ticket is about.
3. Tests never read or write `data/db.json`; they use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket

Invoice total and GST breakdown do not match what the customer was billed.

Allowed files: `lib/invoice.js`; use `lib/tax.js` only if truly needed.
