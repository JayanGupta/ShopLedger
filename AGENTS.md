# Repository Guidelines

## Project Structure

ShopLedger is a Node.js and Express point-of-sale app. `server.js` serves
`public/`, mounts the four routers in `routes/` under `/api`, and handles
printable invoices directly. Keep HTTP handling in `routes/` and business
rules in `lib/`. See `docs/architecture.svg` for the checkout flow.

The browser uses `public/index.html`, `public/js/app.js`, and
`public/css/style.css`. Shop settings, GST rates, and coupons live in
`config.js`. All persistent data goes through `lib/store.js` to `data/db.json`.

## Local Development

Run commands from the repository root.

- `npm install` installs Express and body-parser.
- `npm start` runs `node server.js`. Open `http://localhost:3000`.
- `PORT=3001 npm start` selects a different port on macOS or Linux.
- `npm test` currently prints a placeholder error and exits with status 1.

There is no build step. Refresh the browser after editing static assets.
Restart the server after changing server-side JavaScript.

## Coding Style

Use two-space indentation, single quotes, semicolons, and camelCase names
such as `getSellableStock`. Follow the existing CommonJS style with
`require()`, `exports`, and `module.exports`. Use lowercase filenames such
as `inventory.js`. No formatter or linter is configured.

## Testing and Data Safety

Run `node --test` with Node.js 22, or use `npx --yes node@22 --test`.
Keep tests in `test/*.test.js` using `node:test`, `node:assert`, and in-memory
fixtures. Use a disposable copy with synthetic data for manual checks.
Each write replaces the entire JSON file. Keep customer data, credentials,
and test transactions out of commits.

- For inventory changes, check exact availability, duplicate product lines,
  and cancellation. Compare `stock` and `reserved` before and after each
  operation. Saved lines use `id` and `qty`. Verify that `release()` restores
  physical stock exactly once and preserves reservations.
- For billing changes, compare preview, saved order, and printed invoice
  totals. Check Khata balances after charges, settlements, and cancellations.

## Commits and Pull Requests

Use a short imperative
subject such as `Restore physical stock on cancellation`. Describe the
behaviour change, link the relevant issue, and include manual checks with
expected and observed results. Attach screenshots for UI changes.
