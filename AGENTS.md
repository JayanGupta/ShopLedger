# ShopLedger

## Project map

- `server.js` configures Express, serves `public/`, mounts the routers under `/api`, and serves printable invoices at `/orders/:id/invoice`.
- `routes/` contains the product, order, customer and report HTTP handlers.
- `lib/` contains pricing, tax, coupon, inventory, order, ledger, invoice, report, date and storage logic.
- `config.js` holds shop settings, GST slabs, coupon rules and inventory defaults.
- `data/db.json` is the file-backed data store. `lib/store.js` reads and writes the whole file synchronously.
- `docs/architecture.svg` shows the main components and order flow.

## Working conventions

- Follow the existing CommonJS modules and plain browser JavaScript style.
- Keep HTTP handling in `routes/` and reusable business rules in `lib/`.
- Avoid incidental changes to `data/db.json`. Order and settlement endpoints write to it, so use a disposable copy when testing writes.
- Treat currency rounding and historical order figures carefully. Checkout uses `lib/pricing.js`, `lib/tax.js` and `lib/coupons.js`. Printable invoices currently recalculate figures in `lib/invoice.js` using different rules. Check both paths and GST reconciliation when changing billing logic.
- When changing order items or stock handling, review placement and cancellation together. New items use `id`, while `inventory.release()` currently looks for `productId`.

## Verification

- `npm start` runs `server.js` when dependencies are available.
- The `npm test` script is a placeholder that exits with an error. No automated test suite was present in the project snapshot.
- For billing changes, check mixed GST slabs, capped and minimum-order coupons, rounding, saved totals and printed totals. For Khata changes, check credit limits and settlement balances.
