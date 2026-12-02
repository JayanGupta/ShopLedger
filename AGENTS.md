# Repository Guidelines

## Project Structure & Module Organization

`server.js` creates the Express app, serves `public/`, mounts the API routers, and exposes the printable invoice. `routes/` contains the product, order, customer, and reporting endpoints. Business logic lives in `lib/`; in particular, `pricing.js`, `tax.js`, and `coupons.js` calculate checkout amounts, while `invoice.js` independently calculates printable invoice figures. `config.js` holds shop settings, GST slabs, and coupons. `data/db.json` is the application's JSON data store. Browser HTML, JavaScript, and CSS live under `public/`. There is currently no test directory.

## Build, Test, and Development Commands

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs the app on port 3000 by default; set `PORT` to override it.
- `npm test` currently prints a placeholder error and exits unsuccessfully; it does not run a test suite.

There is no build script or configured lint command. The server reads and writes `data/db.json`, so use a safe copy of the data when developing or manually testing mutations.

## Coding Style & Naming Conventions

Follow the existing JavaScript style: two-space indentation, semicolons, single-quoted strings, CommonJS `require` and `exports`, and camelCase function names. Keep route handlers in `routes/` and reusable calculations or data operations in `lib/`. Match the existing lowercase module filenames, such as `inventory.js`. No formatter or linter is configured.

## Testing Guidelines

No test framework, naming convention, or coverage threshold is configured. For changes, document the checks performed and add focused automated tests when introducing a suitable test setup. Exercise order placement, coupons, mixed GST slabs, Khata billing, cancellation, and invoice reconciliation when those paths are affected. Avoid committing incidental changes to `data/db.json` from manual testing.

## Commit & Pull Request Guidelines

Recent commits use short, lowercase, descriptive subjects, for example `customer khata credit ledger and order cancellation`. Describe the change and its observable effect in the pull request, link relevant issues when available, and report the checks performed. Include screenshots for visible interface or invoice changes.

## Security & Configuration

Treat `data/db.json` as potentially sensitive customer and transaction data. `config.js` currently contains an admin key; avoid adding secrets or real customer data to the repository. Review changes to prices, GST, coupons, and invoice calculations together because checkout and invoice logic are separate.