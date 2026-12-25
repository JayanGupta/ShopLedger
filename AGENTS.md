# Repository Guidelines

## Project Structure

ShopLedger is a Node.js and Express point-of-sale app. `server.js` serves `public/`, mounts the routers in `routes/` under `/api`, and handles `GET /orders/:id/invoice` directly. Keep request validation and HTTP responses in routers and business rules in `lib/`.

The browser uses `public/index.html`, `public/js/app.js`, and `public/css/style.css`. See `docs/architecture.svg` for the order flow. Shop settings, GST slabs, and coupons live in `config.js`.

## Local Development

Run these commands from the directory containing `package.json`. In Windows PowerShell, use `npm.cmd` if script execution blocks `npm`.

- `npm install` installs Express and body-parser.
- `npm start` runs `node server.js`. Open `http://localhost:3000` unless you set `PORT`.
- `npm test` runs a placeholder that exits with an error.

There is no build step. Express serves browser assets directly.

## Coding Style

Match the existing JavaScript style. Use two-space indentation, single quotes, semicolons, and camelCase names such as `computeTotals`. Use lowercase module filenames and CommonJS `require` and `exports` on the server. No formatter or linter is configured.

## Testing and Data Safety

Use a disposable working copy with synthetic records. `lib/store.js` rewrites all of `data/db.json` when orders, cancellations, or settlements are saved. Keep customer details, credentials, and local transaction changes out of commits and screenshots.

There is no automated suite, test naming convention, or coverage threshold. Document manual checks and expected results in your pull request.

- For billing changes, compare cart preview, saved order, printable invoice, and GST reconciliation. Check mixed 5%, 12%, and 18% slabs, coupon minimums, and discount caps.
- For Khata changes, verify balances before and after a sale, settlement, and cancellation. Check physical stock after cancellation.

## Commits and Pull Requests

Git history is unavailable in this checkout. Use short imperative subjects such as `Align invoice GST with checkout`. Link the relevant issue, summarize the behavior change, and list checks performed. Include redacted screenshots for UI changes or before-and-after figures for billing changes.
