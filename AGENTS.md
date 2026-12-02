# ShopLedger agent instructions

## Stack
- Node.js CommonJS app using Express and body-parser; `server.js` serves the static browser UI in `public/` and mounts the API routers under `/api`.
- Data is read from and written to `data/db.json` by `lib/store.js`.
- `package.json` declares Express `^4.17.1` and body-parser `^1.19.0`.

## Module map
- `routes/products.js` — lists products and active coupons.
- `routes/orders.js` — lists, gets, places, and cancels orders.
- `routes/customers.js` — lists Khata customers and records settlements.
- `routes/reports.js` — serves dashboard and GST reconciliation reports, pricing previews, and admin export.
- `lib/coupons.js` — normalizes, validates, calculates, and lists coupons from config.
- `lib/dates.js` — supplies dates, normalizes date keys, and derives fiscal years.
- `lib/inventory.js` — finds products, checks sellable stock, changes stock or reservations, and summarizes inventory.
- `lib/invoice.js` — recalculates invoice figures and renders printable HTML.
- `lib/ledger.js` — finds customers, calculates Khata balances, charges and reverses orders, and records settlements.
- `lib/orders.js` — adds, gets, cancels, and lists orders in memory.
- `lib/pricing.js` — calculates cart subtotal, discount, per-line GST, and checkout totals.
- `lib/reports.js` — calculates dashboard figures and compares invoice figures with saved order totals.
- `lib/store.js` — reads and writes the JSON database and appends audit entries.
- `lib/tax.js` — resolves item GST rates from an explicit rate or HSN and splits GST into CGST and SGST.

## Commands
- Start the app: `node server.js` (also defined as `npm start` in `package.json`).
- Run tests: `node --test`. Invoice tests live in `test/invoice.test.js`. The `npm test` script is a placeholder that exits with an error.

## Rules
1. Write characterization tests before changing behaviour.
2. Change only the module(s) the ticket is about.
3. Tests never read or write `data/db.json`; they use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.
6. Confirm the defect with a failing regression test before implementing the fix.
7. Preserve public function contracts and the invoice reconciliation warning.
8. Keep the sample database and generated lock files out of the change.

## Current ticket
- Invoice total and GST breakdown do not match what the customer was billed.
- Allowed files: `lib/invoice.js` (`lib/tax.js` only if truly needed).
