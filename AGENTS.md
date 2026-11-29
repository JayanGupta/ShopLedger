# ShopLedger

## Stack

- Node.js with CommonJS, Express 4, and `body-parser`. `server.js` serves the browser UI, mounts the JSON API under `/api`, and serves printable invoices.
- The browser UI uses plain HTML, CSS, and JavaScript in `public/`.
- `config.js` holds shop, tax, coupon, and runtime settings. `lib/store.js` reads and writes `data/db.json` synchronously.

## Module map

- `routes/customers.js` lists Khata accounts and recent settlements and records settlements.
- `routes/orders.js` lists, retrieves, places, and cancels orders.
- `routes/products.js` lists and filters products and lists active coupons.
- `routes/reports.js` serves dashboard and GST reconciliation reports, pricing previews, and keyed data exports.
- `lib/coupons.js` normalizes and validates coupon codes and calculates discounts.
- `lib/dates.js` formats dates, normalizes date-filter inputs, and derives fiscal-year labels.
- `lib/inventory.js` looks up products, checks sellable stock, adjusts inventory, and summarizes stock levels.
- `lib/invoice.js` computes invoice figures and renders printable HTML.
- `lib/ledger.js` manages Khata account lookup, credit checks, order charges and reversals, and settlements.
- `lib/orders.js` creates, retrieves, filters, and cancels order records.
- `lib/pricing.js` computes checkout totals, allocates coupon discounts, and applies GST to discounted lines.
- `lib/reports.js` builds dashboard totals and compares saved order figures with recomputed invoice figures.
- `lib/store.js` reads and writes the JSON datastore and keeps the latest 100 audit entries.
- `lib/tax.js` resolves item GST rates and splits GST into CGST and SGST.

## Commands

- Start the app from the repo root with `node server.js`. The default port is `3000`. Set `PORT` to override it.
- Run tests from the repo root with `node --test`. The `npm test` script is a placeholder that exits with an error.

## Rules

1. Write characterization tests before changing behaviour.
2. Change only the modules the ticket is about.
3. Use in-memory data in tests. Tests must never read or write `data/db.json`.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket

The printable invoice total and GST breakdown do not match what the customer was billed. Checkout saves its calculated total and GST on the order, while `lib/invoice.js` recomputes them with its own tax and coupon logic.

Allowed files are `lib/invoice.js` and, only if truly needed, `lib/tax.js`.
