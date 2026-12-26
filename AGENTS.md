# Repository Guidelines

## Project Structure

`server.js` serves the browser UI, mounts the Express routers under `/api`, and handles `GET /orders/:id/invoice` directly. Keep HTTP handling in `routes/` and business logic in `lib/`. See [the architecture diagram](docs/architecture.svg) for the order flow.

Edit the UI in `public/index.html`, `public/js/app.js`, and `public/css/style.css`. Shop details, GST slabs, coupons, and inventory settings live in `config.js`. The app stores all records in `data/db.json`.

## Local Development

Run commands from the directory containing `package.json`.

- `npm install` installs Express and body-parser.
- `npm start` runs `node server.js`. Open `http://localhost:3000` unless you set `PORT`.
- `npm test` runs a placeholder that exits with an error.

There is no build step. Restart the server after changing server-side JavaScript.

## Coding Style

Follow the existing JavaScript style with two-space indentation, single quotes, semicolons, and camelCase functions such as `computeTotals`. Use lowercase filenames and CommonJS modules on the server. Match nearby `var` declarations and function expressions. No formatter or linter is configured.

## Testing Guidelines

There is no automated suite, test naming convention, or coverage threshold. Use a disposable project copy for manual checks because orders and settlements rewrite `data/db.json`.

For billing changes, compare the cart preview, saved order, printable invoice, and GST reconciliation report. Check subtotal, discount, tax, and total separately. Include mixed GST slabs and a capped coupon. For example, `SAVE10` should deduct ₹150 from a ₹2,000 subtotal at checkout.

For Khata changes, place and cancel a credit order. Verify that stock and customer balance return to their starting values.

## Commits and Pull Requests

This checkout has no Git history to establish a commit convention. Use short imperative subjects such as `Apply HSN rates to printed invoices`.

In pull requests, link the relevant issue, explain the behavior change, and list checks performed. Include before-and-after amounts for billing changes and screenshots for visual changes. Omit customer details, export keys, and local transaction data.
