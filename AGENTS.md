# ShopLedger

## Stack

- Node.js with CommonJS modules, Express 4 and body-parser.
- Static HTML, CSS and browser JavaScript in `public/`, served by `server.js`.
- `lib/store.js` synchronously reads and rewrites `data/db.json`.
- `config.js` contains shop settings, GST slabs, coupons and inventory defaults.

## Module map

- `routes/products.js` lists products with stock/GST details and active coupons.
- `routes/orders.js` lists, retrieves, places and cancels orders.
- `routes/customers.js` lists Khata customers and recent settlements, and records payments.
- `routes/reports.js` serves dashboard/GST reports, pricing previews and keyed data export.
- `lib/coupons.js` normalizes, validates and lists coupons, and calculates capped discounts.
- `lib/dates.js` formats today's date, normalizes date strings and derives fiscal years.
- `lib/inventory.js` finds products, checks sellable stock, mutates stock/reservations and summarizes inventory.
- `lib/invoice.js` uses checkout pricing for invoice figures and renders printable HTML.
- `lib/ledger.js` calculates customer balances, charges/reverses Khata debits and records settlements.
- `lib/orders.js` adds, retrieves, filters and cancels orders in the supplied database object.
- `lib/pricing.js` calculates checkout totals with proportional discounts and per-line GST.
- `lib/reports.js` aggregates dashboard figures and compares invoice figures with stored orders.
- `lib/store.js` reads/writes the JSON store, supplies missing collections/counters and appends audit entries.
- `lib/tax.js` resolves GST rates from overrides/HSN/defaults and splits CGST/SGST.

## Commands

- Start the app with `node server.js` from the repository root.
- Run tests with `node --test` from the repository root.
- `test/invoice.test.js` has four in-memory fixture cases and one invoice/checkout regression test.
- The `npm test` script is a placeholder that exits with an error.

## Rules

1. Write characterization tests before changing behaviour.
2. Change only the module(s) the ticket is about.
3. Tests never read or write `data/db.json`; they use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket

- Complete: invoice total and GST breakdown now match checkout pricing.
- `invoice.computeInvoiceFigures()` calls `pricing.computeTotals()` for HSN GST, capped pre-tax discounts and totals.
- Invoice tests cover mixed GST slabs, SAVE10, its cap on a 2240 subtotal, and all-18% items.
