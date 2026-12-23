# ShopLedger repository guide

## What this project contains

ShopLedger is a small CommonJS Node/Express point-of-sale app with inventory, Khata credit accounts, coupons, GST calculations, and printable invoices. `server.js` serves the browser UI in `public/`, mounts the four routers in `routes/` under `/api`, and serves `GET /orders/:id/invoice`.

- `routes/products.js` exposes the product catalog and active coupons.
- `routes/orders.js` handles order creation, retrieval, listing, and cancellation.
- `routes/customers.js` handles customer accounts and Khata settlements.
- `routes/reports.js` handles the dashboard, GST reconciliation, cart pricing preview, and data export.
- `lib/` contains pricing, tax, coupon, inventory, ledger, order, invoice, report, date, and JSON-store logic.
- `config.js` holds shop details, HSN GST slabs, coupon definitions, and other settings.
- `data/db.json` is the live JSON database. `lib/store.js` reads and rewrites this file synchronously.
- `docs/architecture.svg` illustrates the modules and order flow.

## Order flow

The browser submits `POST /api/orders`. `routes/orders.js` loads `data/db.json`, resolves product IDs, checks stock, validates the coupon, and calls `pricing.computeTotals()`. For Khata purchases it calls `ledger.chargeOrderToKhata()`. It then deducts stock with `inventory.reserve()`, adds the order with `orders.add()`, appends an audit entry, and writes the database. Follow this path when changing checkout behavior.

## Pricing and invoice behavior

Checkout and printable invoices apportion the coupon discount across lines before applying GST. Both use `lib/tax.js` to resolve the rate from an explicit item rate, the configured HSN slab, or the default rate of 18%, in that order.

Invoices for existing orders must use the discount saved on the order, including zero. Changes to coupon rules must never change a saved discount. If an older order has no saved discount, `lib/invoice.js` falls back to checkout's coupon calculation.

`lib/reports.js` compares invoice GST and totals with the saved order figures. Check both the saved order and invoice output when changing totals, GST, or coupons.

## Tests

From the project root, run `node --test`. The invoice tests in `test/invoice.test.js` use Node's built-in test runner and in-memory orders. The `npm test` script is still a placeholder.

## Working in this repository

- Keep route handlers and library functions aligned when changing business rules. The cart preview lives in `routes/reports.js`, while order creation lives in `routes/orders.js`.
- Treat `data/db.json` as persistent application data. Avoid running write requests against it during investigation or verification unless a data change is intended.
