# Stack
- Node.js CommonJS application using Express 4 and body-parser for JSON requests.
- Browser UI is static HTML, CSS, and JavaScript served from `public/`.
- Persistence is a JSON file at `data/db.json`, handled by `lib/store.js`.

# Module map
- `routes/customers.js` - customer directory and Khata settlement endpoints.
- `routes/orders.js` - order listing, lookup, placement, and cancellation endpoints.
- `routes/products.js` - product listing and active coupon endpoint.
- `routes/reports.js` - dashboard, GST reconciliation, pricing preview, and admin export endpoints.
- `lib/coupons.js` - coupon normalization, validation, discount calculation, and listing.
- `lib/dates.js` - today's date, date-key normalization, and fiscal-year calculation.
- `lib/inventory.js` - product lookup, sellable stock, stock checks, stock updates, and summary.
- `lib/invoice.js` - invoice figures and printable invoice HTML.
- `lib/ledger.js` - customer balance, Khata billing, debit reversal, and settlement logic.
- `lib/orders.js` - order creation, lookup, cancellation, and filtered listing.
- `lib/pricing.js` - subtotal, discount, and tax-inclusive order totals.
- `lib/reports.js` - dashboard summary and GST reconciliation calculations.
- `lib/store.js` - JSON database read/write and in-memory audit-log updates.
- `lib/tax.js` - item GST rate and CGST/SGST split calculations.

# Commands
- Start the app: `node server.js` (or `npm start`).
- Run tests: `node --test`.
- Ticket tests are in `test/orders-ledger.test.js`.

# Rules
1. Write characterization tests before changing behaviour.
2. Change only the module(s) the ticket is about.
3. Tests never read or write `data/db.json`; they use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

# Current ticket
Order history sorting and date filter are broken, and Khata settlements corrupt customer balances.
Allowed files: `lib/orders.js` (`list` only), `lib/dates.js`, `lib/ledger.js`, `routes/customers.js`.
