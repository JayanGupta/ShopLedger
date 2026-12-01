# ShopLedger contributor guide

## Stack
- Node.js CommonJS app using Express 4 and body-parser; the browser UI is plain HTML, CSS, and JavaScript.
- The app stores its records in `data/db.json` through `lib/store.js`.

## Module map
- `routes/customers.js` — customer and Khata settlement API routes.
- `routes/orders.js` — order list/read/create/cancel API routes.
- `routes/products.js` — product catalog and active coupon API routes.
- `routes/reports.js` — dashboard, GST reconciliation, pricing preview, and admin export routes.
- `lib/coupons.js` — coupon lookup, validation, normalization, and discount calculation.
- `lib/dates.js` — current date, date-key normalization, and fiscal-year helpers.
- `lib/inventory.js` — product lookup, sellable stock, stock checks/reservation/release, and summary.
- `lib/invoice.js` — invoice figures and printable HTML rendering.
- `lib/ledger.js` — customer balances, Khata order debits/reversals, and settlements.
- `lib/orders.js` — order creation, lookup, cancellation, and filtered listing.
- `lib/pricing.js` — order subtotal, coupon discount delegation, and checkout totals.
- `lib/reports.js` — dashboard summary and GST reconciliation calculations.
- `lib/store.js` — read/write the JSON database and append audit entries.
- `lib/tax.js` — GST rate resolution and CGST/SGST splitting.

## Commands
- Start the app: `node server.js` (equivalent to the package `start` script, `npm start`).
- Run tests: `node --test` (Node's built-in test runner; no test files are currently present).

## Rules
1. Write characterization tests before changing behaviour.
2. Change only the module(s) the ticket is about.
3. Tests never read or write `data/db.json`; they use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket
- Invoice total and GST breakdown do not match what the customer was billed.
- Allowed files: `lib/invoice.js` (`lib/tax.js` only if truly needed).
