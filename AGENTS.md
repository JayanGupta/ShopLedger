# Repository Guidelines

## Project Structure & Module Organization

This repository is a small Node.js/Express POS app. `server.js` wires the app and serves the browser UI; `config.js` contains shop, GST, inventory, coupon, and port settings. Keep HTTP handlers in `routes/` and business logic in `lib/` (orders, inventory, pricing, tax, ledger, invoices, reports, dates, and JSON storage). Browser assets are in `public/` (`index.html`, `js/`, and `css/`). The current data store is `data/db.json`. Architecture documentation belongs in `docs/` and regression tests in `test/`.

## Build, Test, and Development Commands

- `npm start` — start the Express app on port 3000, or the port set by `PORT`.
- `npm test` — currently a placeholder that exits with an error; it does not run tests.
- `node --test` — run the built-in Node test suite.

Dependencies are declared in `package.json`. Do not treat a successful install as validation; verify behavior with focused checks once a real test suite is added.

## Coding Style & Naming Conventions

Follow the existing CommonJS style (`require` / `module.exports`), two-space indentation, semicolons, and single-quoted strings. Use lower camel case for variables and functions; use descriptive file names such as `gst-reconciliation` only when matching existing conventions (current modules use short lowercase names like `pricing.js`). Keep route handlers thin and place reusable business rules in `lib/`. Preserve the existing API response shape unless a change updates its callers too. No formatter or linter is configured.

## Testing Guidelines

Use `node:test` and `node:assert/strict` in `test/*.test.js`. Keep fixtures in memory, especially for checkout totals, HSN GST rates, coupon boundaries, stock changes, Khata settlements, cancellation, and invoice reconciliation. No coverage target is configured. Describe verification and known gaps in the change description.

## Commit & Pull Request Guidelines

Git history was unavailable in this checkout, so there is no verified commit-message convention. Use concise imperative subjects, for example `Fix invoice GST slab calculation`. Pull requests should explain the user-visible change, list affected routes/modules, include steps or evidence for verification, and add UI screenshots when browser behavior changes. Call out changes to `data/db.json` shape or configuration explicitly.

## Security & Configuration Tips

Do not add real credentials to `config.js` or commit secrets. The current admin export key is hard-coded, and the JSON store is not designed for concurrent writers; treat both as deployment constraints and raise them in security-sensitive changes.
