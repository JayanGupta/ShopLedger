# Repository Guidelines

## Project structure

ShopLedger is a Node.js point-of-sale app for shop sales, Khata credit accounts, and GST invoices. `server.js` serves the browser UI, mounts the four Express routers in `routes/` under `/api`, and handles the printable invoice at `/orders/:id/invoice`. Keep HTTP request parsing and response codes in the routers and business calculations in `lib/`.

The browser uses `public/index.html`, `public/js/app.js`, and `public/css/style.css`. Express serves these assets directly. Shop details, coupon rules, GST slabs, and the default port live in `config.js`. See [the architecture diagram](docs/architecture.svg) for the order flow.

## Development commands

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `node server.js`. Open `http://localhost:3000` or set `PORT` to choose another port. Browser assets need no build step.
- `node --check lib/invoice.js` checks JavaScript syntax without starting the app. Substitute the file you changed.
- `npm test` is a placeholder that exits with an error. The repository has no automated test suite, test naming convention, or coverage target.

## Coding style

Match the existing two-space indentation, single-quoted strings, and semicolons. Server modules use CommonJS (`require` and `exports`). Use lowercase module filenames and camelCase function names such as `computeInvoiceFigures`. The project has no configured linter or formatter.

## Verifying changes

Use an isolated checkout with a disposable `data/db.json` for write-path checks. Placing orders, cancelling them, and recording settlements rewrite the entire file. For inventory changes, compare product `stock` and `reserved` before and after each action. Saved order lines identify products with `id` and store quantities in `qty`. For GST changes, compare the saved order, printable invoice, and reconciliation report for the same discounted sale.

## Commits and pull requests

History uses short lowercase subjects describing the change, such as `invoice page for accountant`. In a pull request, describe the affected workflow, link the ticket when available, and record the checks performed. Include before-and-after figures for billing changes or a screenshot for visible UI changes.
