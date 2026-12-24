# Working in ShopLedger

## Entry points

- **I am sure** — This is a CommonJS Node/Express app. The manifest's start script runs `node server.js`. The server takes `PORT` from the environment and defaults to 3000. Its listener starts when the file is run as the main module.
- **I am sure** — `server.js` serves `public/` directly. The browser code lives in `public/js/app.js`, the markup in `public/index.html`, and the stylesheet in `public/css/style.css`.
- **I am sure** — The four routers in `routes/` mount under `/api`. Products includes coupon lookup, orders handles sales and cancellation, customers handles Khata settlements, and reports includes cart preview and export. The printable HTML route, `GET /orders/:id/invoice`, lives in `server.js`.

## Following a billing change

- **I am sure** — `POST /api/orders` in `routes/orders.js` looks up catalog lines, checks stock, validates the coupon, calls `lib/pricing.js`'s `computeTotals()`, charges Khata when applicable, deducts stock, adds the order, appends an audit event and writes the store. The [architecture diagram](docs/architecture.svg) shows the calls in sequence.
- **I am sure** — Checkout uses `lib/coupons.js` for eligibility and discount caps and `lib/tax.js` for HSN rates and the CGST/SGST split. The router persists the items, subtotal, discount, tax and total. The calculated per-line breakdown is available in the preview response but is omitted from the stored order.
- **I am sure** — `lib/invoice.js` has its own calculator, `computeInvoiceFigures()`. Both `render()` and `lib/reports.js`'s `getGstReconciliation()` use it. The checked-in order #1004 exercises a 5% HSN and a capped SAVE10 discount. Its stored total is ₹2,194.50.

## Verification and data

- **I am sure** — `lib/store.js` reads and rewrites `data/db.json` synchronously. Placing or cancelling an order and recording a settlement all change that file. For manual write-path checks, an isolated checkout with its own copy of the data keeps the working ledger intact.
- **I am sure** — `package.json` declares Express and body-parser. Its test script is a placeholder that exits with status 1. The repository has no lockfile or automated test suite.
