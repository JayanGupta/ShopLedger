# Repository Guidelines

## Project Structure & Module Organization

This is a small Node.js/Express application. `server.js` wires the app; `routes/` contains the product, order, customer, and report endpoints; `lib/` holds pricing, tax, coupons, inventory, Khata ledger, invoice, reporting, date, order, and JSON-store logic. `config.js` contains shop and business settings. The browser app and assets are in `public/` (`index.html`, `js/`, `css/`). `data/db.json` is the local application store. `docs/architecture.svg` diagrams the main components and order flow. There is no test directory in the repository.

## Build, Test, and Development Commands

- `npm start` - starts the Express server on the configured port (defaults to 3000).
- `npm test` - currently exits with "no test specified"; no test suite is configured.

There is no separate build, lint, or formatting command configured. For manual development, run `npm start` and open the local server URL printed by the app.

## Coding Style & Naming Conventions

Follow the existing CommonJS style (`require` / `module.exports`) and two-space indentation. Use lower camel case for functions and variables, descriptive filenames in lowercase (for example, `lib/pricing.js`), and Express route handlers grouped by resource in `routes/`. Keep business rules in `lib/` rather than duplicating calculations in route handlers or the UI. No formatter or linter is configured; keep diffs consistent with nearby code.

## Testing Guidelines

No test framework, test files, or coverage target is present. If adding tests, first establish a project test convention and update the `test` script; do not treat the current placeholder as validation. For changes to totals, coupons, GST, Khata, inventory, or cancellation behavior, cover the relevant edge cases and verify checkout and invoice calculations remain consistent.

## Commit & Pull Request Guidelines

Recent history uses short, descriptive, mostly lowercase commit subjects (for example, `support hsn gst slabs and coupon maxDiscount caps`). Follow that style. Pull requests should explain the behavior change, list relevant routes/modules, include manual verification steps, and attach screenshots for visible UI changes. Call out data format or financial calculation changes explicitly.

## Security & Configuration

Do not commit secrets or real customer data. `config.js` currently contains an admin key and shop details; move sensitive deployment values to environment configuration before production use. The app persists state directly in `data/db.json`, so protect and back up that file when handling real records.
