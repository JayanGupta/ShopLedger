# ShopLedger contributor guide

## Structure

- `server.js` creates the Express app, serves `public/`, mounts API routers, and renders printable invoices.
- `routes/` contains the products, orders, customers, and reports HTTP handlers.
- `lib/` contains persistence (`store.js`), order and inventory operations, pricing, GST, coupons, customer ledger, dates, invoice rendering, and reports.
- `config.js` holds server, shop, tax, inventory, and coupon settings. `data/db.json` is the local JSON database.
- `public/` contains the browser UI (`index.html`, `js/app.js`, `css/style.css`). See `docs/architecture.svg` for dependencies and flows.

## Running

Use the installed Node.js runtime. Run the test suite with `node --test`. Start the application with `npm start` (`node server.js`). Do not install dependencies as part of routine task work; ask before proposing a dependency change.

## Invariants

- Never modify `data/db.json` directly or use it as a scratch/test fixture. It contains the shop's persistent records.
- Do not add dependencies; use the existing Node.js and Express stack.
- Keep checkout totals and invoice figures consistent for GST slabs, coupon eligibility/discounts, and rounding. The invoice reconciliation endpoint and view expose differences.
- Keep ledger settlements numeric: validate positive amounts and store/update settlement and customer totals as numbers.
- Cancellation must be idempotent: reject an already-cancelled order and restore its stock and reverse its Khata debit at most once.

## Review rules

- Trace affected routes through their `lib/` dependencies and consider existing data shapes in `data/db.json` read-only.
- Check error responses and boundary cases for amounts, quantities, coupons, GST, and cancellation.
- Keep changes focused and avoid unrelated formatting or generated files.
- Before handoff, summarize changed files and state what checks were run; do not claim checks that were not run.
