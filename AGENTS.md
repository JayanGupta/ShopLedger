# Stack

- Node.js, CommonJS JavaScript, Express, and body-parser.
- Browser UI: plain HTML, CSS, and JavaScript in `public/`.
- Persistence: synchronous reads/writes of `data/db.json` through `lib/store.js`.
- `server.js` mounts routers at `/api` and serves printable HTML invoices.
- `config.js` holds port, shop, admin, GST, inventory, and coupon settings.

# Module map

- `routes/products.js`: Product catalog with sellable stock and GST; active coupons.
- `routes/orders.js`: Order listing, lookup, placement, and cancellation.
- `routes/customers.js`: Customer/settlement listing and Khata settlement recording.
- `routes/reports.js`: Dashboard, GST reconciliation, pricing preview, and keyed database export.
- `lib/coupons.js`: Coupon normalization, lookup, validation, discount calculation, and listing.
- `lib/dates.js`: Local DD/MM/YYYY dates, date-key conversion, and fiscal-year labels.
- `lib/inventory.js`: Product lookup, sellable stock, checks, stock deduction, release, and summaries.
- `lib/invoice.js`: Independent invoice figure calculation and printable HTML rendering.
- `lib/ledger.js`: Customer balances, Khata credit checks/debits, reversals, and settlements.
- `lib/orders.js`: Order creation, lookup, cancellation, filtering, and sorting.
- `lib/pricing.js`: Subtotals, coupon discounts, and per-line post-discount GST totals.
- `lib/reports.js`: Dashboard aggregates and invoice-versus-order GST reconciliation.
- `lib/store.js`: JSON file persistence, collection/counter defaults, and capped audit log.
- `lib/tax.js`: GST rate resolution and CGST/SGST splitting.

# Commands

- Start the app: `node server.js` (also the command behind `npm start`).
- Run tests: `node --test`.
- `test/inventory.test.js` uses node:test and node:assert; `npm test` is a failing placeholder.

# Rules

1. Write characterization tests before changing behaviour.
2. Change only the modules the ticket is about.
3. Tests never read or write `data/db.json`; they use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

# Current ticket

- Cannot sell the last sellable unit in stock, and cancelling an order never restores stock.
- `inventory.check()` rejects `qty > sellable`; sellable is `max(0, stock - reserved)`.
- Order lines use `id` and `qty`; products use `id`, `stock`, and `reserved`.
- `reserve()` deducts `stock`; `release()` restores `stock` using line `id`, preserving `reserved`.
- `orders.cancel()` calls `release()` and reverses Khata debits when applicable.

# Allowed files

- `lib/inventory.js`.
- `lib/orders.js`: `cancel()` only.
