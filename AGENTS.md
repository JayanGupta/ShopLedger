# ShopLedger

## Stack
- Node.js with CommonJS modules and Express 4 (`server.js`).
- `body-parser` parses JSON requests; the browser UI is plain HTML, CSS, and JavaScript.
- Application data is read from and written to `data/db.json` by `lib/store.js`.

## Module map
- `routes/customers.js` — list customer accounts and record Khata settlements.
- `routes/orders.js` — list, retrieve, create, and cancel orders.
- `routes/products.js` — list products and active coupons.
- `routes/reports.js` — dashboard, GST reconciliation, pricing preview, and admin export.
- `lib/coupons.js` — normalize, validate, and calculate coupon discounts.
- `lib/dates.js` — format today's date and normalize/filter date strings.
- `lib/inventory.js` — find products, check stock, reserve/release quantities, and summarize inventory.
- `lib/invoice.js` — calculate invoice figures and render printable invoice HTML.
- `lib/ledger.js` — customer balances, Khata charges/reversals, and settlements.
- `lib/orders.js` — add, find, cancel, and filter orders.
- `lib/pricing.js` — subtotal and checkout totals, including line-level GST calculations.
- `lib/reports.js` — dashboard summary and order-versus-invoice GST reconciliation.
- `lib/store.js` — synchronously read/write the JSON database and append audit entries.
- `lib/tax.js` — resolve GST rates from item rate/HSN configuration and split CGST/SGST.

## Commands
- Start the app: `node server.js` (equivalent to the package `start` script).
- Run tests: `node --test`. No test files are currently present; the package `test` script is a placeholder that exits with an error.

## Rules
1. Write characterization tests before changing behaviour.
2. Change only the module(s) the ticket is about.
3. Tests never read or write `data/db.json`; they use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket
Invoice total and GST breakdown do not match what the customer was billed.
Allowed files: `lib/invoice.js` (`lib/tax.js` only if truly needed).
