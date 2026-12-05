# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a Node.js and Express POS, inventory, Khata ledger, and GST invoicing app. `server.js` creates the app and mounts the routers. `routes/` contains HTTP handlers; `lib/` contains business logic for orders, inventory, pricing, coupons, tax, ledgers, reports, invoices, dates, and JSON storage. `config.js` holds shop settings and tax/coupon configuration. `data/db.json` is the local application store. The browser UI and assets are in `public/` (`index.html`, `js/`, and `css/`). `docs/` holds project documentation and diagrams. No test directory is currently present.

## Build, Test, and Development Commands

- `npm start` runs `server.js` on port 3000 by default; set `PORT` to override it.
- `npm test` is currently a placeholder that exits with an error; there is no configured test framework or build script.
- Install declared dependencies with `npm install` before running locally. Do not use production data for experiments: the app writes directly to `data/db.json`.

## Coding Style & Naming Conventions

Follow the existing CommonJS style (`require`, `module.exports`) and use four spaces for indentation. Use `camelCase` for functions and variables, descriptive lower-case filenames such as `pricing.js`, and Express route modules in `routes/`. Keep HTTP request/response handling in routes and reusable business rules in `lib/`. There is no formatter or linter configured; match nearby code and keep changes focused.

## Testing Guidelines

There are no checked-in tests, test framework, or coverage requirements. For behavior changes, add focused tests if introducing a test setup, and verify calculations and route behavior with representative data. Avoid changing the checked-in `data/db.json` as part of manual verification; restore any data changes before submitting.

## Commit & Pull Request Guidelines

Git history is unavailable in this checkout, so no repository-specific commit convention could be confirmed. Use short imperative commit subjects, for example `Fix HSN rate in invoice totals`. Pull requests should explain the user-visible change, list affected modules, describe verification performed (or note missing test coverage), and include screenshots for UI changes. Call out changes to persisted data shape or billing calculations clearly.

## Security & Configuration Tips

Do not commit real customer or transaction data, credentials, or production keys. Review `config.js` before deployment: it contains shop-specific settings and a literal admin key. Treat `data/db.json` as sensitive and back it up before any operation that writes to it.
