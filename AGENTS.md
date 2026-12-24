# Repository Guidelines

## Project Structure

ShopLedger is a Node.js and Express point-of-sale app. `server.js` serves `public/`, mounts the four routers in `routes/` under `/api`, and handles printable invoices. Keep request validation in the routers and business rules in `lib/`. Shop settings, GST slabs, and coupons live in `config.js`.

Edit the browser interface in `public/index.html`, `public/js/app.js`, and `public/css/style.css`. See `docs/architecture.svg` for the order flow.

## Local Development

Run commands from the directory containing `package.json`.

- `npm install` installs Express and body-parser.
- `npm start` runs `node server.js`. Open `http://localhost:3000` unless you set `PORT`.
- `npm test` is a placeholder that exits with code 1.

There is no build step. Restart the server after changing backend code or configuration.

## Coding Style

Follow the existing JavaScript style. Use two spaces, single quotes, semicolons, and CommonJS `require` and `exports`. Use lowercase filenames such as `pricing.js` and camelCase functions such as `computeTotals`. No formatter or linter is configured.

## Testing and Data Safety

No automated test suite, naming convention, or coverage threshold is configured. Use a disposable project copy with sample data for manual checks. `lib/store.js` rewrites all of `data/db.json` when a sale, cancellation, or settlement is saved.

- For billing changes, compare the cart preview, saved order, and printable invoice at `/orders/:id/invoice`. Check GST and discounts separately, including mixed HSN slabs and capped coupons.
- For Khata changes, verify the balance before and after a credit sale and settlement. Check stock and customer balances after cancellation.
- Keep customer records, test transactions, and administrative keys out of patches and screenshots.

## Commits and Pull Requests

This checkout has no Git history to establish a commit convention. Use short, imperative subjects such as `Fix GST rounding on printable invoices`.

Link the relevant issue, describe the behavior change, and list manual checks and results. Include before-and-after figures for billing changes and screenshots for visible UI changes.
