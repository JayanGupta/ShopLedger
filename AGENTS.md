# ShopLedger repository guide

ShopLedger is an Express point-of-sale app with inventory, Khata credit accounts, and printable GST invoices. See [the architecture diagram](docs/architecture.svg) for the request flow.

## Finding the code

- `server.js` serves `public/`, mounts the four routers under `/api`, and handles `GET /orders/:id/invoice`.
- `routes/` contains HTTP handlers. `lib/` contains the business rules and JSON persistence. `config.js` contains the shop details, GST slabs, and coupon definitions.
- `public/index.html`, `public/js/app.js`, and `public/css/style.css` implement the browser UI.

## Working on billing

- Start at `routes/orders.js` for order placement. It resolves product prices from the catalog, checks stock and coupons, computes totals, applies any Khata charge, deducts stock, adds the order, and writes the audit entry and database together.
- Checkout and cart preview share `pricing.computeTotals()` in `lib/pricing.js`. It applies the coupon cap, allocates the discount across lines, and calculates GST on each discounted line using its tax rate.
- Checkout persists the returned totals and ordered line breakdowns in a versioned pricing snapshot. Invoices read this snapshot. Legacy invoices use saved aggregate amounts and label missing breakdowns. GST reconciliation compares those figures with the aggregate amounts saved at checkout.
- `lib/store.js` rewrites the entire tracked `data/db.json` file. Use a disposable checkout with a copy of the data for manual checks that place orders, cancel orders, or settle balances.

## Running and checking

- With dependencies installed, `npm start` runs `server.js`. The port defaults to 3000 and can be set with `PORT`.
- From the repository root, run `node --test` to run the regression suite. The invoice tests in `test/invoice.test.js` use in-memory orders and need no running server. They cover mixed GST slabs, pre-tax coupon discounts, the SAVE10 cap, and an 18% order without a coupon.
