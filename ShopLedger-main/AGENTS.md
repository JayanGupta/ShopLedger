# Repository Guidelines

## Project Structure & Module Organization

`server.js` mounts the Express routers in `routes/` and serves the browser UI from `public/`. Keep HTTP request handling in `routes/` and business logic in `lib/`. For example, `routes/orders.js` calls `lib/inventory.js`, `lib/pricing.js` and `lib/orders.js`. `config.js` contains shop settings, tax slabs and coupon definitions. `data/db.json` holds the JSON-backed application data. The architecture diagram lives in `docs/architecture.svg`.

## Build, Test, and Development Commands

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `server.js` locally on port 3000 by default. Set `PORT` to override it.
- `npm test` currently runs a placeholder that exits with an error. No build script is defined.

Use a disposable copy of the data when exercising order placement or cancellation because these operations write to `data/db.json`.

## Coding Style & Naming Conventions

Follow the surrounding JavaScript style with two-space indentation, semicolons, single-quoted strings and CommonJS `require`/`exports`. Use `camelCase` for functions and variables, and descriptive lowercase filenames such as `inventory.js`. Keep route handlers thin and reuse library functions for calculations. No repository lint or formatting configuration is present.

## Testing Guidelines

There is no automated test suite or coverage threshold configured. When adding tests, use descriptive names such as `inventory.test.js` and cover normal and boundary cases. Prioritize stock availability, cancellation, Khata balances and consistency between saved totals and invoices. Use isolated fixtures so tests do not modify the working database. Update the `test` script when introducing a test runner.

## Commit & Pull Request Guidelines

Git history was unavailable in this checkout, so no established commit format could be verified. Use a short, descriptive imperative subject. In pull requests, explain the behavior changed, link the relevant issue when available, and list checks performed. Include screenshots for visible UI changes and describe any effects on stored data.
