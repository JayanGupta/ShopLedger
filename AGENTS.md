# Repository Guidelines

## Project Structure

`server.js` serves the browser UI, mounts the Express routers under `/api`, and handles `GET /orders/:id/invoice` directly. Keep request validation and HTTP responses in `routes/` and business rules in `lib/`.

- Follow checkout from `routes/orders.js` into `lib/pricing.js`, `lib/coupons.js`, and `lib/tax.js`.
- Check printable figures in `lib/invoice.js` and GST reconciliation in `lib/reports.js`.
- Edit browser assets in `public/index.html`, `public/css/style.css`, and `public/js/app.js`.
- See `docs/architecture.svg` for the order flow. Shop settings, GST slabs, and coupon definitions live in `config.js`.

## Local Development

Run commands from the project root. The app has no build step.

- Use Node 22 or newer and `npm ci` to install the locked Express dependencies.
- `npm start` runs `node server.js`. Open `http://localhost:3000` unless you set `PORT`.
- `npm test` runs the Node test suite, including HTTP tests with a disposable database.

Set `SHOPLEDGER_DB` to a disposable copy of the JSON database for manual checks. Run a single server per database.

## Coding Style

Match the existing JavaScript style. Use two spaces, single quotes, semicolons, and camelCase names such as `computeInvoiceFigures`. Use CommonJS exports in server modules and lowercase filenames such as `inventory.js`. No formatter or linter is configured.

## Testing Guidelines

Use Node’s built-in `node:test` and `node:assert/strict`. Name files `test/<module>.test.js` and run them with `node --test`. Keep fixtures isolated from the workshop database.

Capture current behavior before editing. Add a regression test that fails before the fix. For invoice changes, compare both GST and total against saved orders. Cover mixed slabs, flat discounts, and percentage caps. Order #1002 should show ₹45.90 GST and ₹963.90 total.

## Commits and Pull Requests

Use short imperative subjects such as `Apply coupon caps to invoice totals`. Link the ticket, describe the before-and-after behavior, list test results, and include a screenshot for visible changes. Exclude customer data and credentials from examples.
