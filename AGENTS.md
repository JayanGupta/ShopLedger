# AGENTS.md

## Stack

ShopLedger is a Node.js CommonJS app for point-of-sale checkout, Khata credit, and GST invoicing. Express serves the static HTML, CSS, and JavaScript in `public/` and mounts the routers under `/api`. The declared dependencies are Express (`^4.17.1`) and body-parser (`^1.19.0`). Persistence uses synchronous reads and writes of `data/db.json`.

## Module map

- `routes/customers.js` — Lists Khata accounts and recent settlements and records payments.
- `routes/orders.js` — Lists, retrieves, places, and cancels orders.
- `routes/products.js` — Lists and filters products, exposes sellable stock, and lists active coupons.
- `routes/reports.js` — Serves dashboard and GST reconciliation reports, pricing previews, and the admin export.
- `lib/coupons.js` — Normalizes coupon codes, validates eligibility, and computes discounts.
- `lib/dates.js` — Formats and normalizes dates and calculates fiscal-year labels.
- `lib/inventory.js` — Finds products, checks sellable stock, deducts physical stock, releases held quantities, and summarizes inventory.
- `lib/invoice.js` — Recalculates invoice figures and renders printable HTML.
- `lib/ledger.js` — Looks up Khata accounts, applies charges and reversals, and records settlements.
- `lib/orders.js` — Adds, retrieves, filters, and cancels orders.
- `lib/pricing.js` — Computes subtotals, apportions discounts, and calculates GST and order totals.
- `lib/reports.js` — Builds the dashboard summary and compares recorded orders with invoice figures.
- `lib/store.js` — Reads and rewrites the JSON store and appends audit entries.
- `lib/tax.js` — Resolves GST rates and splits tax into CGST and SGST.

## Commands

- Start the app with `node server.js`. The default port is 3000 and `PORT` overrides it.
- Run tests with `node --test`. The repository currently has no test files and the npm test script is a failing placeholder.

## Rules

1. Write characterization tests before changing behavior.
2. Change only the modules the ticket is about.
3. Tests must use in-memory data and must never read or write `data/db.json`.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket

- Cannot sell the last sellable unit. `inventory.check()` rejects `qty >= sellable`, where sellable is `max(0, stock - reserved)`.
- Cancelling an order never restores physical stock. `orders.cancel()` calls `inventory.release()`, which looks up `productId` while stored lines use `id` and `qty`. On a match, it only reduces `reserved`.
- Allowed production changes are `lib/inventory.js` and the `cancel()` function in `lib/orders.js`.
