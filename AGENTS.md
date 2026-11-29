# Repository Guidelines

## Project Structure & Module Organization

This repository is a small Node.js/Express point-of-sale app. `server.js` configures Express and mounts the routers in `routes/`. Keep HTTP handling in `routes/` and reusable business logic in `lib/` (orders, inventory, pricing, tax, ledger, invoices, and reports). `config.js` contains shop and application settings. The browser interface lives in `public/` (`index.html`, `js/`, and `css/`). `data/db.json` is the app’s local persistent store; `docs/` contains architecture documentation. There is no test directory or established test suite.

## Build, Test, and Development Commands

- `npm start` — run the Express server locally on port 3000, or `PORT` if set.
- `npm test` — currently a placeholder that exits with an error; no tests are configured.

Dependencies are declared in `package.json` and locked in `package-lock.json`. Do not describe `npm test` as validating changes until a real test suite is added.

## Coding Style & Naming Conventions

Follow the existing CommonJS style (`require` and `module.exports`) and use two spaces for indentation. Existing JavaScript uses `var`, named functions, and camelCase for variables and functions; keep new code consistent unless a focused modernization is agreed. Use lowercase descriptive filenames such as `inventory.js`; route files should correspond to their resource or feature. No formatter or linter is configured.

## Testing Guidelines

There is no configured framework, coverage target, or test naming pattern. For behavior changes, manually verify the affected route and UI paths and inspect the resulting data carefully. Add automated tests only alongside a selected test framework and update the package scripts so contributors can run them.

## Commit & Pull Request Guidelines

Recent history uses short, lowercase descriptive subjects (for example, `support hsn gst slabs and coupon maxDiscount caps`), without a visible prefix convention. Keep commits focused and summarize the user-visible change. Pull requests should explain the behavior and affected routes/modules, list manual or automated checks performed, and include screenshots for UI changes. Call out any changes to `data/db.json` or its schema.

## Security & Data Handling

`data/db.json` contains operational records and is written by the application. Avoid committing real customer or transaction data. Keep secrets out of source control; review `config.js` before adding credentials or exposing administrative endpoints.
