# Repository Guidelines

## Project structure

ShopLedger is a Node.js and Express app for checkout, inventory, Khata credit, and GST invoicing. `server.js` serves the browser UI, mounts the `/api` routers, and serves printable invoices. Keep HTTP handling in `routes/` and business logic and persistence in `lib/`. The browser assets are in `public/`, shop and pricing defaults are in `config.js`, and records are stored in `data/db.json`. See [the architecture diagram](docs/architecture.svg) for the order flow.

## Local development

- `npm install` installs the dependencies listed in `package.json`.
- `npm start` runs `server.js`. Open `http://localhost:3000` or set `PORT` to use a different port.
- `npm test` currently runs a placeholder that exits with an error. The repository has no build step, automated test suite, or coverage target.

## Coding style

Use two-space indentation, single-quoted JavaScript strings, and camelCase names such as `getSellableStock`. Match the surrounding CommonJS style with `require()` and `exports`. Use lowercase filenames that describe the module's responsibility, such as `lib/inventory.js`. Reuse existing helpers for pricing, stock, and persistence. The repository has no configured linter or formatter.

## Verification and local data

Use a disposable copy of the checkout for manual tests that mutate data. Orders, cancellations, and Khata settlements rewrite `data/db.json`. For checkout changes, exercise a successful order and a stock rejection. For inventory or Khata changes, compare stock and balances before and after cancellation. For GST or coupon changes, compare checkout totals, the printable invoice, and the GST reconciliation report.

## Commits and pull requests

Recent commits use short, lowercase summaries without a type prefix, for example `customer khata credit ledger and order cancellation`. Keep each commit focused. In the pull request, describe the behavior change and how you verified it. Link the relevant issue when available and include screenshots for visible UI changes.
