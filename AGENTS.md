# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a small Node.js and Express point of sale app. `server.js` configures the web server and mounts API routers. `routes/` contains endpoint handlers; `lib/` contains pricing, GST, inventory, order, Khata ledger, invoice, reporting, date, coupon, and JSON-store logic. `public/` holds the browser interface (`index.html`, `js/app.js`, and `css/style.css`). `config.js` contains shop, tax, coupon, and inventory settings. `data/db.json` is the application’s local data store. `docs/architecture.svg` diagrams the current request flow. There is no test directory in this repository.

## Build, Test, and Development Commands

- `npm start` starts the Express server using `node server.js` (default port 3000; `PORT` can override it).
- `npm test` currently exits with “Error: no test specified”; it does not run a test suite.

No build, lint, or formatting scripts are defined in `package.json`. Do not treat the test command as validation of code changes; add focused tests when introducing a test framework or changing business logic.

## Coding Style & Naming Conventions

Match the existing CommonJS and ES5-style JavaScript. Use two-space indentation, single-quoted strings, semicolons, and `var` declarations in the established modules. Name files in lowercase (`orders.js`, `pricing.js`), use camelCase for functions and variables, and export module functions through `module.exports` or `exports`. Keep route handlers thin and place reusable business rules in `lib/`. Preserve the existing two-decimal rounding behavior in monetary calculations.

## Testing Guidelines

There is no configured test framework or coverage requirement. For changes to pricing, GST, coupon, inventory, or ledger behavior, add cases for normal inputs, boundary values, and invalid input when a test harness is introduced. Until then, document manual verification steps in the change description; do not claim `npm test` passed, since the script intentionally fails.

## Commit & Pull Request Guidelines

Git history is unavailable in this checkout, so no repository-specific commit convention could be confirmed. Use a short imperative commit subject, such as `Align invoice tax calculation with checkout`. In pull requests, summarize behavior changes, call out data or calculation impacts, link related work when available, and include screenshots for visible UI changes.

## Security & Data Handling

Do not commit real customer or transaction data. Keep secrets out of `config.js`; the current admin key is hardcoded and should be replaced with environment-based configuration before deployment. Changes to `data/db.json` should preserve the existing JSON structure and avoid destructive fixture edits.
