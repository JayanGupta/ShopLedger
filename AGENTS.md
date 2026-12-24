# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a Node.js and Express POS, Khata ledger, and GST invoicing application. Start at `server.js` for middleware and route registration, and `config.js` for shop settings, GST slabs, and coupons.

- `routes/` contains the products, orders, customers, and reports routers.
- `lib/` holds business logic, including `pricing.js`, `tax.js`, `invoice.js`, `ledger.js`, and `inventory.js`.
- `public/` contains the browser UI, JavaScript, and CSS.
- `data/db.json` stores application records. `docs/` contains the architecture diagram.

## Development Commands

- `npm ci` installs dependencies from the lockfile.
- `npm start` launches the server. Open `http://localhost:3000` by default. Set `PORT` to override the port.
- `npm test` currently prints an error and exits unsuccessfully because no test suite is configured.

The app has no separate build step.

## Coding Style & Naming

Use two-space indentation, semicolons, and single-quoted strings in JavaScript. Follow the existing CommonJS `require` and `exports` patterns. Name files with lowercase names and functions with descriptive camelCase names such as `computeTotals`. Keep HTTP handling in routers and reusable calculations in `lib/`. No formatter or linter is configured in `package.json`.

## Testing Guidelines

There is no configured test framework or coverage target. For new tests, use descriptive filenames such as `test/pricing.test.js` and add a working test command to `package.json` when introducing the suite. Cover mixed GST slabs, coupon caps, rounding, invoice reconciliation, stock changes, and Khata limits. Use isolated data for tests so `data/db.json` remains unchanged.

## Commits & Pull Requests

Recent commits use short, descriptive lowercase summaries, such as `invoice page for accountant`. Describe the behavior changed in the summary. In pull requests, explain the change and verification performed, link related issues when available, and include screenshots for UI or invoice layout changes. Call out changes to financial calculations or stored data.