# Repository Guidelines

## Project Structure & Module Organization

This repository is a small CommonJS Node/Express application. `server.js` configures Express and serves the UI. Keep HTTP handlers in `routes/` and business logic in `lib/` (pricing, tax, coupons, inventory, orders, ledger, reporting, dates, persistence, and invoices). Browser assets live in `public/`; `data/db.json` is the local JSON database; `config.js` contains shop and application settings; `docs/` contains project documentation and diagrams. There is no test directory or separate build output in the current project.

## Build, Test, and Development Commands

- `npm start` runs `node server.js` and starts the local app on port 3000 by default; set `PORT` to override it.
- `npm test` is currently a placeholder that exits with an error because no test suite is configured.
- There is no build, lint, or format script. Dependencies are declared in `package.json`.

Do not use the live `data/db.json` as disposable test data. Back it up before manual experiments that could change it.

## Coding Style & Naming Conventions

Follow the existing JavaScript style: CommonJS `require`/`module.exports`, two-space indentation, single-quoted strings, semicolons, and function expressions for exported operations. Use `camelCase` for functions and variables, and lowercase descriptive filenames such as `inventory.js`. Keep route parsing and HTTP responses in `routes/`; put reusable domain rules in `lib/`. Preserve existing JSON field names when changing persistence behavior.

## Testing Guidelines

No testing framework, test files, or coverage target is configured. For changes, add focused tests when introducing a framework or use a documented manual verification plan; do not treat the placeholder `npm test` as a passing check. Avoid running experiments against the checked-in database without restoring its original contents.

## Commit & Pull Request Guidelines

Git history is not available in this checkout, so no repository-specific commit convention could be confirmed. Use a short imperative commit subject, for example `Fix inventory release on cancellation`. Pull requests should explain the behavior change, list verification performed, link related issues when applicable, and include screenshots for visible UI changes. Call out changes to the database shape or configuration.

## Security & Configuration

Do not commit real credentials or production customer data. `config.js` currently contains an admin key and shop details; move secrets to environment configuration before deploying and rotate exposed values. Validate and normalize all request input before updating the JSON store.
