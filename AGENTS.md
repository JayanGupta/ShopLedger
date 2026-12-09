# Repository Guidelines

## Project Structure & Module Organization

This is a small CommonJS Express application. `server.js` configures the server and mounts routes from `routes/` (`orders.js`, `products.js`, `customers.js`, and `reports.js`). Business logic lives in `lib/`; keep calculations and persistence there rather than embedding them in route handlers. `public/` contains the browser UI, `config.js` holds shop and tax settings, and `data/db.json` is the local JSON store. There is no test directory in this download.

## Build, Test, and Development Commands

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `node server.js` and serves the app on the configured port (default `3000`).
- `npm test` is currently a placeholder that exits with an error; no test framework or build script is configured.

Do not treat a successful install or server start as validation of business calculations. When changing billing logic, compare invoice output with checkout totals and existing sample orders.

## Coding Style & Naming Conventions

Follow the existing JavaScript style: two-space indentation, semicolons, single-quoted strings, CommonJS `require`/`module.exports`, and `camelCase` for variables and functions. Use descriptive lowercase filenames, typically matching the module's domain (for example, `pricing.js`). Keep route handlers focused on request validation and orchestration; put reusable rules in `lib/`. Preserve the existing JSON data shape unless a migration is included.

## Testing Guidelines

No automated tests, lint command, or coverage threshold is configured. For a change, document the relevant manual checks and verify affected API, ledger, and invoice behavior where applicable. Do not report `npm test` as passing until a real test suite replaces the placeholder.

## Commit & Pull Request Guidelines

This downloaded source has no accessible Git history, so no repository-specific commit convention could be confirmed. Use a short imperative commit subject, such as `Align invoice totals with checkout`. A pull request should explain the user-visible issue, summarize the change, list verification performed, and include screenshots for UI changes. Call out any edits to `data/db.json` or configuration explicitly.

## Security & Configuration

Treat `config.js` and the sample database as local/demo data. Do not add real credentials, customer information, or production secrets to source control; use environment variables for deployment-specific secrets and settings.
