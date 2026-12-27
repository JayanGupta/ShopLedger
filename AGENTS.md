# ShopLedger contributor guide

Run project commands from this directory, alongside `package.json` and `server.js`.
See [the architecture diagram](docs/architecture.svg) for the order flow.

## Development

- Install dependencies with `npm install` and launch with `npm start` when permitted.
  The default port is 3000. Set `PORT` to override it.
- The browser uses static HTML, CSS and vanilla JavaScript from `public/`.
  There is no frontend build step.
- Use CommonJS and follow the surrounding style. Keep HTTP handling in
  `routes/` and reusable business calculations in `lib/`.
- `server.js` exports the Express app. It listens only when run directly.
  Importing the app still points request handlers at the real JSON store.

## Data and verification

- Treat `data/db.json` as persistent business data. Order creation, cancellation
  and settlement rewrite the entire file through `lib/store.js`. Use isolated
  fixtures for tests and a disposable project copy for write-path smoke tests.
- `npm test` is a placeholder that exits with an error. Report which checks
  actually ran. For JavaScript edits, `node --check path/to/file.js` checks
  syntax without starting the application.
- For order changes, verify stock, Khata balances, order fields and audit
  entries together. Check rejected requests leave persisted data unchanged.

## Pricing and invoices

- `routes/orders.js` handles `POST /api/orders`. The cart preview lives in
  `routes/reports.js`. Both use `lib/pricing.js` → `computeTotals()`.
- Checkout allocates discounts before GST. Coupon rules live in
  `lib/coupons.js` and rate resolution in `lib/tax.js`. Preserve HSN codes
  as strings so leading zeroes survive.
- `server.js` serves `GET /orders/:id/invoice` directly. Both invoice rendering
  and `lib/reports.js` reconciliation use `lib/invoice.js` →
  `computeInvoiceFigures()`. Its independent calculation can disagree with
  checkout. Compare tax and discount separately as well as the grand total.
- Orders store aggregate figures and item snapshots without the full pricing
  breakdown. Recalculating with today's configuration can change old invoices.
  Avoid rewriting historical records to make reconciliation pass.
- Useful fixture from order #1002 at the original rates: ₹640 of HSN 1006
  and two ₹190 units of HSN 1512 with SAVE10 give ₹1,020 subtotal, ₹102
  discount, ₹45.90 GST and ₹963.90 total. Also cover mixed slabs, coupon
  caps, flat discounts and fractional-paise rounding.
