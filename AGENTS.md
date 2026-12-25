# Repository Guidelines

## Project Structure & Module Organization

This is a small Node.js and Express POS app. `server.js` configures the app and mounts routers; `config.js` contains shop, tax, inventory, and coupon settings. API handlers live in `routes/` (`orders.js`, `products.js`, `customers.js`, `reports.js`), while reusable business logic lives in `lib/`. The browser UI is in `public/` (`index.html`, `js/app.js`, `css/style.css`). `data/db.json` is the local JSON store. `docs/architecture.svg` documents the current architecture. No test directory or test framework is present.

## Build, Test, and Development Commands

- `npm start` — starts the Express app at the configured port (defaults to 3000).
- `npm test` — currently runs a placeholder that prints an error and exits nonzero; it does not execute tests.

There is no build or lint script. Do not assume dependencies are installed; use the package manifest to understand the declared runtime dependencies.

## Coding Style & Naming Conventions

Follow the existing CommonJS style (`require`, `module.exports`) and ES5-compatible JavaScript patterns. Use two spaces for indentation, semicolons, and single-quoted strings in JavaScript. Keep route files focused on HTTP input/output and put reusable business rules in `lib/`. Use lower-case filenames such as `orders.js`; use descriptive camelCase function and variable names. No formatter or linter is configured.

## Testing Guidelines

No automated test framework or coverage requirement is configured. For changes to order, pricing, GST, coupon, inventory, or ledger behavior, include clear manual verification steps in the pull request. Check both successful and rejected request cases where applicable. Do not describe `npm test` as a passing test suite until a real suite replaces the placeholder.

## Commit & Pull Request Guidelines

Git history is unavailable in this checkout, so no established commit convention could be confirmed. Use a concise imperative subject, for example `Validate order quantities`. Pull requests should explain the behavior change, list verification performed, and include screenshots for visible UI changes. Call out changes to persisted JSON shape or pricing and tax calculations.

## Security & Data Handling

Do not commit real customer or shop secrets. `config.js` currently contains an admin key and shop details; move deployment secrets to environment configuration before using this app outside a local demo. Treat `data/db.json` as mutable application data: preserve its existing structure and avoid replacing user data during development.
