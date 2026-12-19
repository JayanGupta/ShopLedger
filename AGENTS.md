# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a small Node.js/Express POS and credit ledger app. `server.js` wires middleware, static assets, and route modules; `config.js` holds shop, tax, coupon, and inventory settings. API endpoints live in `routes/` (`orders.js`, `products.js`, `customers.js`, `reports.js`); reusable calculations and data operations live in `lib/`. The browser app is in `public/` (`index.html`, `js/app.js`, `css/style.css`). `data/db.json` is the local persistent store. Architecture documentation is in `docs/`. Regression tests live in `test/`.

## Build, Test, and Development Commands

- `npm start` — starts the Express server at the configured port (default 3000).
- `node --test` — runs the regression tests.
- `npm test` — placeholder only.

There is no build, lint, or formatting script in `package.json`. Install declared dependencies with `npm install` when setting up a development environment. Do not treat a passing test command as validation until a real test suite is added.

## Coding Style & Naming Conventions

Follow the existing CommonJS and plain JavaScript style: `var`, semicolons, single-quoted strings, and two-space indentation. Use `camelCase` for functions and variables, lowercase names for route and library files, and keep route handlers thin by putting reusable logic in `lib/`. Preserve the established JSON field names: products and order line items identify products with `id`; line quantities use `qty`. Avoid introducing dependencies or changing persisted data shapes without updating all readers and writers.

## Testing Guidelines

Use `node:test` and `node:assert/strict` with in-memory fixtures. Keep tests independent of the live JSON store. Run manual checkout and settlement tests on a disposable copy.

## Commit & Pull Request Guidelines

Use a short imperative subject, such as `Fix stock release on cancellation`. Pull requests should explain the user-visible change, list validation performed (or state that automated tests are unavailable), link related issues, and include screenshots for browser UI changes.

## Security & Data Handling

`data/db.json` is the application’s live local store; avoid committing real customer or transaction data. Keep secrets out of source control: `config.js` currently contains an admin key and shop details, so deployments should use appropriately protected configuration. Treat edits to persistence and inventory logic carefully because orders, stock, and Khata balances are updated together.
