# ShopLedger repository guide

ShopLedger is an Express point-of-sale app with a browser UI, inventory tracking, a Khata customer credit ledger, and printable GST invoices.

## Where to work

- `server.js` exports the Express app, serves `public/`, mounts the routers under `/api`, and serves `GET /orders/:id/invoice`.
- `routes/` contains the product, order, customer, and report HTTP handlers. `lib/` contains their business logic and persistence.
- `public/index.html`, `public/js/app.js`, and `public/css/style.css` are the frontend. There is no frontend build script.
- `config.js` defines shop details, HSN slabs, the fallback GST rate, and coupon rules.
- `lib/store.js` reads and rewrites `data/db.json`. The database is tracked and contains inventory, orders, customer information, settlements, and audit data. Keep verification writes away from the tracked database.
- See [the architecture diagram](docs/architecture.svg) for the module map and order flow.

## Checkout and invoicing

- `POST /api/orders` resolves items against the catalog, checks stock, validates the coupon, and calls `pricing.computeTotals()`. It can charge Khata, then deducts stock, adds the order and audit entry, and saves the database.
- `lib/pricing.js` apportions coupon discounts across order lines and uses `lib/tax.js` to calculate GST on discounted line values. Pricing preview also calls `computeTotals()`.
- `lib/invoice.js` currently recomputes invoice figures with different GST and coupon rules. `lib/reports.js` compares those figures with the saved order. When changing these paths, check checkout, saved totals, invoice output, and reconciliation together.

## Verification

- `npm start` launches `node server.js` using `PORT` or 3000. The checked-in `npm test` script is a failing placeholder.
- Use `node --check path/to/file.js` for syntax checks on changed JavaScript. For behavioral checks that place, cancel, or settle orders, use a disposable copy of the datastore.
