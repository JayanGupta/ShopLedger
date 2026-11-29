# Repository Guidelines

## Stack

- Node.js application using CommonJS modules, Express 4, and `body-parser`.
- Framework-free browser UI in `public/` using HTML, CSS, JavaScript, and `XMLHttpRequest`.
- Synchronous JSON persistence in `data/db.json` through `lib/store.js`.
- No build step, automated test files, lint configuration, or formatting configuration currently exists.

## Module Map

### `routes/`

- `routes/customers.js` — lists customers and settlements; records Khata settlements.
- `routes/orders.js` — lists, retrieves, creates, and cancels orders.
- `routes/products.js` — lists and filters products and returns active coupons.
- `routes/reports.js` — serves dashboard and GST reports, pricing previews, and admin export.

### `lib/`

- `lib/coupons.js` — normalizes, validates, lists, and calculates coupon discounts.
- `lib/dates.js` — formats dates, normalizes filter keys, and derives fiscal years.
- `lib/inventory.js` — finds products, checks sellable stock, changes stock, and summarizes inventory.
- `lib/invoice.js` — computes invoice figures and renders printable invoice HTML.
- `lib/ledger.js` — manages customer lookup, Khata charges/reversals, and settlements.
- `lib/orders.js` — adds, retrieves, cancels, and filters orders.
- `lib/pricing.js` — calculates subtotal, discount, per-line GST, and order totals.
- `lib/reports.js` — builds dashboard summaries and GST reconciliation rows.
- `lib/store.js` — reads/writes `data/db.json` and appends audit entries.
- `lib/tax.js` — resolves GST rates and splits tax into CGST and SGST.

## Commands

- `npm start` — starts `node server.js` on `PORT` or port 3000.
- `node --test` — runs Node's built-in test runner; no test files exist today.
- `npm test` — placeholder script that exits with an error; do not use it for verification.

## Rules

1. Write characterization tests before changing behaviour.
2. Change only the module(s) the ticket is about.
3. Tests never read or write `data/db.json`; use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current Ticket

Invoice total and GST breakdown do not match what the customer was billed.

- Allowed: `lib/invoice.js`.
- Conditionally allowed: `lib/tax.js`, only if the fix truly requires it.
- Do not change any other file for this ticket.
