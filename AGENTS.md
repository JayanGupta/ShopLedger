# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a Node.js and Express point-of-sale application. The entry point is `server.js`, which serves `public/` and mounts the API routers under `routes/`. Browser code lives in `public/js/app.js`, with HTML in `public/index.html` and styles in `public/css/`.

Keep business logic in `lib/`. Inventory, orders, pricing, GST, coupons, invoices and Khata operations have separate modules. Shared settings live in `config.js`. The application reads and writes `data/db.json` through `lib/store.js`. Architecture documentation lives in `docs/`.

## Build, Test, and Development Commands

- `npm install` installs the dependencies listed in `package.json`.
- `npm start` launches the Express server on port 3000 by default. Set `PORT` to override it.
- `npm test` currently exits with an error because no test suite is configured.

There is no separate build step.

## Coding Style & Naming Conventions

Use two-space indentation, semicolons and single-quoted JavaScript strings, following nearby code. Existing modules use CommonJS `require` and `exports`. Prefer descriptive camelCase function and variable names and lowercase filenames. Keep request handling in routers and reusable calculations in `lib/`. No formatter or linter is configured in the package scripts.

## Testing Guidelines

No automated test framework or coverage threshold is configured. When adding tests, place focused tests under `test/` with names such as `inventory.test.js`. Cover stock boundaries, cancellation, Khata balances and GST rounding. Use isolated fixtures instead of modifying the working database, and document any new test command in `package.json`.

## Commit & Pull Request Guidelines

No project commit history was available in this checkout. Use short, imperative commit messages such as `Fix stock restoration on cancellation`. In pull requests, describe the behavior changed, link the relevant issue and list verification steps. Include screenshots for visible UI changes and call out changes to stored data or billing calculations.
