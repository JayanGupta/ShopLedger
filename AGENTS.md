# Repository Guidelines

## Project Structure & Module Organization

`server.js` creates the Express app, serves `public/`, and mounts the routers in `routes/`. Put HTTP request handling in `routes/{products,orders,customers,reports}.js`; put reusable business rules in `lib/`. `config.js` holds shop details, GST slabs, coupon rules, and defaults. `data/db.json` is the file-backed database. The browser UI lives in `public/index.html`, `public/js/app.js`, and `public/css/style.css`. `docs/architecture.svg` maps the modules and order flow. There is currently no test directory.

## Build, Test, and Development Commands

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `node server.js` on `PORT` or port 3000. The app has no build step.
- `npm test` currently exits with an error because its script is a placeholder; it does not run tests.

Do not use the live `data/db.json` for exploratory writes: order placement, cancellation, and settlements persist changes to it.

## Coding Style & Naming Conventions

Follow the existing CommonJS style (`require`, `module.exports`, `exports`), two-space indentation, semicolons, and single-quoted JavaScript strings. Use camelCase for functions and variables, such as `computeTotals` and `getRateForItem`; keep module filenames lowercase and descriptive. Keep routers thin and share calculations through `lib/`. No formatter or linter is configured in this repository.

## Testing Guidelines

There is no test framework or coverage target yet. When changing checkout or invoicing, add focused tests for HSN slabs, coupon minimums and caps, rounding, Khata balances, stock changes, and the saved-order versus printed-invoice totals. Name tests after their behavior, for example `pricing.test.js`, and document how to run any new test command. Until tests exist, inspect affected API responses and invoice output with disposable data.

## Commit & Pull Request Guidelines

Recent commits use short, lowercase, descriptive subjects (for example, `support hsn gst slabs and coupon maxDiscount caps`); follow that pattern and keep each commit focused. In pull requests, describe the behavior changed, note any effect on `data/db.json` or GST calculations, link the relevant issue when one exists, and include screenshots for UI or invoice changes. State the checks performed and any known reconciliation differences.

## Security & Configuration

`config.js` contains a hardcoded admin export key and shop identity. Treat exported customer and order data as sensitive. Do not commit real credentials or customer data; review authentication and validation before exposing the app beyond a trusted environment.
