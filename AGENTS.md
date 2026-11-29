# Repository Guidelines

## Project Structure & Module Organization

This is a small Node.js/Express POS, inventory, GST invoicing, and Khata ledger app. `server.js` wires the application; `config.js` holds shop and business settings. HTTP handlers live in `routes/`, reusable business logic in `lib/`, and the browser app and assets in `public/`. `data/db.json` is the JSON-backed database. `docs/architecture.svg` maps the main modules and order flow. There is no project test directory or configured test framework.

## Build, Test, and Development Commands

- `npm install` installs the locked dependencies.
- `npm start` runs `node server.js`; set `PORT` to override the default port 3000.
- `npm test` is currently a placeholder that exits with an error; do not treat it as a passing test suite. There is no build script.

For changes to calculations or routes, manually review the affected flow and describe what validation was performed. Add automated tests when introducing a test framework or expanding test coverage.

## Coding Style & Naming Conventions

Follow the existing CommonJS style (`require`/`module.exports`), two-space indentation, semicolons, and single-quoted strings. Use camelCase for functions and variables; keep route and library filenames lowercase (for example, `routes/orders.js`, `lib/inventory.js`). Keep HTTP parsing in routes and put reusable calculations or domain rules in `lib/`.

## Testing Guidelines

No test framework, test files, lint configuration, or formatter is present. If adding tests, use descriptive names tied to behavior (for example, `orders-cancel-restores-stock`) and document the chosen command in `package.json`. Verify order totals, GST, inventory and Khata behavior when changing those paths.

## Commit & Pull Request Guidelines

Git history was unavailable in this workspace, so no repository-specific commit convention could be confirmed. Use a short imperative subject, such as `Fix order cancellation stock release`. Pull requests should explain user-visible behavior and data impact, link a relevant issue when available, list verification performed, and include screenshots for UI changes.

## Data and Configuration Safety

Keep shop settings and tax/coupon configuration in `config.js`; avoid embedding credentials in source. The app writes operational state directly to `data/db.json`. Preserve a backup before testing changes that write data, and do not commit real customer or transaction data.
