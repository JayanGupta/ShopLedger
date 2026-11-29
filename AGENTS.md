# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a Node/Express POS, Khata credit ledger, and GST invoicing app. `server.js` mounts the API routers and serves the browser UI and printable invoices. `routes/` contains product, order, customer, and report endpoints. `lib/` holds inventory, orders, ledger, pricing, coupons, tax, invoices, reports, dates, and JSON persistence logic. `public/` contains HTML, CSS, and browser JavaScript. `config.js` defines shop details and business settings. `data/db.json` stores application records. See `docs/architecture.svg` for the component map. There is no dedicated test directory.

## Build, Test, and Development Commands

- `npm ci` installs the dependencies recorded in `package-lock.json`.
- `npm start` runs `node server.js`, serving the app on port 3000 unless `PORT` is set.
- `npm test` currently prints “Error: no test specified” and exits unsuccessfully. It provides no test coverage.

There is no build step, development watcher, lint script, or formatter configured. Before exercising write endpoints, back up `data/db.json` because orders, cancellations, and settlements modify it.

## Coding Style & Naming Conventions

Match the existing two-space indentation, single-quoted strings, semicolons, CommonJS `require`, and `exports` conventions. Existing code predominantly uses `var` and function expressions. Use camelCase for functions and variables and lowercase filenames such as `inventory.js`. Keep HTTP handling in `routes/` and business calculations in `lib/`.

## Testing Guidelines

No testing framework, coverage threshold, or test filename convention is established. For changes, describe manual checks and their results in the pull request. Exercise order placement, stock boundaries, cancellation, Khata limits and settlements, coupon caps, and invoice reconciliation when relevant. Use disposable data for write checks. Verify saved line fields (`id`, `qty`) against inventory helpers, and compare checkout totals with invoice calculations.

## Commit & Pull Request Guidelines

History uses short, lowercase descriptive subjects, for example `invoice page for accountant`. Keep commits focused and explain the affected behavior. In pull requests, include the problem, implementation, verification results, and linked ticket when available. Include screenshots for UI changes and call out changes to persisted fields or financial calculations.

## Security & Configuration

Keep customer and ledger data out of logs and review attachments. Review the hard-coded admin export key and unauthenticated routes before exposing the app beyond trusted access. JSON persistence rewrites the entire database synchronously, so consider write consistency when changing storage behavior.
