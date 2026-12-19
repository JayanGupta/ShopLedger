# Repository Guidelines

## Project Structure & Module Organization

This is a small Node.js/Express POS, Khata credit ledger, and GST invoicing application. `server.js` wires the Express app and API routers; `config.js` contains shop, tax, coupon, and inventory settings. `routes/` handles HTTP requests, while `lib/` holds business logic (`pricing.js`, `tax.js`, `inventory.js`, `ledger.js`, `orders.js`, `invoice.js`, `reports.js`, `coupons.js`, `dates.js`, and `store.js`). The browser interface and assets live in `public/`; `data/db.json` is the local JSON database. No test directory or test framework is configured yet.

## Build, Test, and Development Commands

- `npm start` runs the Express server (`node server.js`); open the local app at the configured port (default 3000).
- `npm test` currently fails intentionally with “Error: no test specified”; do not treat it as a passing test suite.
- Dependencies are declared in `package.json` (Express and body-parser). Do not add packages without a clear need and an updated test plan.

## Coding Style & Naming Conventions

Follow the existing CommonJS style (`require`/`module.exports`) and four-space indentation. Use lowercase filenames for modules and routes (for example, `lib/pricing.js`); use descriptive camelCase function and variable names. Keep route handlers focused on request validation and orchestration; put reusable business rules in `lib/`. Preserve the app’s established JSON response shapes and round monetary values consistently to two decimal places.

## Testing Guidelines

There are no configured tests or coverage requirements. Before changing business logic, add focused regression coverage for the affected behavior, especially checkout versus invoice totals, GST slabs and coupon caps, stock boundaries/cancellation, and Khata charges/settlements. Prefer deterministic tests of `lib/` functions with isolated in-memory data. Run the project’s test command after a test framework is introduced and document any setup changes.

## Commit & Pull Request Guidelines

Recent history uses short, imperative or descriptive lowercase subjects (for example, `support hsn gst slabs and coupon maxDiscount caps`). Keep commits focused and similarly concise. A pull request should explain the user-visible behavior and risk, link the relevant issue, describe tests run (or state why none exist), and include screenshots for browser UI changes. Avoid committing local database changes unless they are intentional and reviewed.

## Security & Data Handling

Treat `data/db.json` as mutable business data: use test fixtures or copies for experiments, and review its diff before proposing a change. Do not expose or reuse the hard-coded admin key in `config.js`; secrets should be supplied through environment configuration when this is addressed.
