# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a Node.js/Express point-of-sale and Khata ledger app. `server.js` starts the app and mounts the routers in `routes/` (`products.js`, `orders.js`, `customers.js`, `reports.js`). Business logic lives in `lib/`, with separate modules for pricing, tax, coupons, inventory, orders, ledger, storage, reports, dates, and invoices. `public/` contains the browser UI and its CSS/JavaScript. `config.js` holds shop, tax, coupon, and inventory settings. `data/db.json` is the JSON-backed application store. `docs/` contains project documentation and diagrams. There is no test directory in the repository.

## Build, Test, and Development Commands

- `npm start` — start the local Express server (`http://localhost:3000`, unless `PORT` is set).
- `npm test` — currently a placeholder that prints “no test specified” and exits with an error; it does not run tests.

There is no build, lint, or formatting command configured. Dependencies are declared in `package.json` and locked in `package-lock.json`.

## Coding Style & Naming Conventions

Follow the existing CommonJS JavaScript style: two-space indentation, single-quoted strings, semicolons, and `var` declarations. Use lower-case filenames such as `pricing.js`; exported functions use descriptive camelCase names (for example, `computeTotals`). Keep route handlers thin and put reusable business rules in `lib/`. Keep browser code and styles under `public/js/` and `public/css/`.

## Testing Guidelines

No testing framework, test files, or coverage requirement is present. For changes, manually verify the affected route or UI path and describe what was checked in the pull request. Add automated tests when introducing a test framework or extending an existing one; do not imply `npm test` passed while it remains a placeholder.

## Commit & Pull Request Guidelines

Recent commits use short, lower-case summaries without a conventional prefix (for example, `invoice page for accountant`). Keep commit subjects concise and action-oriented. Pull requests should summarize behavior changes, list relevant routes or modules, note manual or automated checks, and include screenshots for visible UI changes. Link a related issue when one exists; no repository-specific PR template is present.

## Security & Data Handling

Do not commit real customer data, credentials, or production exports. `data/db.json` contains sample operational records and is also the app's live local store; preserve its structure and avoid editing it for unrelated code changes. Configure sensitive values outside source code before any deployment; the checked-in config currently contains an admin key.
