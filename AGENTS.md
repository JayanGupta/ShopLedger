# ShopLedger

ShopLedger is a Node.js and Express point-of-sale app for inventory, Khata credit, repayments and printable GST invoices.

## Working locally

- Run commands from the directory containing `package.json`. Use `npm install` for setup and `npm start` to launch the app when requested. The default port is 3000, configurable through `PORT`.
- The browser loads static assets directly from `public/`. There is no frontend build step.
- Run `node --test` for the suite. For focused checks use `node --test test/invoice.test.js` or `node --test test/orders-ledger.test.js`. The `npm test` placeholder exits with an error. No lint script is defined. Use `node --check <file.js>` for syntax and report which checks ran.
- Use isolated fixtures for tests. `lib/store.js` reads and rewrites the entire `data/db.json` relative to its own directory. Changing the working directory does not redirect writes. Avoid placing orders, cancelling sales or recording settlements against the working data.
- Keep customer details and the admin export key out of logs, examples and commits.

## Code map

- `server.js` serves static assets, mounts the four routers at `/api` and handles `GET /orders/:id/invoice` directly. See `docs/architecture.svg` for the order flow.
- `public/js/app.js` drives the browser UI. Keep its payloads and response handling aligned with the routes.
- `routes/products.js` serves the catalogue and coupons. `routes/customers.js` handles accounts and settlements. `routes/reports.js` handles dashboard, GST reconciliation, pricing preview and export.
- `routes/orders.js` coordinates inventory checks, pricing, optional Khata charges, stock deduction, order creation, audit and persistence. Cancellation runs through `lib/orders.js`.
- Follow the existing CommonJS style. Keep request handling in `routes/`, business rules in `lib/` and shared settings in `config.js`.

## Order history and Khata settlements

- `GET /api/orders` calls `lib/orders.js`'s `list()`. Keep stored dates in `DD/MM/YYYY`. For newest-first sorting and inclusive filters, `lib/dates.js` converts them to `YYYY-MM-DD` keys matching the browser date picker. Check equal dates, month and year boundaries, and the April fiscal-year transition.
- `routes/customers.js` passes the browser amount to `lib/ledger.js`'s `recordSettlement()`. It converts strings to numbers and rejects non-finite or nonpositive amounts before mutation. Test both input types against a nonzero prior total. Verify that rejected payments leave the customer, settlement list and ID counter unchanged.

## Inventory and cancellation

- Order lines use `id` and `qty`. Products use `id`, physical `stock` and `reserved` units held for wholesale quotes. In `lib/inventory.js`, sellable quantity is `max(0, stock - reserved)`. The current `check()` rejects exact availability and checks duplicate lines independently. Test both cases.
- `reserve()` deducts physical stock. During cancellation, `lib/orders.js` calls `inventory.release()`, which looks for `productId` and reduces `reserved` on a match. This leaves stock deducted for normal order lines. Verify stock and reservations separately before sale, after sale and after cancellation.
- For Khata cancellations, verify that `ledger.reverseOrderDebit()` reverses the debit once. A second cancellation should leave stock and customer balances unchanged.

## Pricing and invoices

- Preview and checkout call `lib/pricing.js`'s `computeTotals()`. It allocates coupon discounts proportionally before calculating GST per line. Check `lib/coupons.js` for eligibility and caps and `lib/tax.js` for rate lookup and CGST/SGST rounding.
- `lib/invoice.js` uses the same `pricing.computeTotals()` in `computeInvoiceFigures()`. Both `render()` and GST reconciliation in `lib/reports.js` use it. Check both consumers when changing invoice logic.
- Saved orders contain aggregate amounts and item snapshots without the full pricing breakdown. Account for historical orders when changing how invoices use current configuration.
- For pricing changes, compare preview, saved order, Khata charge, print and reconciliation. Cover mixed slabs, missing HSN, capped and flat coupons and paise rounding.
