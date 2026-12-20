# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a small Node/Express POS, GST invoicing, inventory, and Khata ledger app.

- `server.js` configures Express, serves `public/`, mounts API routers, and serves printable invoices.
- `routes/` contains HTTP routers: `products.js`, `orders.js`, `customers.js`, and `reports.js`.
- `lib/` contains domain logic for storage, orders, inventory, ledger, pricing, taxes, coupons, invoices, reports, and dates.
- `config.js` contains shop settings, GST slabs, coupon definitions, and runtime configuration.
- `data/db.json` is the application’s JSON datastore; treat it as persistent user data.
- `public/` contains the browser UI (`index.html`, `js/app.js`, and `css/style.css`).
- `docs/` contains architecture documentation such as `docs/architecture.svg`.

## Build, Test, and Development Commands

Run commands from the repository root:

```bash
npm install       # Install dependencies
npm start         # Start the server on PORT or http://localhost:3000
npm test          # Currently exits with “no test specified”
```

There is no build step or configured test framework. Do not start the server or modify `data/db.json` during read-only investigation.

## Coding Style & Naming Conventions

Use the existing CommonJS JavaScript style: two-space indentation, semicolons, single-quoted strings, and `var` declarations for consistency with the codebase. Name route files and domain modules in lowercase (`routes/orders.js`, `lib/pricing.js`); use camelCase for functions and variables (`computeTotals`, `customerId`). Keep business calculations in `lib/`, and keep route handlers focused on request validation, orchestration, and responses.

## Testing Guidelines

No automated tests or coverage requirements are currently configured. When adding tests, document the chosen framework and add a runnable npm script. Prioritize pricing/GST, coupon boundaries, inventory reservation and cancellation, Khata credit limits, and invoice reconciliation.

## Commit & Pull Request Guidelines

Recent history uses short, imperative-style subjects such as `Build ...`, `Add ...`, and `Fix ...`. Follow that pattern, keep commits focused, and mention the affected module. Pull requests should describe behavior changes, include validation commands and results, identify any `data/db.json` impact, and include screenshots for UI or invoice changes.

## Security & Data Handling

Do not commit secrets or expose `data/db.json` in logs or screenshots. Review changes affecting `config.js`, admin export access, synchronous datastore writes, pricing, GST, and invoice totals carefully.
