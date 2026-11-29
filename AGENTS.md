# Repository Guidelines

## Project Structure & Module Organization

This is a small Node.js/Express point-of-sale, inventory, invoicing, and Khata ledger app. `server.js` wires the app and serves `public/` (HTML, browser JavaScript, and CSS). API handlers live in `routes/`; business logic is in `lib/` (orders, inventory, pricing, tax, coupons, ledger, reports, invoices, dates, and JSON storage). `config.js` contains shop settings and defaults. `data/db.json` is the local data store. `docs/architecture.svg` maps the application and order flow. There is no separate test directory.

## Build, Test, and Development Commands

- `npm start` runs `node server.js` and serves the app on port 3000 by default; set `PORT` to override it.
- `npm test` is currently a placeholder that exits with an error. No build, lint, or test framework is configured.

Do not assume a successful `npm test` indicates coverage. When changing behavior, manually review affected route and library paths; add automated tests only alongside a suitable test setup.

## Coding Style & Naming Conventions

Follow the existing CommonJS JavaScript style: single quotes, semicolons, two-space indentation, and `var` declarations. Use camelCase for functions and variables, and descriptive filenames such as `inventory.js` or `gst-reconciliation`. Keep HTTP request handling in `routes/` and reusable domain logic in `lib/`. No formatter or linter is configured, so match nearby code.

## Testing Guidelines

There are no established test files, runner, or coverage requirements. If introducing tests, use clear names describing behavior (for example, `orders-cancel`), document the runner command, and cover stock and ledger side effects as well as response codes. Do not claim tests passed unless a working test runner exists and was run.

## Commit & Pull Request Guidelines

Recent commits use short, lowercase, descriptive summaries, often naming the feature (for example, `customer khata credit ledger and order cancellation`). Follow that style. PRs should explain user-visible behavior and affected routes or libraries, note data-format changes, link related issues when available, and include screenshots for UI changes. State what validation was performed and any known limitations.

## Security & Data Handling

`data/db.json` is application data, not a fixture to reset casually. Preserve existing records and avoid committing real customer data or credentials. Configuration currently includes an admin key; do not add or expose secrets in source, URLs, or logs. JSON storage is local-file based, so document any changes to its schema and handle writes carefully.
