# Repository Guidelines

## Project Structure

ShopLedger is a Node.js and Express point-of-sale app. `server.js` serves the browser UI, mounts the routers in `routes/` under `/api`, and handles `GET /orders/:id/invoice` directly.

Keep HTTP handling in `routes/` and business rules in `lib/`. Checkout uses `lib/pricing.js`, `lib/coupons.js`, and `lib/tax.js`. Printable invoices calculate figures separately in `lib/invoice.js`. See `lib/reports.js` for GST reconciliation.

Edit the browser UI in `public/index.html`, `public/js/app.js`, and `public/css/style.css`. Shop settings, GST slabs, and coupon definitions live in `config.js`.

## Local Development

- `npm install` installs the dependencies listed in `package.json`.
- `npm start` runs `node server.js`. Open `http://localhost:3000` unless you set `PORT`.
- `npm test` runs a placeholder that exits with code 1. No build step, linter, or formatter is configured.

## Coding Style

Match the surrounding JavaScript. Use two-space indentation, single quotes, semicolons, and CommonJS `require` and `exports`. Use lowercase module filenames such as `inventory.js` and camelCase functions such as `getSellableStock`. Keep request and response field names consistent with `public/js/app.js`.

## Testing and Data Safety

There is no automated test suite, test naming convention, or coverage threshold. Use a disposable working copy with sample data for manual checks. `lib/store.js` rewrites all of `data/db.json` on each save. Keep customer records and local transaction changes out of commits.

- For billing changes, compare cart preview, saved order, printed invoice, and GST reconciliation. Include mixed GST slabs and a coupon that reaches its cap.
- For Khata or inventory changes, record stock and balances before a sale. Check the changes after checkout, cancellation, and a separate repayment.

## Commits and Pull Requests

Follow the short, lowercase subjects in Git history, such as `invoice page for accountant`. Keep each commit focused. In the pull request, summarize the behavior change, link any related issue, and list manual checks and results. Include screenshots for UI changes and before-and-after amounts for billing fixes.
