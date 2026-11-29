# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a Node/Express POS, Khata credit ledger, and GST invoicing app.

- `server.js` configures Express, static assets, `/api` routers, and printable invoices.
- `routes/` contains product, order, customer, and report HTTP handlers.
- `lib/` contains business logic: inventory, orders, pricing, tax, coupons, invoices, ledger, reports, dates, and storage.
- `public/` contains `index.html`, `js/app.js`, and `css/style.css`; there is no frontend build pipeline.
- `config.js` holds shop details, GST slabs, coupons, and server settings.
- `data/db.json` stores business records and ID counters. See `docs/architecture.svg` for the module map.

## Build, Test, and Development Commands

- `npm install`: install dependencies when dependency installation is authorized.
- `npm start`: run `node server.js`; the default port is 3000.
- `PORT=3001 npm start`: select another port.
- `npm test`: currently prints “Error: no test specified” and exits unsuccessfully.

There are no build, lint, or formatting scripts. Do not run installation commands or start the server during explicitly read-only tasks.

## Coding Style & Naming Conventions

Follow existing JavaScript conventions: two-space indentation, semicolons, single-quoted strings, CommonJS `require`/exports, and predominantly `var` declarations. Use camelCase for functions and variables and lowercase module filenames such as `inventory.js`. Keep HTTP handling in `routes/` and reusable business logic in `lib/`. Avoid unrelated style rewrites.

## Testing Guidelines

No testing framework, test directory, coverage threshold, or test naming convention is configured. For behavior changes, document reproducible inputs and expected results. Prioritize stock boundaries, duplicate product lines, cancellation, Khata settlements, and invoice/ledger agreement. Use isolated fixture data; mutating API calls rewrite `data/db.json`.

## Commit & Pull Request Guidelines

History uses short, descriptive subjects such as `customer khata credit ledger and order cancellation`; no Conventional Commits pattern is evident. Keep commits focused. Include the problem, behavior change, validation performed, and any data impact in PR descriptions. Link relevant tickets and attach screenshots for UI changes.

## Data & Configuration Precautions

Storage rewrites the entire JSON file synchronously. Preserve business data and never commit incidental local transactions. Order lines identify products with `id`; inventory release currently expects `productId` and reduces `reserved` rather than restoring `stock`. Treat this as a known mismatch, not a contract to reproduce. Check both `pricing.js` and `invoice.js` when changing totals. Keep credentials out of commits; the existing hard-coded admin key needs separate remediation.
