# Repository Guidelines

## Project Structure & Module Organization

- `server.js` configures Express, serves `public/`, mounts routers under `/api`, and exposes `/orders/:id/invoice`.
- `routes/` contains product, order, customer, and report HTTP handlers. Keep request validation here and reusable business logic in `lib/`.
- `lib/` implements pricing, coupons, GST, inventory, orders, Khata accounting, invoices, reporting, dates, and JSON persistence.
- `public/index.html`, `public/js/app.js`, and `public/css/style.css` implement the browser UI without a frontend build pipeline.
- `config.js` holds shop settings, GST mappings, coupons, and inventory defaults. `data/db.json` stores all business records and ID counters.
- `docs/architecture.svg` maps modules and order placement. No test directory currently exists.

## Build, Test, and Development Commands

- `npm start`: runs `node server.js`; defaults to port 3000.
- `PORT=3001 node server.js`: selects another port through the supported environment variable.
- `npm test`: currently prints “Error: no test specified” and exits unsuccessfully; it is not a working test suite.

There are no build, lint, or formatting scripts. Do not install dependencies or start the server during a read-only review.

## Coding Style & Naming Conventions

Match the existing two-space indentation, semicolons, single-quoted JavaScript strings, CommonJS `require`/`exports`, and `var` declarations. Use camelCase for functions and variables and lowercase module filenames. Keep unrelated style changes out of functional patches.

## Testing Guidelines

No testing framework, coverage threshold, or test naming convention is configured. For new regression tests, use descriptive names such as `test/pricing.test.js` and document the runner introduced.

Cover mixed GST slabs, coupon minimums/caps, rounding, invalid quantities, stock boundaries, cancellation, and numeric Khata settlements when changing those behaviors. Compare checkout totals with printable invoice figures; they currently use separate calculations. Use a disposable repository copy for write-path checks because transactions overwrite `data/db.json`.

## Commit & Pull Request Guidelines

History uses short, lowercase descriptive subjects, such as `support hsn gst slabs and coupon maxDiscount caps`; follow that style without assuming a mandatory prefix.

PRs should explain the problem, resulting behavior, affected modules, linked issue when available, and validation performed. Include screenshots for UI changes and before/after amounts for billing changes. Identify untested paths explicitly.

## Security & Data Handling

Do not commit customer data or credentials. Treat the hardcoded admin key as sensitive; export accepts it through a query parameter. Preserve unrelated records and counters, and avoid incidental database edits. Storage overwrites are synchronous and non-atomic, and most routes have no application-level authentication.
