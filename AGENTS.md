# Repository Guidelines

## Project Structure

- `server.js` is the Express entry point. It serves `public/`, mounts the API routers, and exposes the printable invoice route.
- `routes/` handles HTTP requests for products, orders, customers, and reports. `lib/` holds pricing, GST, coupons, inventory, Khata, invoices, and JSON persistence.
- `public/index.html`, `public/css/style.css`, and `public/js/app.js` make up the browser UI. `config.js` holds shop settings and business rules. `data/db.json` holds application state. See [the architecture diagram](docs/architecture.svg) for the order flow.

## Local Development

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `node server.js`. Open `http://localhost:3000`, or use the port set in `PORT`.
- `node --check lib/pricing.js` checks JavaScript syntax without starting the app. Run it for each changed JavaScript file.
- `npm test` currently exits with a placeholder error. There is no build step, configured test framework, coverage threshold, linter, or formatter.

## Coding Style

Use two-space indentation, single quotes, and semicolons in JavaScript. Follow the existing CommonJS style with `require` and `exports`. Use camelCase for functions such as `computeTotals` and lowercase filenames such as `pricing.js`. Keep HTTP handling in `routes/` and reusable calculations in `lib/`.

## Testing and Data

Use a disposable copy of `data/db.json` for manual tests that place or cancel orders or record settlements. Check the HTTP response, then inspect the saved order, stock, and Khata balance as applicable. For pricing changes, compare cart preview, saved totals, and the printable invoice with mixed GST slabs, a capped coupon, and rounding boundaries. Handle customer records and export credentials as sensitive data.

## Commits and Pull Requests

Git history is unavailable in this copy. Use short, imperative commit subjects such as `Align invoice totals with checkout`. In pull requests, explain the behavior change, link the issue if available, and list the checks you ran. Include screenshots for visible POS or invoice changes and describe any effect on stored orders or balances.

