# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a Node.js and Express point-of-sale application. `server.js` serves the browser UI and mounts the routers in `routes/`. Put HTTP request handling in the appropriate router and reusable business logic in `lib/`. For example, `routes/orders.js` calls `lib/pricing.js` to calculate checkout totals. `config.js` contains shop settings, GST slabs and coupons.

Browser assets live in `public/`, with JavaScript in `public/js/` and styles in `public/css/`. `data/db.json` holds application records. Tests live in `test/` and use Node's built-in test runner.

## Development Commands

- `npm install` installs dependencies declared in `package.json`.
- `npm start` runs `node server.js`. The default port is 3000 and can be overridden with `PORT`.
- `npm test` currently prints a placeholder error and exits unsuccessfully. Run the tests directly with `node --test`.

Use a disposable working copy when exercising order creation locally, since the application writes changes to `data/db.json`.

## Coding Style & Naming

Match the existing JavaScript style, including two-space indentation, single-quoted strings and semicolons. Existing modules use CommonJS `require()` and `exports`. Use camelCase for functions and variables, and lowercase filenames such as `inventory.js`. Keep route handlers focused on request parsing and responses, with calculations in `lib/`. No formatter or linter is configured in `package.json`.

## Testing Guidelines

Tests use Node's built-in `node:test` and `node:assert` modules. Run the suite with `node --test`. For pricing changes, cover GST slabs, coupon limits and rounding, and compare invoice figures with checkout totals. Name test files descriptively, such as `invoice.test.js`.

## Commits & Pull Requests

The existing history has a concise lowercase subject, `invoice page for accountant`. Use short, descriptive subjects such as `fix invoice discount calculation`. In pull requests, summarize the change, describe verification performed and link the relevant issue when available. Include screenshots for visible UI or invoice changes.