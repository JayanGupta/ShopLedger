# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a small Node.js/Express application. `server.js` configures the app and mounts routers from `routes/`. Business logic lives in `lib/` (pricing, tax, inventory, orders, ledger, storage, reports, and invoices); shared shop, tax, and coupon settings live in `config.js`. The browser interface is in `public/` (`index.html`, `js/`, and `css/`). `data/db.json` is the local JSON store. Architecture documentation is in `docs/`, and Node tests live in `test/`.

## Build, Test, and Development Commands

- `npm start` — starts the Express server using `server.js` (default port 3000; `PORT` can override it).
- `npm test` — currently exits with “no test specified”; it does not run tests.
- `node --test` — runs the built-in Node test suite in `test/`.

No build, lint, or formatting scripts are defined in `package.json`. Do not treat `npm test` as verification until a real test suite is added.

## Coding Style & Naming Conventions

Follow the existing CommonJS and ES5 style: `var`, `require()`, `module.exports`/`exports`, and semicolons. Use two-space indentation. Keep route handlers in the matching router file and reusable business rules in `lib/`. Use lower camel case for functions and variables, and descriptive file names such as `pricing.js` or `orders.js`. Keep calculations out of UI code when they belong to server-side business logic.

## Testing Guidelines

Tests use Node's built-in `node:test` and `node:assert/strict`; name files `*.test.js` and run them with `node --test`. There is no coverage target, and `package.json`'s `npm test` script is not wired to this suite. Keep test data in memory and never use live `data/db.json` as disposable test data. Cover pricing and GST edge cases, coupon limits, inventory checks, and Khata credit limits.

## Commit & Pull Request Guidelines

Git history is not available in this checkout, so no repository-specific commit convention could be confirmed. Use concise imperative commit subjects, for example `Fix invoice GST calculation`. Pull requests should explain the user-visible change, list verification performed, link related work when available, and include screenshots for browser UI changes.

## Security & Configuration Tips

Treat `data/db.json` as persistent business data and avoid committing real customer information. Review authentication and validation carefully when changing API routes. `config.js` currently contains shop-specific settings and a hard-coded admin key; do not add secrets there, and move sensitive values to environment configuration before deploying beyond local use.
