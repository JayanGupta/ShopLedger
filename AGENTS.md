# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a small CommonJS/Express application. `server.js` creates the app and mounts the API routers. Keep HTTP request/response work in `routes/` (`orders.js`, `products.js`, `customers.js`, and `reports.js`), and put reusable business rules in `lib/` (for example, `pricing.js`, `inventory.js`, and `ledger.js`).

`data/db.json` is the file-backed development data store; treat it as meaningful fixture data. Browser assets live in `public/`, with JavaScript in `public/js/app.js` and styles in `public/css/style.css`. `config.js` contains server, shop, tax, and inventory settings. Architecture artwork belongs in `docs/`.

## Build, Test, and Development Commands

- `npm install` installs the Express and body-parser dependencies.
- `npm start` runs `node server.js` and serves the app on `http://localhost:3000` unless `PORT` is set.
- `node --check routes/orders.js` checks JavaScript syntax without starting the server.
- `npm test` currently exits with “no test specified”; do not describe it as a passing test suite.

There is no build step, linter, formatter, or configured automated test framework in this checkout.

## Coding Style & Naming Conventions

Match the existing style: CommonJS `require`, `var` declarations, two-space indentation, semicolons, and single quotes. Use lowercase filenames matching the domain (`lib/invoice.js`, `routes/reports.js`). Export library operations as named properties such as `exports.add` and route modules as `module.exports = router`.

Keep routes thin: parse and validate request data in a route, then delegate calculations and data operations to `lib/`. Return JSON errors as `{ error: 'clear message' }` with an appropriate HTTP status.

## Testing Guidelines

Before changing behavior, add focused tests in a new `test/` directory using Node's built-in test runner unless the project adopts another framework. Name files `*.test.js` and cover successful and rejected paths, especially inventory, coupon, tax, ledger, and order-cancellation changes. Run them with `node --test` once they exist. For API changes, also verify the affected route against a disposable copy of `data/db.json` so normal fixture data is not altered.

## Commit & Pull Request Guidelines

This checkout has no `.git` history, so no repository-specific commit convention can be verified. Use concise imperative subjects, for example `Fix stock release on order cancellation`. PRs should explain the behavioral change, list validation performed, link the issue when available, and include screenshots for `public/` UI changes.

## Configuration & Data Safety

Do not add credentials or production secrets to `config.js`. Avoid committing incidental edits to `data/db.json`; call them out explicitly when fixture updates are intentional.
