# Repository Guidelines

## Project Structure & Module Organization

- `server.js` is the Express entry point and mounts the API routers.
- `routes/` contains HTTP handlers for products, orders, customers/Khata, and reports.
- `lib/` contains business logic: inventory, pricing, GST, coupons, orders, ledger, reports, invoices, dates, and JSON persistence.
- `public/` contains the browser UI (`index.html`, `js/app.js`, and `css/style.css`).
- `data/db.json` is the file-backed store for products, customers, orders, settlements, counters, and audit logs.
- `docs/` contains repository architecture documentation. No test directory currently exists.

## Build, Test, and Development Commands

- `npm start` — starts the Express server with `node server.js`.
- `npm test` — currently exits with “Error: no test specified”; there is no configured test suite.

There is no build, lint, or formatting script in `package.json`. Do not start the server or modify `data/db.json` while investigating changes unless explicitly required.

## Coding Style & Naming Conventions

Use the existing CommonJS style, two-space indentation, semicolons, single-quoted strings, and `camelCase` function/variable names. Keep module filenames lowercase, such as `inventory.js` and `pricing.js`. Routes should remain thin: validate request data, call the appropriate `lib/` function, append audit information when needed, and persist through `lib/store.js`.

## Testing Guidelines

No framework, test naming convention, or coverage requirement is configured. For new coverage, use a `test/` directory with `*.test.js` files and update the `npm test` script. Prioritize order placement, GST totals, Khata credit limits, stock deduction, and cancellation/release behavior.

## Commit & Pull Request Guidelines

Recent commits use short, lowercase descriptive subjects, for example `invoice page for accountant` and `support hsn gst slabs and coupon maxDiscount caps`; no formal Conventional Commits pattern is established. Keep commits focused and describe the affected module. Pull requests should explain behavior changes, include test results (or state why tests are unavailable), and include screenshots for UI changes. Call out changes affecting GST, inventory, Khata balances, or `data/db.json`.

## Data and Security Notes

Use server-side product prices and HSN data; never trust client-supplied totals. Changes to inventory must consider `inventory.check`, `reserve`, `release`, and order cancellation together. Treat the hard-coded admin key in `config.js` and the JSON datastore as local-development concerns, not production-safe security or persistence.
