# Repository Guidelines

## Project Structure & Module Organization

`server.js` starts the Express app and mounts routers from `routes/`. Business logic lives in `lib/` (pricing, tax, coupons, inventory, ledger, orders, reports, dates, and JSON storage). `config.js` holds shop and application settings. Browser assets are in `public/` (`index.html`, `js/app.js`, and `css/style.css`). `data/db.json` is the local operational database; `docs/` contains project documentation and diagrams. No test directory is currently present.

## Build, Test, and Development Commands

- `npm start` runs `node server.js` and serves the app on the configured port (default `3000`).
- `npm test` currently exits with “no test specified”; it does not run a test suite.

There is no build, lint, or formatting script in `package.json`. Install dependencies with `npm install` when setting up a development environment. Keep the server stopped when you only need to inspect files or documentation.

## Coding Style & Naming Conventions

Follow the existing CommonJS JavaScript style: `var`, `require`/`module.exports`, two-space indentation, and semicolons. Use lower camel case for functions and variables, and descriptive filenames such as `pricing.js` or `orders.js`. Keep HTTP request handling in `routes/` and reusable business rules in `lib/`. Preserve existing response shapes and rounding behavior when changing checkout or invoice calculations.

## Testing Guidelines

No test framework or coverage requirement is configured. For behavior changes, add focused tests if introducing a test setup, and document how to run them. Until then, manually verify affected API and browser flows in a development environment; avoid using production `data/db.json` for experiments.

## Commit & Pull Request Guidelines

Git history is not available in this workspace, so no established commit format could be confirmed. Use a short imperative subject (for example, `Fix Khata balance reversal`) and keep each change focused. A pull request should explain the behavior change, list verification performed, link related work when available, and include screenshots for visible UI changes.

## Security & Configuration Tips

Do not commit real customer, order, or settlement data. Treat `data/db.json` as sensitive. Keep credentials and deployment-specific settings out of source control; review `config.js` before exposing administrative endpoints.
