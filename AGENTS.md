# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a Node.js and Express POS, Khata ledger and GST invoicing application. `server.js` mounts the API routers and serves the browser UI. `config.js` contains shop settings, GST slabs and coupon rules.

- `routes/` contains request handlers for products, orders, customers and reports.
- `lib/` contains business logic for pricing, tax, coupons, inventory, ledger, invoices, orders, reporting and storage.
- `public/` contains `index.html`, `css/style.css` and `js/app.js`.
- `data/db.json` stores application records. `docs/` contains the architecture diagram.

## Local Development

Run `npm install` to install the dependencies in `package.json`, then run `npm start` to launch the server. The default port is 3000 and can be overridden with `PORT`. Open `http://localhost:3000` to use the POS.

There is no build step. `npm test` currently exits with an error because no test suite is configured.

## Coding Style & Naming

Use two-space indentation, single-quoted JavaScript strings and semicolons, following nearby files. The server uses CommonJS `require()` and `exports`. Use camelCase for functions and variables, and lowercase filenames for modules. Keep HTTP handling in `routes/` and reusable calculations in `lib/`.

No formatter or linter is configured. Keep changes consistent with surrounding code.

## Testing Guidelines

No automated tests or coverage threshold are configured. When changing pricing, check mixed GST slabs, capped coupons and rounding against both checkout and `lib/invoice.js`. For order changes, check stock deductions, cancellation and Khata balances. If adding tests, use descriptive filenames such as `pricing.test.js` and document the runner in `package.json`.

## Commits & Pull Requests

Git history was unavailable in this checkout, so no commit convention could be verified. Use a short, descriptive subject such as `Fix invoice GST rate resolution`. In pull requests, summarize the change, describe verification, link related issues when available and include screenshots for UI changes.
