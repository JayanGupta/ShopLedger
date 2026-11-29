# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a Node/Express POS, Khata credit ledger, and GST invoicing app.

- `server.js` configures Express, serves static assets, mounts `/api` routers, and renders `/orders/:id/invoice`.
- `routes/` contains products, orders, customers, and reports HTTP handlers.
- `lib/` contains pricing, coupons, tax, inventory, orders, ledger, invoice, reports, dates, and storage logic.
- `public/` contains `index.html`, `js/app.js`, and `css/style.css`; there is no frontend build pipeline.
- `config.js` holds shop details, GST slabs, coupons, inventory settings, and the port.
- `data/db.json` persists application records and ID counters. `docs/architecture.svg` maps the architecture.

## Build, Test, and Development Commands

- `npm ci`: install dependencies from `package-lock.json`.
- `npm start`: run `node server.js`; the default port is 3000.
- `PORT=3001 npm start`: run on an alternate port.
- `npm test`: currently prints “Error: no test specified” and exits unsuccessfully; it does not validate changes.

There is no build, lint, or formatting script. Follow task-specific restrictions before installing dependencies or starting the app.

## Coding Style & Naming Conventions

Match nearby code: two-space indentation, semicolons, single-quoted JavaScript strings, CommonJS `require`/`exports`, and existing `var`/function syntax. Use camelCase functions and variables, lowercase module filenames, and uppercase coupon codes. Keep HTTP handling in `routes/` and reusable business logic in `lib/`. Avoid unrelated style rewrites.

## Testing Guidelines

No test framework, test directory, naming convention, or coverage threshold is configured. For new tests, use a clear convention such as `tests/pricing.test.js` and document the runner. Prioritize mixed GST slabs, coupon thresholds/caps, rounding, stock reservation/cancellation, and numeric Khata settlements. Use isolated fixtures; never exercise writes against real shop data. Report checks performed and checks omitted.

## Commit & Pull Request Guidelines

History uses short, lowercase descriptive subjects, such as `invoice page for accountant`; no enforced prefix convention is evident. Keep commits focused. PRs should explain the behavior changed, link relevant issues, state validation and limitations, and include screenshots for UI or invoice changes. For calculation changes, include before/after amounts.

## Data & Calculation Safety

`store.write()` overwrites the entire JSON database. Do not commit incidental customer, order, or stock changes. Keep credentials and personal data out of logs and screenshots. Checkout uses `pricing.js` with `tax.js` and `coupons.js`; `invoice.js` separately recalculates figures. Review both paths for financial changes and explicitly account for discrepancies.
