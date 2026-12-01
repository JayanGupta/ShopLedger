# Repository guide

## Stack
- Node.js, Express, body-parser and a browser UI; JSON file storage.

## Module map
- `server.js`: middleware, routers and printable invoice endpoint.
- `config.js`: shop, tax, inventory and coupon configuration.
- `routes/customers.js`: customer and settlement endpoints.
- `routes/orders.js`: order listing, placement and cancellation endpoints.
- `routes/products.js`: product endpoints.
- `routes/reports.js`: reporting and admin endpoints.
- `lib/coupons.js`: coupon normalization, validation and discounts.
- `lib/dates.js`: date helpers.
- `lib/inventory.js`: stock checks and updates.
- `lib/invoice.js`: invoice figures and HTML rendering.
- `lib/ledger.js`: customer credit and settlement operations.
- `lib/orders.js`: order operations.
- `lib/pricing.js`: checkout totals and line calculations.
- `lib/reports.js`: dashboard and GST reconciliation.
- `lib/store.js`: JSON persistence and audit entries.
- `lib/tax.js`: GST rate lookup and split.
- `public/`: browser interface; `data/db.json`: persistent data.

## Commands
- Start: `npm start` (after installing dependencies).
- Tests: `node --test`.

## Rules
- Write characterization tests before changing behavior.
- Change only the modules covered by the ticket.
- Tests use in-memory data and never read or write `data/db.json`.
- Add no dependencies; make the smallest fix that works.

## Current ticket
Invoice total and GST breakdown must match checkout. Allowed implementation files: `lib/invoice.js`, `lib/tax.js` only if truly needed.
