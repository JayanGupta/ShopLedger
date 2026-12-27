# Repository Guidelines

## Project Structure & Module Organization

This is a small Node.js/Express POS and Khata ledger app. `server.js` creates the Express app and mounts the routers in `routes/`. Business logic lives in `lib/` (pricing, tax, coupons, inventory, orders, ledger, reports, invoice, and JSON storage). `config.js` contains shop, tax, inventory, and coupon settings. The browser UI is in `public/` (`index.html`, `js/app.js`, and `css/style.css`); persistent sample and runtime data is in `data/db.json`. There is currently no test directory or documented test suite.

## Build, Test, and Development Commands

- `npm start` runs `node server.js` and serves the app at the configured port (default `3000`).
- `npm test` is a placeholder that exits with an error; it does not run tests.

No build, lint, or formatting command is configured. Do not treat a successful `npm test` as validation until a real test suite is added.

## Coding Style & Naming Conventions

Follow the existing CommonJS style (`require` and `module.exports`) and two-space indentation. Use lower-case filenames such as `routes/orders.js` and `lib/pricing.js`. Keep route handlers focused on request/response handling and put reusable domain logic in `lib/`. Preserve the established naming style: camelCase functions and variables, descriptive route paths, and explicit JSON response fields. No formatter or linter is configured.

## Testing Guidelines

There is no test framework or coverage requirement configured. When adding tests, first choose and document a framework and update the package scripts. Cover order totals, HSN GST slabs, coupon limits, stock checks, Khata credit limits, cancellation, and invoice reconciliation. Keep test data isolated from `data/db.json`.

## Commit & Pull Request Guidelines

Git history is not available in this checkout, so no existing commit-message convention can be confirmed. Use concise imperative messages, for example `Fix invoice GST slab calculation`. Pull requests should describe the behavior change, note affected routes or modules, include manual verification steps, and attach screenshots for visible UI changes. Call out any change to persisted JSON fields or checkout totals.

## Security & Configuration

Do not commit credentials or real customer data. `config.js` currently contains an admin key and shop details; move deployment secrets to environment configuration before exposing admin endpoints. Changes to `data/db.json` should preserve valid JSON and existing top-level collections.
