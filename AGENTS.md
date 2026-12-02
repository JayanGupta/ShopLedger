# ShopLedger

## Stack

- Node.js with CommonJS, Express 4, and `body-parser` for JSON requests.
- `server.js` serves the plain HTML, CSS, and JavaScript UI in `public/` and mounts the routers under `/api`.
- `config.js` holds shop, tax, and coupon settings. The app persists data in `data/db.json`.

## Module map

- `routes/customers.js` — Lists customers and recent settlements and records Khata payments.
- `routes/orders.js` — Lists, retrieves, places, and cancels orders.
- `routes/products.js` — Lists and filters products and lists active coupons.
- `routes/reports.js` — Serves dashboard and GST reconciliation reports, cart previews, and admin export.
- `lib/coupons.js` — Normalizes codes, checks eligibility, and calculates discounts.
- `lib/dates.js` — Formats dates, normalizes date keys, and derives fiscal years.
- `lib/inventory.js` — Looks up products, checks sellable stock, updates inventory, and summarizes stock.
- `lib/invoice.js` — Recalculates invoice figures from saved order lines and renders printable HTML.
- `lib/ledger.js` — Calculates Khata balances and handles credit charges, reversals, and settlements.
- `lib/orders.js` — Creates, retrieves, filters, and cancels order records.
- `lib/pricing.js` — Calculates checkout totals, allocating coupons across lines before GST.
- `lib/reports.js` — Builds dashboard and GST reconciliation summaries.
- `lib/store.js` — Reads and writes the JSON database and appends audit entries.
- `lib/tax.js` — Resolves GST rates and splits GST into CGST and SGST.

## Commands

- Start the app with `node server.js`. It uses `PORT` or defaults to `3000`.
- Run tests with `node --test`. The repository currently has no test files, and the `npm test` script is a failing placeholder.

## Rules

1. Write characterization tests before changing behaviour.
2. Change only the modules the ticket is about.
3. Use in-memory data in tests. Tests must never read or write `data/db.json`.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket

Invoice total and GST breakdown do not match what the customer was billed. Checkout applies HSN rates to discounted lines. The printable invoice uses a saved GST rate or the fallback, then applies the coupon after GST.

Allowed implementation files are `lib/invoice.js` and, only if truly needed, `lib/tax.js`.
