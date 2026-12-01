# Shop Ledger contributor notes

## Project layout

- `server.js` creates the Express app, serves `public/`, mounts the API routers, and serves printable invoices.
- `routes/` contains the product, order, customer, and report HTTP handlers.
- `lib/` contains business logic for pricing, tax, coupons, inventory, orders, Khata ledger, persistence, reports, invoices, and dates.
- `config.js` holds shop settings, GST HSN slabs, coupon rules, and inventory defaults.
- `data/db.json` is the app's local JSON database. Treat it as user data; do not overwrite, reset, or reformat it unless explicitly requested.
- `public/` contains the browser UI (`index.html`, `js/app.js`, and `css/style.css`).
- `docs/architecture.svg` diagrams the current request and module flow.

## Working conventions

- This is a CommonJS Node.js app using Express. Keep changes consistent with the existing JavaScript style unless a task explicitly calls for modernization.
- Checkout calculations live in `lib/pricing.js` and tax slab lookup in `lib/tax.js`. The printable invoice recalculates figures in `lib/invoice.js`; check both paths when changing totals, GST, or discounts.
- Persistence is implemented by `lib/store.js` as synchronous whole-file reads and writes to `data/db.json`. Preserve existing records when making code changes.
- `package.json` defines `npm start` as `node server.js`. Its `test` script is a placeholder that exits with an error; do not treat it as a working test suite.
- Do not install dependencies or start the server unless the task calls for it. Prefer focused static inspection for documentation or review tasks.
