# Repository Guidelines

## Project Structure & Module Organization

`server.js` starts the Express app, serves `public/`, and mounts the API routers. `routes/` handles HTTP requests; `lib/` holds pricing, GST, inventory, Khata ledger, order, invoice, reporting, date, coupon, and JSON storage logic. Shared settings live in `config.js`. The browser UI is in `public/index.html`, `public/js/app.js`, and `public/css/style.css`. `data/db.json` is the live data file, and `docs/architecture.svg` maps the main components. There is currently no test directory.

## Build, Test, and Development Commands

- `npm install` installs the Express and body-parser dependencies.
- `npm start` runs `node server.js`; the default port is 3000, overridable with `PORT`.
- `npm test` is a placeholder that exits with an error. There is no build, lint, or automated test command configured.

The app reads and writes `data/db.json` directly. Use a disposable copy of that file when exercising write endpoints locally; placing an order, cancelling, or recording a settlement changes it.

## Coding Style & Naming Conventions

Follow the existing CommonJS style (`require`, `exports`, `var`) and two-space indentation in JavaScript. Use camelCase for functions and variables, such as `computeTotals` and `customerId`; use lowercase filenames such as `pricing.js`. Keep HTTP parsing and responses in `routes/` and reusable calculations in `lib/`. No formatter or linter is configured, so match nearby code and keep diffs focused.

## Testing Guidelines

No framework, test naming convention, or coverage target exists yet. For changes to checkout, compare `lib/pricing.js` totals with `lib/invoice.js` figures, including mixed HSN slabs, capped coupons, and Khata orders. For stock or ledger changes, check order placement and cancellation together. Add an automated test command and document its naming convention if you introduce tests.

## Commit & Pull Request Guidelines

Recent commits use short, lowercase subjects describing the change (for example, `support hsn gst slabs and coupon maxDiscount caps`). Keep commits scoped to one behavior. In pull requests, explain the behavior changed, affected routes or modules, and how it was checked. Include UI screenshots for visible changes and call out any effect on `data/db.json`, GST totals, or Khata balances.

## Security & Configuration

`config.js` contains a hard-coded admin export key and shop details. Avoid committing real customer data or credentials; review `/api/admin/export` exposure before deploying. Keep GST slab and coupon changes consistent across checkout, invoice, and reconciliation code.
