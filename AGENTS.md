# Repository Guidelines

## Project Structure

ShopLedger is a Node.js and Express point-of-sale app with a Khata credit ledger and printable GST invoices. `server.js` serves `public/`, mounts the routers under `/api`, and serves printable invoices. `routes/` handles HTTP requests. `lib/` contains checkout pricing, GST, coupons, inventory, orders, Khata, invoice rendering, reports, and JSON persistence. `config.js` holds shop settings and business rules. `data/db.json` is the app's writable store. See [the architecture diagram](docs/architecture.svg) for the order flow.

## Local Development

- `npm install` installs dependencies from `package.json`.
- `npm start` runs `node server.js`. Open `http://localhost:3000` or set `PORT` to use another port.
- `npm test` runs a placeholder that exits with an error. There is no build step or configured lint or format command.

## Coding Style

Follow the surrounding JavaScript style. Use two-space indentation, single quotes, semicolons, and camelCase names such as `computeTotals`. Server modules use CommonJS (`require`, `exports`, and `module.exports`). Keep HTTP handling in `routes/` and shared business rules in `lib/`. Use descriptive lowercase filenames such as `pricing.js` and `invoice.js`.

## Testing Changes

The repository has no automated test suite, test naming convention, or coverage target. Use a disposable copy of the repository for checks that write orders, stock, or Khata balances to `data/db.json`. For pricing or invoice changes, check a cart with mixed GST slabs and a coupon, then compare the preview, saved order, and printable invoice. For order or ledger changes, check the affected stock and balance before and after the operation. Record the scenarios and results in the pull request.

## Commits and Pull Requests

Recent commits use short, descriptive subjects without prefixes, such as `invoice page for accountant`. Keep each commit focused. In the pull request, explain the behavior change and how you verified it, link the relevant issue if one exists, and include screenshots for changes to the UI or printed invoice. Call out any change that affects stored data or previously issued invoices.
