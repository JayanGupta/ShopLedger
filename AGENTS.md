# Repository Guidelines

## Project Structure

ShopLedger is a Node.js and Express point-of-sale app. `server.js` serves `public/`, mounts the four routers in `routes/` under `/api`, and handles printable invoices directly. Keep HTTP handling in the routers and business rules in `lib/`.

The browser uses `public/index.html`, `public/js/app.js`, and `public/css/style.css`. See `docs/architecture.svg` for the order flow. Shop settings, GST slabs, and coupons live in `config.js`. Only `lib/store.js` should read or write `data/db.json` in application code.

## Development Commands

Run commands from the repository root. No build step is required.

- `npm ci` installs the locked dependencies and replaces any existing `node_modules/`.
- `npm start` runs `node server.js` on port 3000 by default. Use `PORT=3100 npm start` to change it.
- `npm test` currently prints a placeholder error and exits with status 1.

## Coding Style

Follow the existing CommonJS style with `require()`, named exports, two-space indentation, single quotes, and semicolons. Use lowercase module filenames and camelCase function names such as `computeTotals`. No formatter or linter is configured.

## Testing and Data Safety

No test framework, coverage threshold, or test naming convention is configured. For new tests, prefer Node’s built-in test runner and names such as `test/pricing.test.js`. Run them with `node --test`.

Use in-memory fixtures for library tests. For manual checkout tests, use a disposable project copy with synthetic data. Orders, cancellations, and settlements rewrite the entire JSON database.

For billing changes, compare the preview, saved order, and printable invoice. Check mixed GST slabs, capped coupons, and rounding. Verify both GST and the final total because checkout and invoices calculate them separately.

## Commits and Pull Requests

This snapshot has no Git history to establish a commit convention. Use short imperative subjects such as `Fix invoice GST for mixed slabs`. Link the relevant issue, describe the behavior change, and list verification steps. Include before-and-after amounts for billing fixes or screenshots for UI changes. Exclude customer records and credentials.
