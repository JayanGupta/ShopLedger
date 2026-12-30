# Repository Guidelines

## Project Structure

- `server.js` configures Express, serves `public/`, mounts the `/api` routers, and handles printable invoices.
- `routes/` contains the product, order, customer, and report HTTP handlers. `lib/` contains pricing, GST, coupons, inventory, Khata, invoices, reports, date utilities, and storage.
- `public/index.html`, `public/js/app.js`, and `public/css/style.css` make up the browser UI. See [the architecture diagram](docs/architecture.svg) for the order flow.
- `config.js` holds shop settings, GST slabs, and coupon rules. `data/db.json` is the writable store for orders, stock, customers, settlements, and audit entries.

## Local Development

- `npm install` installs the dependencies listed in `package.json`.
- `npm start` runs `node server.js`. Open `http://localhost:3000` or set `PORT` to use a different port.
- `npm test` runs the built-in Node test runner. The repository defines no build or lint command.

## Coding Style

Use two-space indentation, single-quoted strings, and semicolons in JavaScript. Match the existing CommonJS modules and use camelCase for functions and lowercase names for module files. Keep HTTP request and response handling in `routes/` and reusable business rules in `lib/`. No formatter or linter is configured.

## Testing Changes

Add tests under `test/` using `*.test.js`, `node:test`, and `node:assert/strict`. The invoice tests use in-memory orders. The order and ledger tests exercise the HTTP routes with in-memory storage. Use a disposable copy of `data/db.json` for manual checks that write data.

For pricing and invoice changes, compare the cart preview, saved order, printable invoice, and GST reconciliation report. Include a mixed-slab cart, a capped coupon, and an existing order reprint. For order or Khata changes, verify stock and customer balances after placement and cancellation.

## Commits and Pull Requests

Use short commit subjects that describe the change, such as `Fix GST rounding on invoice lines`. In the PR, describe the behavior change, link the issue when available, and record the checks you ran. Include screenshots for visible UI or print changes and call out any changes to stored order data.
