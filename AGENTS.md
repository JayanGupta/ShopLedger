# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a Node.js and Express point-of-sale app. `server.js` serves `public/`, mounts the routers in `routes/` under `/api`, and handles `GET /orders/:id/invoice` directly. Keep HTTP handling in the routers and business rules in `lib/`. For example, `routes/orders.js` coordinates checkout, `lib/pricing.js` calculates totals, and `lib/ledger.js` manages Khata credit.

The browser uses `public/index.html`, `public/css/style.css`, and `public/js/app.js`. Shop settings, GST slabs, and coupon rules live in `config.js`. The JSON store reads and rewrites `data/db.json`.

## Development Commands

Run these commands from the repository root.

- `npm install` installs Express and body-parser.
- `npm start` runs `node server.js`. Open `http://localhost:3000` or set `PORT` to choose another port.
- `npm test` is a placeholder that exits with an error.

There is no build step. Refresh the browser after editing static assets. Restart the server after changing server-side JavaScript or configuration.

## Coding Style & Naming Conventions

Match the existing JavaScript style with two-space indentation, single quotes, semicolons, and CommonJS `require` and `exports`. Use lowercase module filenames and camelCase functions such as `computeTotals` and `getRateForItem`. No formatter or linter is configured.

## Testing Guidelines

No automated test suite, framework, naming convention, or coverage threshold is configured. Use a disposable checkout with sample data for manual tests. Orders, cancellations, and settlements modify the tracked database.

For pricing changes, compare the cart preview, saved order, printable invoice, and GST reconciliation report. Check tax and total separately. Include mixed GST slabs, a capped percentage coupon, and a flat discount. Checkout and printing currently calculate figures independently. For Khata changes, verify balances after a sale, settlement, and cancellation.

## Commits & Pull Requests

Follow the history’s short, lowercase commit subjects, such as `invoice page for accountant`. Keep each commit focused. In pull requests, describe the behavior change, link relevant issues, and list manual checks. Include screenshots for UI changes or before-and-after figures for billing fixes. Review `git diff` and exclude incidental database edits and customer details.
