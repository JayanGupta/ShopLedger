# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a Node/Express POS, inventory, Khata credit ledger, and GST invoicing app. `server.js` serves the browser UI and mounts routers under `/api`. `routes/` contains product, order, customer, and report endpoints. Keep business logic in `lib/`, including inventory, pricing, coupons, tax, ledger, orders, invoices, reports, dates, and persistence.

`public/index.html`, `public/js/app.js`, and `public/css/style.css` form the browser interface. `config.js` holds shop details and business settings. `data/db.json` is the writable database. See `docs/architecture.svg` for the architecture map. No test directory currently exists.

## Build, Test, and Development Commands

- `npm install`: install the declared Express and body-parser dependencies.
- `npm start`: run `node server.js`; the default URL is `http://localhost:3000`.
- `PORT=3001 npm start`: override the listening port.
- `npm test`: currently prints “no test specified” and exits with failure; it does not execute tests.

There is no build step, lint script, or formatter configured. Do not run installation or server commands when a task is explicitly read-only.

## Coding Style & Naming Conventions

Follow the existing JavaScript style: two-space indentation, semicolons, single-quoted strings, CommonJS `require`/`exports`, and camelCase functions and variables. Module filenames are lowercase, such as `inventory.js`. Keep request handling in routers and reusable calculations in library modules. Avoid unrelated style rewrites.

## Testing Guidelines

No testing framework or coverage threshold is configured. For behavior changes, document reproducible inputs and expected results in the PR. Prioritize stock boundaries, cancellation, Khata limits and settlements, coupon caps, and invoice/ledger agreement. If adding automated tests, establish the runner and document a naming convention such as `test/*.test.js`.

## Commit & Pull Request Guidelines

History uses short, lowercase descriptions, for example `invoice page for accountant`; no mandatory prefix is evident. Use focused commits. PRs should explain the behavior change, link the relevant ticket, list validation performed, and include screenshots for UI changes. Call out data-format or accounting changes explicitly.

## Data & Configuration Precautions

Back up `data/db.json` before exercising write endpoints; persistence rewrites the entire file. Avoid committing customer data or secrets. Review the hardcoded admin key before deployment. Order lines use `id` and `qty`; inventory release currently expects `productId`, so inspect cancellation carefully. Invoice and order totals use separate calculation paths; compare both when changing GST or discounts.
