# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a small Node.js/Express POS, inventory, Khata ledger, and GST invoicing app. `server.js` wires the app and serves `public/` (HTML, browser JavaScript, and CSS). `routes/` defines API endpoints; `lib/` contains pricing, tax, coupons, inventory, order, ledger, reporting, invoice, date, and storage logic. `config.js` holds shop and business rules. `data/db.json` is the local persistent store; `docs/architecture.svg` diagrams the current architecture. There is no test directory or test suite in the repository.

## Build, Test, and Development Commands

- `npm start` runs `node server.js` and starts the local server (default port 3000; `PORT` can override it).
- `npm test` is currently a placeholder that prints “no test specified” and exits with failure; do not treat it as a working test suite.
- Dependencies are declared in `package.json` (`express`, `body-parser`). Install them with `npm install` when setting up a development environment. No build, lint, or formatting scripts are configured.

## Coding Style & Naming Conventions

Follow the existing CommonJS style (`require`, `module.exports`), two-space indentation, single-quoted strings, and semicolons. Use lowercase file names such as `routes/orders.js`; route modules export Express routers, while library modules expose focused functions through `exports`. Keep pricing, tax, and persistence logic in `lib/` rather than duplicating it in route handlers. No formatter or linter is configured, so match nearby code.

## Testing Guidelines

No framework, test files, or coverage requirements are present. For a change, manually exercise the affected route or UI flow in a development environment and describe what you checked in the pull request. Add automated tests when introducing a test framework, and document its command and conventions first.

## Commit & Pull Request Guidelines

Recent history uses short, lowercase, descriptive summaries (for example, `invoice page for accountant` and `support hsn gst slabs and coupon maxDiscount caps`); follow that style and state the behavior changed. Pull requests should summarize the change, list verification performed, link related issues when available, and include screenshots for visible UI changes. Call out any changes to business rules or stored data shape.

## Data & Configuration Safety

`data/db.json` is application data, not disposable test output. Avoid committing real customer or transaction details, and preserve existing records when changing the store format. Keep shop-specific values and coupon/tax rules in `config.js`; do not add secrets or credentials to source control.
