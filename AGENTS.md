# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a Node/Express POS, Khata credit ledger, and GST invoicing app.

- `server.js` configures Express, mounts `/api` routers, and serves printable invoices.
- `routes/` contains product, order, customer, and reporting HTTP handlers.
- `lib/` contains inventory, orders, pricing, coupons, tax, ledger, invoice, reporting, date, and persistence logic. Keep business rules here rather than duplicating them in routes.
- `public/` contains static HTML, CSS, and browser JavaScript; there is no frontend build pipeline.
- `config.js` holds shop details, tax slabs, coupons, inventory settings, and port configuration.
- `data/db.json` is the writable database. `docs/architecture.svg` maps the application.

## Build, Test, and Development Commands

- `npm ci`: install dependencies from `package-lock.json` when a dependency install is authorized.
- `npm start`: run `node server.js`, listening on port 3000 by default; use `PORT=3001 npm start` to override.
- `npm test`: currently prints “no test specified” and exits unsuccessfully; it does not validate changes.

There are no build, lint, or formatting scripts. Respect task-specific restrictions before installing dependencies or starting the server.

## Coding Style & Naming Conventions

Match existing JavaScript: two-space indentation, semicolons, single-quoted strings, CommonJS `require()`/`exports`, and camelCase functions and variables. Existing code uses `var`. Use lowercase module filenames such as `inventory.js`; avoid unrelated style rewrites.

## Testing Guidelines

No test framework, test directory, coverage requirement, or naming convention is configured. For new automated tests, use descriptive names such as `tests/inventory.test.js` and document the runner command. Prioritize stock boundaries, duplicate product lines, cancellation, Khata settlements, and coupon/GST reconciliation. Use isolated fixtures: persistence rewrites the whole database. Report checks actually performed and any limitations.

## Commit & Pull Request Guidelines

History uses short, lowercase descriptive subjects, for example `customer khata credit ledger and order cancellation`; follow that style. Keep changes focused. PRs should explain the problem, resulting behavior, validation, and data implications; link a ticket when available and include screenshots for UI changes.

## Data & Inventory Precautions

Order lines use `id` and `qty`; products use `id`, `stock`, and `reserved`. Currently `reserve()` deducts `stock`, while `release()` expects `productId` and reduces `reserved`. Treat this mismatch as existing behavior to investigate, not a working reversal. Preserve unrelated database changes, keep customer data out of fixtures, and never copy the hardcoded admin key into documentation or logs.
