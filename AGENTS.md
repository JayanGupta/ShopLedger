# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a small Node.js/Express POS and Khata ledger. `server.js` configures Express and mounts routers from `routes/`. Business logic lives in `lib/`: pricing and GST (`pricing.js`, `tax.js`, `coupons.js`), orders and stock (`orders.js`, `inventory.js`), customer credit (`ledger.js`), persistence (`store.js`), reporting (`reports.js`), and invoice rendering (`invoice.js`). `config.js` contains shop, tax, and coupon settings. Browser assets are in `public/` (`index.html`, `css/`, `js/`). The JSON data file is `data/db.json`; the architecture diagram is `docs/architecture.svg`. Regression tests are in `test/`.

## Build, Test, and Development Commands

- `npm start` — run the Express app at the configured port (default `3000`).
- `node --test` — run the built-in Node.js test suite in `test/`.
- `npm test` — still runs the package placeholder and exits with “no test specified”; use `node --test` for the repository tests.

There is no build, lint, or formatting script configured. For local development, install the dependencies declared in `package.json`, then run `npm start`.

## Coding Style & Naming Conventions

Match the existing CommonJS style: `require()` imports, `module.exports`/`exports`, semicolons, and two-space indentation. Use lowercase filenames such as `routes/orders.js`; route handlers should stay in `routes/`, with reusable business logic in `lib/`. Keep response shapes and error status codes consistent with nearby handlers. Round monetary calculations deliberately and keep checkout and invoice calculations aligned.

## Testing Guidelines

Tests use Node's built-in `node:test` and `node:assert` modules; no test dependency is needed. Run `node --test`. Keep fixtures in memory and do not read or write the live `data/db.json` from tests. Cover order totals, GST slabs, coupon boundaries, stock checks, Khata credit limits, cancellation, and invoice reconciliation.

## Commit & Pull Request Guidelines

Git history was unavailable in this checkout, so no existing commit convention could be verified. Use concise imperative subjects, for example `Fix invoice GST calculation`. Pull requests should describe behavior changes, list validation performed, link related issues when available, and include screenshots for visible UI changes.

## Security & Data Handling

Do not commit real customer or transaction data. `data/db.json` is rewritten as a whole file by `lib/store.js`, so preserve a backup before manual data changes. Avoid putting secrets in `config.js`; the current admin key is hard-coded and should be replaced with an environment-based secret before deployment.
