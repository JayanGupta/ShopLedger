# ShopLedger

## Stack

- Node.js, Express 4, and body-parser.
- Plain HTML, CSS, and JavaScript in the browser. JSON storage on disk.
- Tests use the built-in Node.js test runner and assertions.

## Module map

- `server.js` serves the UI, mounts the API routers, and renders invoices.
- `config.js` defines shop settings, GST slabs, inventory defaults, and coupons.
- `routes/products.js` serves the catalogue and active coupons.
- `routes/orders.js` handles order listing, creation, lookup, and cancellation.
- `routes/customers.js` lists customers and records Khata settlements.
- `routes/reports.js` serves dashboards, GST audit, pricing preview, and export.
- `lib/coupons.js` normalizes and validates coupons and computes discounts.
- `lib/dates.js` provides order dates, comparison keys, and fiscal year labels.
- `lib/inventory.js` tracks sellable stock and applies inventory changes.
- `lib/invoice.js` computes figures and renders printable invoices.
- `lib/ledger.js` manages Khata charges, reversals, and settlements.
- `lib/orders.js` creates, finds, cancels, filters, and sorts orders.
- `lib/pricing.js` computes checkout totals and per-line GST.
- `lib/reports.js` builds dashboard totals and reconciles invoices with orders.
- `lib/store.js` loads and saves the JSON database and manages its audit log.
- `lib/tax.js` resolves GST rates and splits tax into CGST and SGST.
- `data/db.json` stores products, orders, customers, settlements, and audit events.

## Commands

- Install project dependencies with `npm install` and start with `npm start`
  from a temporary copy for workshop app checks. Set `PORT` to use another port.
- Run the unit tests with `node --test` in the project folder.

## Rules

1. Write and run characterization tests before changing behavior.
2. Keep source edits in the modules the ticket allows.
3. Use in-memory test fixtures. Tests never read or write `data/db.json`.
4. Add no dependencies.
5. Make the smallest fix that works.

## Workshop tickets

- Invoice and GST mismatch. Allowed source: `lib/invoice.js` and, if needed, `lib/tax.js`.
- Order history and Khata. Allowed source: `lib/orders.js` (listing), `lib/dates.js`,
  `lib/ledger.js`, and `routes/customers.js`.
- Stock and cancellation. Allowed source: `lib/inventory.js` and `lib/orders.js` (cancellation).
