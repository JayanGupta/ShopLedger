# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a Node/Express POS, Khata credit ledger, and GST invoicing app. `server.js` configures Express, serves `public/`, mounts routers under `/api`, and serves printable invoices. `routes/` contains product, order, customer, and report endpoints. `lib/` contains business logic and JSON persistence. Browser assets live in `public/index.html`, `public/js/app.js`, and `public/css/style.css`. `config.js` holds shop details, tax slabs, coupons, and inventory settings. `data/db.json` stores all application records. See `docs/architecture.svg` for the module map. No test directory currently exists.

## Build, Test, and Development Commands

- `npm ci`: install dependencies from `package-lock.json` when installation is authorized.
- `npm start`: run `node server.js`; the default port is 3000, overridable through `PORT`.
- `npm test`: currently prints “Error: no test specified” and exits with failure.

There is no build, lint, or formatting script. Respect read-only task constraints; do not install dependencies, execute npm, or start the server unless authorized.

## Coding Style & Naming Conventions

Follow existing JavaScript: two-space indentation, semicolons, single-quoted strings, `var`, CommonJS `require()`, and `exports`/`module.exports`. Use camelCase for functions and variables and lowercase module filenames, such as `inventory.js`. Keep HTTP handling in `routes/` and reusable calculations in `lib/`. No formatter or linter is configured.

## Testing Guidelines

No testing framework or coverage threshold is configured. For new tests, use descriptive `*.test.js` names and document the runner and command introduced. Use isolated fixtures instead of modifying `data/db.json`. Prioritize stock boundaries, duplicate cart lines, cancellation, numeric settlement amounts, and invoice-versus-order totals. Report checks actually performed and distinguish manual review from executed tests.

## Commit & Pull Request Guidelines

Recent commits use short, lowercase descriptions, such as `invoice page for accountant`; no formal prefix convention is evident. Keep commits focused. PRs should explain the problem, changed behavior, validation, and any data impact; link relevant tickets and include screenshots for UI changes.

## Data & Accounting Precautions

Persistence overwrites the entire JSON database. Avoid incidental fixture changes. Order lines use `id` and `qty`; products use `stock` and `reserved`. Checkout deducts stock, while cancellation currently looks up `productId` and reduces reserved quantities. Invoice calculations are separate from pricing and tax logic; verify consistency when changing accounting behavior. Keep credentials and real customer data out of contributions.
