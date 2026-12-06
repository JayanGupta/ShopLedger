# Repository Guidelines

## Project structure

`server.js` starts Express, serves `public/`, mounts the routers under `/api`, and handles `GET /orders/:id/invoice`. Put HTTP parsing and response handling in `routes/`. Keep business rules in `lib/`, where `pricing.js` calculates checkout totals, `ledger.js` handles Khata credit, and `invoice.js` renders printable invoices. See [the architecture diagram](docs/architecture.svg) for the order flow.

Edit the browser UI in `public/index.html`, `public/js/app.js`, and `public/css/style.css`. Shop settings, GST slabs, and coupon definitions live in `config.js`. The JSON store in `data/db.json` contains inventory, sales, customer balances, settlements, and audit entries.

## Local development

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `node server.js`. Open `http://localhost:3000` or set `PORT` to choose another port. Express serves browser assets directly, so there is no build step.
- `node --check lib/invoice.js` checks that file’s JavaScript syntax without starting the app. Substitute the path of any changed JavaScript file.

## Coding style

Use two-space indentation, single-quoted strings, semicolons, and CommonJS imports and exports. Follow the existing lowercase module filenames and camelCase function names such as `computeInvoiceFigures`. The repository has no configured formatter or linter.

## Testing

`npm test` runs the unit and HTTP workflow tests in `test/*.test.js` with Node's built-in test runner. The HTTP tests use a disposable database. For manual order or settlement checks, point `SHOPLEDGER_DB_FILE` at a copy of the seed because `lib/store.js` rewrites the entire database file.

For billing changes, compare the cart preview, saved order, and printable invoice. Order #1004 in the supplied data exercises both the 5% GST slab and the ₹150 cap on `SAVE10`. Check discount and GST separately so a matching grand total cannot hide a discrepancy.

## Commits and pull requests

Use a short imperative commit subject, such as `Apply coupon cap to printed invoices`. In the PR, link the relevant ticket, describe the observable change, and list the checks performed. For invoice changes, include before-and-after amounts and a redacted print preview when the layout changes.
