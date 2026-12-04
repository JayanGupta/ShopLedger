# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a small Node.js/Express POS application:

- `server.js` creates the Express app and mounts the API routers.
- `routes/` contains endpoint handlers for products, orders, customers, and reports.
- `lib/` contains business logic: persistence (`store.js`), pricing and GST (`pricing.js`, `tax.js`), coupons, inventory, orders, Khata ledger, reports, invoices, and dates.
- `public/` contains the browser UI (`index.html`, `js/app.js`, and `css/style.css`).
- `data/db.json` is the local JSON data store. Treat it as application data, not source code.
- `docs/` contains repository documentation and diagrams.

Tests live in `test/` and use Node's built-in test runner; they do not read or write `data/db.json`.

## Build, Test, and Development Commands

Install dependencies with `npm install` and start the server with `npm start`; the app listens on port 3000 unless `PORT` is set.

Run `npm test` to execute the configured test command. It is currently a placeholder that exits with an error, so do not treat it as a passing test suite. No build or lint command is defined in `package.json`.

## Coding Style & Naming Conventions

Use the existing CommonJS JavaScript style: two-space indentation, semicolons, single-quoted strings, and `camelCase` function and variable names. Keep route handlers thin and put reusable business rules in `lib/`. Name API route files by resource (`orders.js`, `customers.js`) and exported functions by actions (`computeTotals`, `chargeOrderToKhata`). Preserve the existing plain HTML/CSS/JavaScript approach in `public/`.

## Testing Guidelines

No framework, fixtures, coverage target, or test naming convention is configured. When adding tests, keep them outside production modules (for example, `test/pricing.test.js`) and document the chosen runner in `package.json`. At minimum, cover checkout totals, GST slab selection, coupon limits, inventory changes, Khata limits, cancellation, and invoice reconciliation.

## Commit & Pull Request Guidelines

No Git history is available in this checkout, so repository-specific commit conventions cannot be verified. Use short imperative subjects such as `Fix HSN tax calculation`, and keep unrelated changes separate. Pull requests should explain the behavior change, identify affected routes/modules, include test results, note any `data/db.json` migration or data-handling impact, and include screenshots for UI or invoice changes.

## Security & Configuration Tips

Do not commit real customer data, secrets, or production admin keys. Review changes to `config.js` and `data/db.json` carefully. The app writes the entire JSON store synchronously, so avoid concurrent manual edits while the server is running and make a backup before data migrations.
