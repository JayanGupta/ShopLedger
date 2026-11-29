# Stack

- Node.js CommonJS application using Express 4 and body-parser.
- Browser UI is static HTML, CSS, and vanilla JavaScript served from `public/`.
- Application records are stored in `data/db.json` through `lib/store.js`.

# Module map

- `routes/customers.js` — customer and settlement API endpoints.
- `routes/orders.js` — order listing, creation, retrieval, and cancellation endpoints.
- `routes/products.js` — product catalog and active coupon endpoints.
- `routes/reports.js` — dashboard, GST reconciliation, pricing preview, and admin export endpoints.
- `lib/coupons.js` — coupon normalization, validation, listing, and discount calculation.
- `lib/dates.js` — current date, date-key normalization, and fiscal-year helpers.
- `lib/inventory.js` — product lookup, sellable stock, stock checks, stock changes, and summary.
- `lib/invoice.js` — invoice figures and printable HTML rendering.
- `lib/ledger.js` — customer balances, Khata billing, debit reversal, and settlements.
- `lib/orders.js` — order creation, lookup, cancellation, and filtered listing.
- `lib/pricing.js` — subtotal and order totals, including discount and tax calculations.
- `lib/reports.js` — dashboard summary and GST reconciliation calculations.
- `lib/store.js` — reads and writes `data/db.json` and appends audit entries.
- `lib/tax.js` — item GST rate resolution and CGST/SGST split.

# Commands

- Start the app: `npm start`
- Run tests: `node --test`
- `npm test` is currently a placeholder that exits with an error; no test files are present today.

# Rules

1. Write characterization tests before changing behaviour.
2. Change only the module(s) the ticket is about.
3. Tests never read or write `data/db.json`; use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

# Current ticket

- Invoice total and GST breakdown do not match what the customer was billed.
- Allowed files: `lib/invoice.js` (`lib/tax.js` only if truly needed).
