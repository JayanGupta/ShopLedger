# ShopLedger

## Stack

- Node.js and CommonJS with Express 4 and body-parser 1. The entry point is `server.js`.
- Plain HTML, CSS, and JavaScript in `public/`. Express serves the browser UI and printable HTML invoices.
- The app persists state in `data/db.json`. Shop details, GST slabs, and coupon rules live in `config.js`.

## Module map

- `routes/customers.js` — Lists Khata customers and records settlements.
- `routes/orders.js` — Lists, retrieves, creates, and cancels orders.
- `routes/products.js` — Lists products with stock information and exposes active coupons.
- `routes/reports.js` — Serves dashboard and GST reconciliation reports, pricing previews, and the admin export.
- `lib/coupons.js` — Normalizes and validates coupon codes, calculates discounts, and lists active coupons.
- `lib/dates.js` — Provides date formatting, normalization, and fiscal-year helpers.
- `lib/inventory.js` — Looks up products, checks sellable stock, updates stock or reservations, and summarizes inventory.
- `lib/invoice.js` — Recalculates invoice figures and renders printable HTML.
- `lib/ledger.js` — Handles Khata balances, credit limits, billing reversals, and settlements.
- `lib/orders.js` — Creates, finds, filters, and cancels order records.
- `lib/pricing.js` — Computes checkout totals by allocating coupon discounts and calculating GST per line.
- `lib/reports.js` — Builds dashboard summaries and compares invoice figures with saved order totals and GST.
- `lib/store.js` — Reads and writes the JSON datastore and maintains the audit log.
- `lib/tax.js` — Resolves item GST rates and splits GST into CGST and SGST.

## Commands

- Start the app from the repo root with `node server.js`.
- Run tests from the repo root with `node --test`. The `npm test` script is a placeholder.

## Rules

1. Write characterization tests before changing behaviour.
2. Change only the module or modules the ticket is about.
3. Tests never read or write `data/db.json`. Use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket

Invoice total and GST breakdown do not match what the customer was billed. Allowed files are `lib/invoice.js` and, only if truly needed, `lib/tax.js`.
