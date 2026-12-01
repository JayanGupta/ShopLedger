# ShopLedger

## Stack

- Node.js with CommonJS, Express 4, and body-parser for JSON requests.
- Plain HTML, CSS, and JavaScript in `public/`. Express serves the UI and printable HTML invoices.
- Synchronous JSON persistence in `data/db.json`.

## Module map

- `routes/customers.js` — Lists Khata customers and records settlements.
- `routes/orders.js` — Lists, retrieves, creates, and cancels orders.
- `routes/products.js` — Lists catalogue products and active coupons.
- `routes/reports.js` — Serves dashboard and GST reconciliation reports, cart pricing previews, and database export.
- `lib/coupons.js` — Normalizes and validates coupon codes and calculates discounts.
- `lib/dates.js` — Formats dates, normalizes date strings, and derives fiscal years.
- `lib/inventory.js` — Looks up products, checks sellable stock, updates stock and reservations, and summarizes inventory.
- `lib/invoice.js` — Recomputes invoice figures and renders printable HTML.
- `lib/ledger.js` — Tracks Khata balances, order debits, reversals, and settlements.
- `lib/orders.js` — Adds, retrieves, filters, and cancels orders.
- `lib/pricing.js` — Allocates coupon discounts across lines and computes checkout totals and GST.
- `lib/reports.js` — Builds dashboard summaries and compares stored order figures with invoice figures.
- `lib/store.js` — Reads and writes the JSON store and appends audit entries.
- `lib/tax.js` — Resolves item GST rates and splits GST into CGST and SGST.

## Commands

- Start the app with `node server.js` or `npm start`. The port defaults to 3000 and can be set with `PORT`.
- Run tests with `node --test`. The `npm test` script is a failing placeholder.

## Rules

1. Write characterization tests before changing behaviour.
2. Change only the module(s) the ticket is about.
3. Tests must never read or write `data/db.json`. Use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket

Invoice total and GST breakdown do not match what the customer was billed.
Allowed files for the fix are `lib/invoice.js` and `lib/tax.js` only if truly needed.
