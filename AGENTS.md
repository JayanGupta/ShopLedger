# ShopLedger

## Stack

- Node.js with CommonJS modules.
- Express 4 serves the browser files and JSON API; `body-parser` parses JSON requests.
- Persistent application data is stored in `data/db.json` through `lib/store.js`.
- The browser UI is plain HTML, CSS, and JavaScript under `public/`.

## Module map

- `routes/products.js` — product catalog and active coupon API.
- `routes/orders.js` — order list, lookup, creation, and cancellation APIs.
- `routes/customers.js` — customer/settlement listing and Khata settlement API.
- `routes/reports.js` — dashboard, GST reconciliation, pricing preview, and admin export APIs.
- `lib/coupons.js` — coupon lookup, normalization, validation, and discount calculation.
- `lib/dates.js` — local date formatting, date key normalization, and fiscal year calculation.
- `lib/inventory.js` — product lookup, sellable stock, checks, reservation, release, and summary.
- `lib/invoice.js` — invoice figure calculation and printable HTML rendering.
- `lib/ledger.js` — customer balances, Khata charges, reversals, and settlements.
- `lib/orders.js` — order creation, lookup, cancellation, and filtered listing.
- `lib/pricing.js` — subtotal, coupon discount, and line-based tax totals.
- `lib/reports.js` — dashboard summary and invoice-to-ledger GST reconciliation.
- `lib/store.js` — synchronous JSON database read, write, and audit log update.
- `lib/tax.js` — item GST rate resolution and CGST/SGST split.

## Commands

- Start the app: `node server.js` (or `npm start`).
- Run tests: `node --test`.

## Rules

1. Write characterization tests before changing behaviour.
2. Change only the module(s) the ticket is about.
3. Tests never read or write `data/db.json`; use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket

Order history sorting and date filter are broken, and Khata settlements corrupt customer balances. Allowed files: `lib/orders.js` (list only), `lib/dates.js`, `lib/ledger.js`, `routes/customers.js`.
