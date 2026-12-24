# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a CommonJS Node/Express application. `server.js` serves `public/` and mounts the API routers in `routes/` for products, orders, customers, and reports. Domain logic lives in `lib/`: pricing and tax, invoices, inventory, orders, Khata ledger, dates, reports, and JSON storage. `config.js` holds shop settings, GST slabs, coupons, and the admin key. `data/db.json` contains mutable application data. `docs/` contains architecture documentation.

## Development Commands

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `node server.js`; the default port is 3000 and can be changed with `PORT`.
- `npm test` is a placeholder that deliberately exits with an error. No build or lint script is configured.

Use an isolated copy of `data/db.json` when exercising endpoints that create orders, cancel orders, or record settlements: the server rewrites that file.

## Coding Style & Naming

Follow the surrounding JavaScript: two-space indentation, semicolons, single-quoted strings, CommonJS `require`/`exports`, and camelCase functions. Keep HTTP handling in `routes/` and reusable business logic in `lib/`. Name modules for their domain, such as `ledger.js` or `inventory.js`. No formatter or linter is configured; keep changes consistent with nearby code.

## Testing Guidelines

There is no committed test suite or coverage threshold. Add focused tests for changed behavior; Node's built-in `node:test` and `node:assert` are suitable without extra dependencies. For example, place tests in `test/orders.test.js` and run `node --test`. Use in-memory fixtures or an isolated database copy rather than modifying repository data. Check date boundaries, monetary rounding, stock changes, and credit balances where relevant. Report any validation you could not perform.

## Commits & Pull Requests

Recent commits use short, lowercase, descriptive subjects, such as `invoice page for accountant`; follow that style and describe the change clearly. For pull requests, explain the problem and behavior change, link the relevant issue if available, and list verification performed. Include screenshots for visible UI changes and call out data or configuration impacts.

## Security & Agent Guidance

Do not commit real customer data or new secrets. Treat the existing hard-coded admin key as sensitive configuration, not a production authentication design. Preserve unrelated work and inspect checkout, invoice, and reporting paths together when changing money calculations. Communicate findings directly and challenge unsupported assumptions.
