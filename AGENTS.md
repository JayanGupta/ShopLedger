# Repository Guidelines

## Project Structure & Module Organization

This is a small CommonJS/Express application. `server.js` configures the app and mounts routers from `routes/`; business logic lives in `lib/` (orders, inventory, pricing, tax, invoices, reports, and ledger). Browser assets are under `public/` (`index.html`, `js/app.js`, `css/style.css`). `config.js` holds shop and application settings, and `data/db.json` is the JSON-backed store. Architecture documentation belongs in `docs/`. There is no dedicated test directory.

## Build, Test, and Development Commands

- `npm install` installs dependencies declared in `package-lock.json`.
- `npm start` runs `node server.js`; by default the app listens on port 3000 (override with `PORT`).
- `npm test` is currently a placeholder that exits with an error because no test suite is configured. Do not treat it as a passing validation command.

There is no separate build or lint script. For a code change, start the server and manually exercise the affected browser flow or API endpoint.

## Coding Style & Naming Conventions

Follow the existing JavaScript style: two-space indentation, semicolons, single-quoted strings, CommonJS `require`/exports, and straightforward functions. Use descriptive camelCase names for variables and functions, and lowercase, purpose-based filenames such as `pricing.js` or `customers.js`. Keep HTTP handling in the matching router and reusable business rules in `lib/`.

## Testing Guidelines

No repository-owned testing framework, coverage target, or test naming convention is configured. If adding tests, keep them isolated from production data and document how to run them. Manually verify order creation, stock validation, totals, and persistence when changing those paths. Preserve or restore `data/db.json` after manual checks that write to it.

## Commit & Pull Request Guidelines

Recent commits use short, lowercase descriptive subjects (for example, “invoice page for accountant”); no formal prefix convention is evident. Keep commits focused and describe the user-visible or behavioral change. Pull requests should explain the reason and approach, list manual verification performed, link related issues when available, and include screenshots for browser UI changes.

## Configuration & Data Safety

Use `PORT` for local port changes. Keep credentials and environment-specific secrets out of source control; `config.js` currently contains a development admin key. Treat `data/db.json` as application data, not disposable test output.

