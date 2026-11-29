# Repository Guidelines

## Project Structure

- `server.js` serves the browser UI, mounts Express routers under `/api`, and handles printable invoices. `config.js` holds shop settings, GST rates, and coupon rules.
- `routes/` handles HTTP requests for products, orders, customers, and reports. `lib/` contains pricing, inventory, Khata, invoice, reporting, and persistence logic.
- `public/` contains the HTML, CSS, and browser JavaScript. `data/db.json` is the tracked JSON database and is updated by order and settlement requests. See `docs/architecture.svg` for the order flow.

## Local Development

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `node server.js`. Open `http://localhost:3000` unless you set `PORT`.
- `npm test` is a placeholder that exits with an error. The manifest defines no build or lint script.

## Coding Style

Use two-space indentation, single quotes, and semicolons in JavaScript. Follow the CommonJS module style in `routes/` and `lib/`, and use camelCase for functions such as `computeTotals`. Keep HTTP handling in routers and business rules in libraries. The repository has no configured formatter or linter.

## Testing Changes

There is no test directory, configured test framework, coverage target, or test naming convention. Verify affected behavior manually and record the scenarios you checked. For pricing changes, compare the cart preview, saved order, and printable invoice using mixed HSN rates and a capped coupon. For inventory or Khata changes, check stock and customer balances after both placement and cancellation. Use disposable local data for write-path checks.

## Commits and Pull Requests

Recent commits use short, lowercase summaries such as `express routes for products and orders`. In a pull request, describe the behavior change and how you verified it. Link the related issue when available, include screenshots for visible UI changes, and call out effects on existing orders, invoices, or balances.
