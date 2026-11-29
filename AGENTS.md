# Repository Guidelines

## Project Structure & Module Organization

`server.js` creates the Express app, serves `public/`, and mounts the API routers. HTTP handlers live in `routes/` (`orders.js`, `products.js`, `customers.js`, and `reports.js`). Put reusable business logic in `lib/`; inventory, pricing, tax, ledger, invoice, reporting, date, and JSON-store concerns already have separate modules there. Browser assets are in `public/`, persistent application data is in `data/db.json`, configuration is in `config.js`, and the architecture overview is `docs/architecture.svg`.

No automated test directory exists yet. Add new tests under `test/` and mirror the source name, for example `test/inventory.test.js` for `lib/inventory.js`.

## Build, Test, and Development Commands

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `node server.js`; the default URL is `http://localhost:3000`.
- `npm test` currently exits with “no test specified.” Replace this placeholder when introducing a test runner.

There is no compilation or asset-build step. Do not run the server against valuable `data/db.json` contents without making a backup, because normal API operations rewrite that file.

## Coding Style & Naming Conventions

Follow the existing JavaScript style: two-space indentation, semicolons, single quotes, CommonJS `require`/`exports`, and ES5-style functions and callbacks. Use `camelCase` for variables and functions, lowercase module filenames, and descriptive exported names such as `computeTotals` or `chargeOrderToKhata`. Keep route handlers thin and place domain logic in `lib/`. No formatter or linter is configured, so match surrounding code and avoid unrelated reformatting.

## Testing Guidelines

Add focused unit tests for business modules and request-level tests for API changes. Cover successful behavior plus invalid input, stock boundaries, Khata credit limits, cancellation, GST rounding, and persistence failures. Any change that introduces tests must also make `npm test` execute them and document the selected framework.

## Commit & Pull Request Guidelines

Recent commits use concise, lowercase, feature-focused subjects, such as `support hsn gst slabs and coupon maxDiscount caps`. Keep each commit scoped to one behavior. Pull requests should explain the user-visible change, list verification performed, link the relevant issue, and include screenshots for UI or invoice changes. Call out any migration or intentional modification to `data/db.json`.

## Security & Configuration

Never commit production customer data, real GST credentials, or secrets. Treat `config.js` values and the admin export route as security-sensitive, and validate all request data before persisting it.
