# ShopLedger

## Stack

- Node.js with CommonJS, Express 4, and body-parser for JSON requests.
- Static HTML, CSS, and browser JavaScript in `public/`, served by `server.js`.
- Synchronous JSON file storage in `data/db.json`.

## Module map

- `routes/customers.js` — Lists Khata accounts and recent settlements, and records settlements.
- `routes/orders.js` — Lists, retrieves, places, and cancels orders.
- `routes/products.js` — Lists products and active coupons.
- `routes/reports.js` — Serves the dashboard, GST reconciliation, cart pricing preview, and database export.
- `lib/coupons.js` — Normalizes coupon codes, validates eligibility, and calculates discounts.
- `lib/dates.js` — Provides date keys, date normalization, and fiscal-year calculation.
- `lib/inventory.js` — Looks up products, checks sellable stock, updates stock or reservations, and summarizes inventory.
- `lib/invoice.js` — Recomputes invoice figures and renders printable HTML.
- `lib/ledger.js` — Looks up customers, charges and reverses Khata debits, and records settlements.
- `lib/orders.js` — Adds, retrieves, filters, and cancels stored orders.
- `lib/pricing.js` — Calculates checkout totals using coupon discounts and per-line GST.
- `lib/reports.js` — Builds dashboard summaries and compares stored order totals and GST with invoice figures.
- `lib/store.js` — Reads and writes the JSON database and appends audit entries.
- `lib/tax.js` — Resolves GST rates and splits GST into CGST and SGST.

## Commands

- Start the app with `node server.js`.
- Run tests with `node --test`. The repo currently has no test files, and the package test script is a placeholder.

## Rules

1. Write characterization tests before changing behaviour.
2. Change only the modules the ticket is about.
3. Use in-memory test data. Tests must never read or write `data/db.json`.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket

The printable invoice total and GST breakdown do not match what the customer was billed at checkout.

Allowed files are `lib/invoice.js` and, only if truly needed, `lib/tax.js`.
