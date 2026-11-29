# ShopLedger

## Stack

- Node.js with CommonJS, Express 4, and `body-parser` for JSON request bodies.
- Express serves the HTML, CSS, and browser JavaScript in `public/`.
- `lib/store.js` persists app data in `data/db.json` using synchronous file I/O.

## Module map

- `routes/customers.js` — Lists Khata accounts and recent settlements and records payments.
- `routes/orders.js` — Lists, looks up, places, and cancels orders.
- `routes/products.js` — Lists products with stock and GST details and lists active coupons.
- `routes/reports.js` — Serves dashboard and GST reconciliation reports, pricing previews, and keyed data export.
- `lib/coupons.js` — Normalizes and validates coupon codes, computes discounts, and lists active coupons.
- `lib/dates.js` — Formats dates, normalizes order filter keys, and derives fiscal years.
- `lib/inventory.js` — Looks up products, calculates sellable stock, checks quantities, deducts stock, and adjusts reservations.
- `lib/invoice.js` — Computes invoice figures and renders printable GST invoice HTML.
- `lib/ledger.js` — Manages Khata balances, credit limits, order debits and reversals, and settlements.
- `lib/orders.js` — Creates, looks up, filters, and cancels order records.
- `lib/pricing.js` — Computes order totals, apportions coupon discounts, and applies GST to discounted line amounts.
- `lib/reports.js` — Builds dashboard summaries and compares recorded order amounts with invoice figures.
- `lib/store.js` — Reads and writes the JSON database and appends audit entries.
- `lib/tax.js` — Resolves item GST rates and splits tax into CGST and SGST.

## Commands

- Start the app with `node server.js` or `npm start`. The default port is 3000 and `PORT` overrides it.
- Run tests with `node --test`. There are no repository test files, and the `npm test` script is a placeholder.

## Rules

1. Write characterization tests before changing behaviour.
2. Change only the module or modules the ticket is about.
3. Use in-memory data in tests. Never read or write `data/db.json` from tests.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket

The invoice total and GST breakdown do not match what the customer was billed. Checkout uses `pricing.computeTotals()`, and the invoice recalculates GST and discounts in `invoice.computeInvoiceFigures()`.

The allowed file is `lib/invoice.js`. Change `lib/tax.js` only if truly needed.
