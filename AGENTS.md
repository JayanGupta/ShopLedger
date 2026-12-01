# ShopLedger

## Stack

- Node.js with CommonJS, Express (`^4.17.1`), and body-parser (`^1.19.0`).
- The browser UI uses HTML, CSS, and JavaScript in `public/`. `server.js` serves it, mounts the routers under `/api`, and serves printable HTML invoices.
- `config.js` holds shop, GST, coupon, and inventory settings. `lib/store.js` reads and writes `data/db.json`.

## Module map

- `routes/customers.js` — Lists customers and settlements and records Khata payments.
- `routes/orders.js` — Lists, retrieves, places, and cancels orders.
- `routes/products.js` — Lists products and active coupons.
- `routes/reports.js` — Serves dashboard and GST reconciliation reports, cart pricing previews, and data export.
- `lib/coupons.js` — Normalizes coupon codes, validates coupons, and calculates discounts.
- `lib/dates.js` — Formats dates and derives fiscal years.
- `lib/inventory.js` — Looks up products, checks sellable stock, updates stock or reservations, and summarizes inventory.
- `lib/invoice.js` — Recalculates invoice figures and renders printable HTML.
- `lib/ledger.js` — Tracks customer credit, order charges and reversals, and settlements.
- `lib/orders.js` — Adds, retrieves, lists, and cancels order records.
- `lib/pricing.js` — Calculates checkout totals, allocating coupon discounts across lines before GST.
- `lib/reports.js` — Builds dashboard summaries and compares saved orders with recalculated invoices.
- `lib/store.js` — Reads and writes the JSON data file and adds audit entries.
- `lib/tax.js` — Resolves GST rates and splits tax into CGST and SGST.

## Commands

- Start the app with `node server.js`. The port defaults to 3000 and can be set with `PORT`.
- Run tests with `node --test`. The `npm test` script is a placeholder that exits with an error.

## Rules

1. Write characterization tests that capture current behaviour before changing it.
2. Change only the module(s) the ticket is about.
3. Tests must use in-memory data. Tests must never read or write `data/db.json`.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket

The printable invoice total and GST breakdown can differ from what the customer was billed. The invoice recalculates GST and discounts separately from checkout.

Allowed files for the fix are `lib/invoice.js` and, only if truly needed, `lib/tax.js`.
