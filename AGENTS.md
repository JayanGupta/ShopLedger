# Repository Guidelines

## Project Structure & Module Organization

This is a small Node.js/Express application with no separate build step. `server.js` wires the app and mounts routers; `config.js` holds shop, GST, inventory, and coupon settings. HTTP handlers live in `routes/`, and reusable business logic lives in `lib/` (`pricing.js`, `tax.js`, `orders.js`, `ledger.js`, and related modules). The browser UI is under `public/` (`index.html`, `js/app.js`, `css/style.css`). Persistent sample data is in `data/db.json`; architecture documentation is in `docs/`. No test directory or test files are currently present.

## Build, Test, and Development Commands

- `npm start` — starts the local Express server using `server.js` (default port 3000; override with `PORT`).
- `npm test` — currently a placeholder that exits with “no test specified”; it does not run automated tests.

There is no build, lint, or formatting script defined in `package.json`. Do not treat a successful `npm test` as application validation; verify changes with focused manual checks or add an appropriate automated test when the project adopts a test framework.

## Coding Style & Naming Conventions

Match the existing CommonJS style (`require`/`module.exports`), JavaScript `var` declarations, and two-space indentation. Use lowercase descriptive filenames such as `inventory.js`; route files export an Express router, while library modules expose focused functions. Keep HTTP parsing in `routes/` and reusable calculations or state operations in `lib/`. Preserve existing JSON formatting and field names when changing `data/db.json`.

## Testing Guidelines

No framework, coverage target, or test naming convention is configured. If adding tests, first agree on a framework and expose it through `package.json`; prefer tests named `*.test.js` and cover calculations, validation, and persistence edge cases. Never rely on the placeholder `npm test` for regression coverage.

## Commit & Pull Request Guidelines

Git history is unavailable in this checkout, so no repository-specific commit convention could be verified. Use a short imperative commit subject, for example `Fix invoice GST calculation`. Pull requests should describe behavior changes, mention affected routes/modules, include reproduction or verification steps, and add screenshots for visible UI changes. Call out changes to stored data shapes or tax calculations explicitly.

## Security & Configuration

Do not add real credentials or customer data to source control. Treat `config.js` and `data/db.json` as sensitive configuration/sample state; review access control and GST impact when modifying admin routes, customer ledgers, or pricing logic.
