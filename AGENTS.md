# Repository Guidelines

## Project Structure

- `server.js` serves the browser UI, mounts the Express routers under `/api`, and handles `GET /orders/:id/invoice` directly.
- `routes/` contains request handlers for products, orders, customers, and reports. Keep HTTP validation and response handling here.
- `lib/` contains business logic and JSON storage. Start with `pricing.js`, `tax.js`, and `coupons.js` for checkout calculations. Printable invoices use a separate calculation in `invoice.js`.
- `public/index.html`, `public/js/app.js`, and `public/css/style.css` make up the browser UI. See `docs/architecture.svg` for the order flow.
- `config.js` defines shop details, GST slabs, coupon rules, and inventory settings. `lib/store.js` reads and rewrites `data/db.json`.

## Local Development

- `npm install` installs Express and body-parser.
- `npm start` runs `node server.js`. Open `http://localhost:3000` or set `PORT` to override the default.
- `npm test` runs a placeholder that always exits with an error.

Static assets need no build step. Use a disposable working copy for manual tests because orders, cancellations, and settlements modify the database file.

## Coding Style

Follow the existing JavaScript style. Use two spaces, single quotes, semicolons, and CommonJS `require` and `exports`. Use lowercase module filenames and camelCase functions such as `computeTotals` and `chargeOrderToKhata`. No formatter or linter is configured.

## Testing Guidelines

There is no test directory, automated framework, coverage threshold, or established test naming convention. Record manual checks and expected results in the pull request.

For billing changes, compare the cart preview, saved order, printable invoice, and GST reconciliation report. Include mixed HSN slabs, a capped percentage coupon, and a flat discount. Check tax and total separately. For Khata changes, verify stock and customer balances before and after cancellation.

## Commits and Pull Requests

Recent commits use short, lowercase descriptions such as `invoice page for accountant`. Keep each commit focused. In the pull request, explain the behavior change, link any related issue, and include screenshots for UI changes or before-and-after amounts for billing changes. Exclude test transactions and customer details.
