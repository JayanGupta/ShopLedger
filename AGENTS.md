# Repository Guidelines

## Project Structure

ShopLedger is a small Node.js and Express point-of-sale application. `server.js` configures Express, serves `public/`, and mounts the API routes. `routes/` contains products, orders, customers, and reports endpoints. Business logic is in `lib/`, including pricing, tax, coupons, inventory, Khata ledger, order handling, invoices, reporting, dates, and JSON persistence. `config.js` stores shop settings, tax slabs, inventory defaults, and coupons. The browser interface is in `public/index.html`, `public/js/`, and `public/css/`. `data/db.json` is the application data store. `docs/` contains supporting documentation and diagrams. There is no test directory currently.

## Build, Test, and Development

- `npm start` starts the Express server at port 3000 by default. Set `PORT` to change it.
- `npm test` currently exits with “no test specified”; it does not run a test suite.

Dependencies are declared in `package.json`. Do not assume a build or lint step exists. For local development, start the app with `npm start` and open the printed localhost address.

## Coding Style and Naming

Follow the existing CommonJS JavaScript style: `require()` imports, `exports.name` module APIs, single-quoted strings, semicolons, and two-space indentation. Use descriptive camelCase for functions and variables, and lowercase filenames such as `pricing.js` or `gst-reconciliation` route paths. Keep route handlers focused on request handling and reuse the corresponding `lib/` functions for business rules. Preserve existing JSON field names because the browser UI and stored records depend on them.

## Testing Guidelines

No test framework, test files, or coverage requirement is configured. If adding tests, choose and document a framework, add a runnable package script, and cover changed business behavior such as coupon validation, tax rounding, stock changes, and invoice totals. Avoid using production `data/db.json` as mutable test data.

## Commits and Pull Requests

Recent history uses short, imperative or descriptive subject lines, for example `support hsn gst slabs and coupon maxDiscount caps`. Keep commits focused and summaries concise. Pull requests should explain the behavior change, identify affected routes or modules, describe manual or automated checks, and include screenshots for visible UI changes. Call out changes to the `data/db.json` schema or tax and pricing behavior.

## Security and Configuration

Do not commit credentials or real customer data. `config.js` contains operational settings, including an admin key, and `data/db.json` contains mutable business records. Keep local backups and avoid editing production data during development.
