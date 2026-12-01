# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a Node/Express POS, Khata ledger, and GST invoicing app. `server.js` creates the Express app and mounts API routers. Put HTTP handling in `routes/` (`orders.js`, `products.js`, `customers.js`, and `reports.js`), and keep reusable business logic in `lib/` (pricing, tax, inventory, ledger, invoices, persistence, and reports).

The browser client is static: `public/index.html`, `public/js/app.js`, and `public/css/style.css`. `config.js` contains shop metadata, GST slabs, and coupon definitions. `data/db.json` is the file-backed datastore; treat it as business data, not a fixture. Architecture documentation belongs in `docs/`.

## Build, Test, and Development Commands

- `npm start` starts the application with `node server.js` on `PORT` or port 3000.
- `npm test` currently exits with an error because no test suite is configured; do not present it as a passing verification step.

There is no build step, linter, formatter, or test framework configured. Avoid adding tooling unless the change explicitly calls for it.

## Coding Style & Naming Conventions

Follow the existing ES5-style CommonJS code: `var`, `require(...)`, `module.exports`, named `function` callbacks, two-space indentation, semicolons, and single-quoted strings. Use camelCase for variables and functions, plural route filenames, and descriptive helper names such as `computeTotals` or `chargeOrderToKhata`.

Keep routes thin: resolve and validate request data in `routes/`, then place calculations and mutations in the appropriate `lib/` module. Reuse `lib/pricing.js` and `lib/tax.js` for money and GST calculations; do not create a second calculation path for a UI or invoice.

## Testing Guidelines

No automated tests exist. For a behavior change, add focused coverage only when introducing a test setup is in scope; otherwise document manual checks, including a normal order, a coupon, an HSN-specific GST item, Khata credit, and cancellation. Preserve two-decimal money rounding and verify both stored order totals and printable invoice output.

## Commit & Pull Request Guidelines

Recent commits use concise, lower-case, descriptive subjects without conventional-commit prefixes, for example `support hsn gst slabs and coupon maxDiscount caps`. Keep commits narrowly scoped. PRs should explain the user-visible behavior, identify affected routes and `lib/` modules, include manual verification results, and attach screenshots for `public/` or invoice-layout changes.

## Data & Security

Never commit real customer data or secrets. Avoid logging payment/customer details, preserve JSON compatibility in `data/db.json`, and treat changes to `config.js` coupons, GST slabs, or the admin export behavior as security-sensitive.
