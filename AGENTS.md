# Repository Guidelines

## Project Structure & Module Organization

This repository is a small Node.js/Express application. `server.js` configures Express, serves the browser app, and mounts routers. API endpoints live in `routes/` (`products.js`, `orders.js`, `customers.js`, `reports.js`). Business logic is in `lib/`, including pricing, GST, coupons, inventory, Khata ledger, order, report, date, and invoice modules. Runtime data is in `data/db.json`; browser assets are in `public/` (`index.html`, `js/app.js`, `css/style.css`). Architecture documentation is in `docs/`. There is no separate test directory in the current tree.

## Build, Test, and Development Commands

- `npm start` runs `node server.js` and starts the local server (default port 3000; `PORT` can override it).
- `npm test` is currently a placeholder that prints “no test specified” and exits with failure; it does not run a test suite.
- No build, lint, or formatting command is defined in `package.json`.

Do not run commands that mutate `data/db.json` against valuable data. Use a disposable copy when manually exercising write endpoints.

## Coding Style & Naming Conventions

Follow the existing CommonJS style (`require` and `module.exports`) and the repository’s two-space indentation. Use lowercase filenames such as `routes/orders.js`; use descriptive camelCase function and variable names. Keep HTTP parsing and response handling in routers, and put reusable business rules in `lib/`. Preserve the established JSON response shape when changing endpoints. No formatter or linter configuration is present, so keep changes consistent with nearby code.

## Testing Guidelines

No test framework or automated coverage requirement is configured. For changes, add focused tests if introducing a test setup, and document how to run them. At minimum, review affected route and library paths and manually verify relevant behavior using disposable data; do not treat the current `npm test` placeholder as validation.

## Commit & Pull Request Guidelines

Git history is not available in this checkout, so no established commit convention can be confirmed. Use a short imperative subject, for example `Fix invoice GST slab calculation`. Pull requests should describe the user-visible change, list validation performed (or explain why it was not run), link related work when available, and include screenshots for browser UI changes.

## Security & Configuration

Shop metadata, GST slabs, coupon rules, and the port are configured in `config.js`. Keep secrets out of source control and avoid copying real customer or transaction data into examples. The application persists operational data directly to `data/db.json`; take care when testing writes or reviewing data changes.
