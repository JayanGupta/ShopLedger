# Repository Guidelines

## Project Structure & Module Organization

- `server.js` starts Express, mounts the API routers under `/api`, and serves the printable invoice endpoint.
- `routes/` contains HTTP handlers for products, orders, customers, and reports. Keep business calculations in `lib/`.
- `lib/` contains pricing, GST, coupons, invoices, inventory, Khata, orders, reports, dates, and persistence.
- `public/` contains HTML, browser JavaScript, and CSS.
- `config.js` defines shop settings, GST slabs, coupons, and inventory defaults. `data/db.json` is the persistent database.
- `test/` contains invoice, order/ledger, and inventory suites (`invoice.test.js`, `orders-ledger.test.js`, `inventory.test.js`).
- See `docs/architecture.svg` for the architecture and order placement flow.

## Build, Test & Development Commands

- `npm install` installs the Express and body-parser dependencies.
- `npm start` or `node server.js` starts the application at http://localhost:3000. Set `PORT` to override the default.
- `node --test` runs all tests. Target a suite with, for example, `node --test test/inventory.test.js`.
- `node --check lib/pricing.js` checks JavaScript syntax.

There is no build or lint script. The `npm test` script is a placeholder that exits with an error.

## Coding Style & Naming Conventions

Use two-space indentation, semicolons, single-quoted JavaScript strings, and descriptive camelCase identifiers. Follow CommonJS `require()` and `exports` conventions. Name modules by responsibility. Keep CSS class names kebab-case. No formatter or linter is configured.

## Testing Guidelines

Use `node:test` and `node:assert/strict`. Cover GST slabs, coupon caps, invoice parity, date filters, settlements, last-unit purchases, duplicate quantities, and cancellation restoration. Use in-memory fixtures and keep `data/db.json` untouched. No coverage threshold is configured.

## Commit & Pull Request Guidelines

Git history is unavailable in this checkout. Use short, imperative commit messages, such as `Fix invoice GST calculation`. Describe the problem, implementation, and verification in pull requests. Link relevant issues and include screenshots for visible UI or invoice changes.

## Data & Billing Integrity

- Preserve orders and customer balances. Route persistence through `lib/store.js` and validate API inputs.
- Reuse `pricing.computeTotals()` in invoice rendering for HSN-specific GST, pre-tax capped coupons, rounding, and checkout parity.
- Use `dates.normalizeDateKey()` to compare `YYYY-MM-DD` keys. Order history sorts newest first with inclusive date filters.
- `ledger.recordSettlement()` accepts finite, positive numeric amounts or numeric strings and rejects invalid payments before updating balances.
- `inventory.check()` validates cumulative quantities per product, permitting purchases up to sellable stock. `inventory.release()` restores physical stock while preserving reservations. `orders.cancel()` rejects repeat cancellations.
- Avoid committing real credentials or customer data.
