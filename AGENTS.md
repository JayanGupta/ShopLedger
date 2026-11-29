# Repository Guidelines

## Stack

- Node.js application using CommonJS modules (`require` / `module.exports`).
- Express 4 with `body-parser` serves JSON APIs and the static `public/` UI.
- The browser client is plain HTML, CSS, and JavaScript using `XMLHttpRequest`.
- Persistent state is stored synchronously in `data/db.json` through `lib/store.js`.

## Module Map

### `routes/`

- `routes/products.js` — lists products and active coupons.
- `routes/orders.js` — lists, reads, creates, and cancels orders.
- `routes/customers.js` — lists Khata customers and records settlements.
- `routes/reports.js` — serves dashboard, GST reconciliation, pricing preview, and admin export endpoints.

### `lib/`

- `lib/coupons.js` — normalizes, validates, lists, and calculates coupons.
- `lib/dates.js` — formats dates, normalizes date keys, and derives fiscal years.
- `lib/inventory.js` — finds products and checks, reserves, releases, and summarizes stock.
- `lib/invoice.js` — computes invoice figures and renders printable invoice HTML.
- `lib/ledger.js` — manages customers, Khata charges/reversals, and settlements.
- `lib/orders.js` — adds, finds, cancels, and filters orders.
- `lib/pricing.js` — calculates subtotal, discount, GST, and order totals.
- `lib/reports.js` — builds dashboard and GST reconciliation reports.
- `lib/store.js` — reads/writes the JSON store and appends audit entries.
- `lib/tax.js` — resolves GST rates and splits GST into CGST and SGST.

## Commands

- `npm start` — starts `server.js` on `PORT` or port 3000.
- `node --test` — runs tests with Node's built-in test runner; no tests exist yet.
- Do not use `npm test`; the current package script intentionally exits with an error.

## Rules

1. Write characterization tests before changing existing behaviour.
2. Change only the module or modules that the ticket is about.
3. Tests must never read or write `data/db.json`; use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current Ticket

Invoice total and GST breakdown do not match what the customer was billed.

Allowed files: `lib/invoice.js`; use `lib/tax.js` only if truly needed.
