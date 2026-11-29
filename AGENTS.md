# Repository Guidelines

## Project Structure

- `server.js` starts Express, serves `public/`, mounts the API, and handles printable invoices. `config.js` holds shop details and defaults for GST, coupons, and inventory.
- `routes/` handles HTTP requests. `lib/` contains order, stock, pricing, tax, Khata, invoice, reporting, and persistence logic.
- `public/index.html`, `public/css/style.css`, and `public/js/app.js` form the browser UI. `data/db.json` is the writable datastore for products, orders, customers, settlements, and audit records.

## Local Development

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `node server.js`. Open `http://localhost:3000`, or set `PORT` to use another port.
- `npm test` is a placeholder that exits with an error. There is no build script, configured test framework, coverage threshold, linter, or formatter.

## Coding Style

Use two-space indentation, single quotes, and semicolons. Match the existing CommonJS modules (`require`, `exports`) and use camelCase for JavaScript functions and variables, such as `getSellableStock()`. Keep HTTP handling in `routes/` and reusable business rules in `lib/`. When changing order or inventory code, check stored records for compatibility. Order lines carry `id` and `qty`, while products carry `stock` and `reserved`.

## Verification

Run manual checks against a disposable copy of the datastore because checkout, cancellation, and settlements write to `data/db.json`. For order changes, check the API response and saved order, stock, and Khata balances. For pricing changes, compare the checkout total, printable invoice, and GST reconciliation report. Record the scenarios and results in the pull request.

## Commits and Pull Requests

Follow the history's short, lowercase subjects, such as `express routes for products and orders`. In the pull request, summarize the change and its impact, link the issue or ticket when available, and include screenshots for visible UI changes. Call out any changes to persisted data or configuration.
