# ShopLedger

## Stack

- Node.js with CommonJS modules, Express 4, and `body-parser` for JSON requests.
- Static HTML, CSS, and browser JavaScript in `public/`, served by `server.js`.
- File-based persistence in `data/db.json`.

## Module map

- `routes/products.js` lists and filters products and lists active coupons.
- `routes/orders.js` lists, retrieves, creates, and cancels orders.
- `routes/customers.js` lists Khata customers and records settlements.
- `routes/reports.js` serves dashboard and GST reconciliation reports, cart pricing previews, and admin export.
- `lib/coupons.js` normalizes coupon codes, checks eligibility, and calculates discounts.
- `lib/dates.js` formats dates, normalizes date keys, and derives fiscal years.
- `lib/inventory.js` looks up products, checks sellable stock, deducts stock, and adjusts reservations.
- `lib/invoice.js` recalculates invoice figures and renders printable HTML.
- `lib/ledger.js` handles Khata balances, credit checks, order debits, reversals, and settlements.
- `lib/orders.js` creates, finds, filters, and cancels order records.
- `lib/pricing.js` calculates checkout subtotals, coupon allocations, line GST, and grand totals.
- `lib/reports.js` aggregates dashboard figures and compares saved order totals with invoice figures.
- `lib/store.js` reads and writes the JSON store and maintains the audit log.
- `lib/tax.js` resolves GST rates and splits GST into CGST and SGST.

## Commands

- Start the app with `node server.js`. It uses `PORT` or defaults to 3000.
- Run tests with `node --test`. The repo currently has no test files, and the `npm test` script is a failing placeholder.

## Rules

1. Write characterization tests before changing behaviour.
2. Change only the modules the ticket covers.
3. Tests must use in-memory data and must never read or write `data/db.json`.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket

The printable invoice total and GST breakdown do not match what the customer was billed at checkout.
Allowed files are `lib/invoice.js` and, only if truly needed, `lib/tax.js`.
