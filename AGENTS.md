# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a CommonJS Node.js and Express application. `server.js` mounts the API routes and serves the browser interface. `config.js` contains shop settings, GST slabs and coupon rules.

- `routes/` contains the product, order, customer and report endpoints.
- `lib/` contains pricing, tax, inventory, ledger, invoice and storage logic.
- `public/` contains the HTML, CSS and browser JavaScript.
- `data/db.json` is the file-backed store. Use in-memory fixtures in tests.
- `test/` contains Node test files. `docs/architecture.svg` maps the modules.

## Development Commands

Run `npm install` to install dependencies and `npm start` to launch the server on port 3000 by default. Set `PORT` to use another port. Local orders and settlements update `data/db.json`, so use a disposable copy when experimenting.

Run `node --test` to execute the test suite. Run `node --test test/inventory.test.js` for a focused test. The current `npm test` script exits with an error, and there is no build script.

## Coding Style & Naming

Use CommonJS `require` and `exports` in server modules. Match the existing two-space indentation, single-quoted strings and semicolons. Use camelCase for functions and variables, and name modules after their responsibilities, such as `lib/ledger.js`. No formatter or linter is configured in `package.json`.

## Testing Guidelines

Use `node:test` and `node:assert/strict`. Name files `test/<area>.test.js` and describe the behavior in each test name. Use `CURRENT BEHAVIOUR:` for characterization tests. Keep fixtures in memory and avoid calling the file store. Cover edge cases such as GST rounding, coupon caps, date boundaries and repeated cancellation when relevant.

## Commits & Pull Requests

The supplied ZIP has no Git history to establish a commit convention. Use a short, imperative commit summary, such as `Restore stock on order cancellation`.

In pull requests, summarize the behavior change, link the issue when available and include the `node --test` result. Add screenshots for visible interface changes and note any changes to stored data or configuration.
