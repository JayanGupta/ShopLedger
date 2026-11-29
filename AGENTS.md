# Repository Guidelines

## Project structure

ShopLedger is a Node/Express point-of-sale app for sales, Khata credit accounts, and GST invoices. `server.js` serves the browser assets in `public/`, mounts the four routers in `routes/` under `/api`, and handles the printable invoice route. Keep HTTP request parsing and response codes in the routers. Put stock, pricing, tax, ledger, and order rules in the corresponding modules under `lib/`. See [the architecture diagram](docs/architecture.svg) for the checkout sequence.

`config.js` holds shop settings, GST slabs, and coupon definitions. `lib/store.js` reads and rewrites the entire `data/db.json` file. Use a disposable checkout for manual tests that change orders, stock, or customer balances.

## Development commands

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `node server.js`. Open `http://localhost:3000`, or set `PORT` to select another port. Express serves the HTML, CSS, and JavaScript directly without a build step.
- `npm test` runs a placeholder that exits with status 1. The repository has no automated test suite, test naming convention, or coverage threshold.

## Coding style

Follow the surrounding JavaScript style: two-space indentation, single-quoted strings, semicolons, and CommonJS imports and exports. Use lowercase module filenames such as `inventory.js` and camelCase function names such as `getSellableStock`. No formatter or linter is configured.

## Checking changes

For inventory work, record `stock` and `reserved` before checkout. Try ordering exactly the sellable quantity, then place a smaller order and cancel it. Compare both counts after each action. Saved lines use `id` and `qty`; the current `release()` reads `productId`. For pricing changes, compare the preview, saved order, and printed invoice on the same discounted cart.

## Commits and pull requests

History uses short, lowercase subjects describing the change, such as `invoice page for accountant`. In a pull request, explain the behavior change, link the relevant issue if available, and describe what you checked. Include a screenshot for visible UI changes or before-and-after figures for stock and billing changes.
