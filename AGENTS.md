# ShopLedger

## Stack
- Node.js CommonJS application using Express 4 and body-parser (see `package.json`).
- Browser UI is static HTML, CSS, and JavaScript in `public/`.
- App data is read from and written to `data/db.json` by `lib/store.js`.

## Module map
- `routes/customers.js` — customer list and Khata settlement endpoints.
- `routes/orders.js` — order list/detail/create/cancel endpoints.
- `routes/products.js` — product catalog and active coupon endpoints.
- `routes/reports.js` — dashboard, GST reconciliation, pricing preview, and admin export endpoints.
- `lib/coupons.js` — coupon lookup, validation, and discount calculation.
- `lib/dates.js` — today date, date normalization, and fiscal year helpers.
- `lib/inventory.js` — product lookup, sellable stock, stock checks, reserve/release, and summary.
- `lib/invoice.js` — computes invoice figures and renders printable HTML.
- `lib/ledger.js` — customer balances, Khata charges/reversals, and settlements.
- `lib/orders.js` — add, get, cancel, and filter orders.
- `lib/pricing.js` — subtotal, discount, and checkout totals with line GST.
- `lib/reports.js` — dashboard summary and GST reconciliation.
- `lib/store.js` — JSON database read/write and audit log append.
- `lib/tax.js` — GST rate lookup and CGST/SGST split.

## Commands
- Start the app: `node server.js` (or `npm start`).
- Run tests with Node's test runner: `node --test` (tests are in `test/invoice.test.js`).

## Rules
1. Write characterization tests before changing behaviour.
2. Change only the module(s) the ticket is about.
3. Tests never read or write `data/db.json`; use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket
Invoice total and GST breakdown do not match what the customer was billed.
Allowed files: `lib/invoice.js` (`lib/tax.js` only if truly needed).
