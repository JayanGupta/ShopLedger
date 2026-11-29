# ShopLedger

## Stack

- Node.js with CommonJS, Express (`^4.17.1`), and `body-parser` (`^1.19.0`) for JSON requests.
- Express serves the plain HTML, CSS, and JavaScript UI from `public/` and mounts the routers under `/api`.
- The app reads and writes `data/db.json` synchronously.

## Module map

- `routes/customers.js` — Lists Khata accounts and recent settlements, and records settlement payments.
- `routes/orders.js` — Lists, retrieves, places, and cancels orders.
- `routes/products.js` — Lists and filters products, exposes sellable stock, and lists active coupons.
- `routes/reports.js` — Serves the dashboard, GST reconciliation, price preview, and keyed data export.
- `lib/coupons.js` — Normalizes coupon codes, validates coupons, and calculates discounts.
- `lib/dates.js` — Formats dates, normalizes date strings, and derives fiscal years.
- `lib/inventory.js` — Finds products, calculates sellable stock, checks availability, deducts stock, handles release, and summarizes inventory.
- `lib/invoice.js` — Computes invoice figures and renders printable HTML invoices.
- `lib/ledger.js` — Looks up customers and handles Khata balances, charges, reversals, and settlements.
- `lib/orders.js` — Creates, retrieves, filters, and cancels order records.
- `lib/pricing.js` — Calculates order totals, applying coupon discounts before line-level GST.
- `lib/reports.js` — Aggregates dashboard figures and compares stored order totals with recomputed invoice figures.
- `lib/store.js` — Reads and writes the JSON database and appends audit entries.
- `lib/tax.js` — Resolves item GST rates and splits tax into CGST and SGST.

## Commands

- Start the app with `node server.js`. The default port is 3000 and `PORT` overrides it.
- Run tests with `node --test`. The repo currently has no test files and the npm test script is a failing placeholder.

## Rules

1. Write characterization tests before changing behaviour.
2. Change only the module(s) the ticket is about.
3. Tests must never read or write `data/db.json`. Use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket

- The last sellable unit cannot be sold. `inventory.check()` rejects a quantity equal to sellable stock.
- Cancelling an order never restores physical stock. `cancel()` calls `inventory.release()`, which looks for `productId` on lines saved with `id` and only adjusts `reserved` when it finds a match.
- Allowed files are `lib/inventory.js` and `lib/orders.js` (`cancel()` only).
