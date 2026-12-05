# AGENTS.md

## Stack
- Node.js + Express 4 with `body-parser`; no client framework.
- Frontend: static HTML/CSS/vanilla JS in `public/`, served by `express.static`.
- Persistence: one JSON file, `data/db.json`, read/written by `lib/store.js`.
- CommonJS modules; tests use the built-in `node:test` and `node:assert`.

## Module map

Entry & config:
- `server.js` — Express app, mounts routers under `/api`, serves `public/`, renders `/orders/:id/invoice`.
- `config.js` — shop details, GST/HSN slabs, coupon definitions, port and admin key.

Routes:
- `routes/orders.js` — `GET /orders`, `GET /orders/:id`, `POST /orders`, `POST /orders/:id/cancel`.
- `routes/customers.js` — `GET /customers`, `POST /customers/:id/settle`.
- `routes/products.js` — `GET /products`, `GET /coupons`.
- `routes/reports.js` — dashboard/GST reports, `POST /pricing/preview`, `GET /admin/export`.

Lib:
- `lib/store.js` — reads/writes `data/db.json`; `appendAudit` adds audit entries.
- `lib/orders.js` — add/get/list/cancel orders; `cancel` releases stock (`routes/orders.js` reserves before `add`).
- `lib/inventory.js` — sellable stock, order check, reserve, release, stock summary.
- `lib/ledger.js` — khata customers, order debit/reversal, settlements, balances.
- `lib/pricing.js` — subtotal, coupon discount, final totals; checkout source of truth.
- `lib/tax.js` — HSN-to-GST rate lookup and CGST/SGST split.
- `lib/coupons.js` — coupon lookup, validation and discount calculation.
- `lib/invoice.js` — invoice figures (delegates to `pricing`) and printable HTML.
- `lib/dates.js` — DD/MM/YYYY helpers, sortable keys and fiscal year.
- `lib/reports.js` — dashboard summary and GST reconciliation.

## Commands
- Install: `npm install` (only `express` and `body-parser`).
- Start: `npm start` → http://localhost:3000 (`PORT` overrides).
- Tests: `node --test` (files in `test/`, in-memory fixtures only).

## Rules
1. Write characterization tests before changing behaviour.
2. Change only the module(s) the ticket is about.
3. Tests never read or write `data/db.json`; they use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

## Tickets
All three workshop tickets are fixed and covered by tests:
- Invoice & GST mismatch — `lib/invoice.js` (`test/invoice.test.js`)
- Order history & Khata — `lib/orders.js` (list), `lib/dates.js`, `lib/ledger.js`, `routes/customers.js` (`test/orders-ledger.test.js`)
- Stock & cancellation — `lib/inventory.js`, `lib/orders.js` (cancel) (`test/inventory.test.js`)
