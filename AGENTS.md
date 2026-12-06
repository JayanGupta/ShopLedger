# Repository Guidelines

## Project Structure & Module Organization

This is a Node.js/Express point-of-sale, inventory, Khata, and invoicing app. `server.js` mounts the API routers in `routes/` and serves the browser app from `public/`. Business logic is in `lib/` (pricing, tax, coupons, orders, inventory, ledger, invoices, reports, dates, and JSON storage). Shop settings and coupon/GST configuration live in `config.js`; the local dataset is `data/db.json`. Static assets are under `public/js/` and `public/css/`. `docs/architecture.svg` maps the application and order flow. There is currently no test directory.

## Build, Test, and Development Commands

- `npm start` — starts the Express app at the configured `PORT` or `http://localhost:3000`.
- `npm test` — currently a placeholder that exits with “no test specified”; it does not run tests.

There is no separate build, lint, or formatting script in `package.json`. Do not assume generated assets or a test suite exist.

## Coding Style & Naming Conventions

Follow the existing CommonJS JavaScript style: two-space indentation, semicolons, single-quoted strings, and `var` declarations. Use lowercase, descriptive filenames (for example, `routes/orders.js`) and export library functions through `exports.name`. Keep HTTP request handling in routers and reusable business logic in `lib/`. Preserve the existing JSON response and error conventions when changing API behavior. No formatter or linter is configured.

## Testing Guidelines

No testing framework, tests, or coverage requirement is configured. For changes, manually review the affected route and library call path, including validation and persistence through `lib/store.js`. If adding tests, establish a framework and scripts explicitly; do not treat `npm test` as verification until it is updated.

## Commit & Pull Request Guidelines

Recent commits use short, lowercase, imperative-style summaries (for example, `support hsn gst slabs and coupon maxDiscount caps`). Keep commits focused and describe the user-visible or data-flow change. Pull requests should explain behavior changes, list manual checks or tests performed, link relevant issues when available, and include screenshots for browser UI changes.

## Security & Data Handling

Do not commit real customer or transaction data. `data/db.json` is the application’s writable store; changes to its schema should account for existing records. Keep secrets out of source control and avoid exposing the admin export endpoint or customer data beyond trusted environments.
