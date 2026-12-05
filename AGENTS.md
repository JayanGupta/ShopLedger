# Repository Guidelines

## Project Structure & Module Organization

This is a Node.js/Express point-of-sale app. `server.js` starts the app and mounts the routers in `routes/`. Business logic lives in `lib/` (pricing, GST, inventory, orders, Khata ledger, reports, persistence, and invoices). Browser assets are in `public/`; `data/db.json` is the local application store; `config.js` contains shop, tax, inventory, and coupon settings. `docs/` holds project documentation. There is no test directory or test suite in the current repository.

## Build, Test, and Development Commands

- `npm start` — run the app locally at the configured port (3000 by default).
- `npm test` — currently a placeholder that exits with an error; no automated tests are configured.

There is no build or lint script. Do not treat a successful server start as a substitute for exercising affected API flows.

## Coding Style & Naming Conventions

Match the existing CommonJS JavaScript style: two-space indentation, single-quoted strings, semicolons, and `var` declarations. Use lowercase filenames with concise module names (for example, `lib/pricing.js`) and export module functions through `exports`. Keep route handlers thin and put reusable business rules in `lib/`. Preserve the existing date format (`DD/MM/YYYY`) when reading or writing order dates.

## Testing Guidelines

No framework, coverage target, or test naming convention is configured. For changes, manually verify the relevant behavior in the browser or through the affected API, including checkout totals, stock updates, and Khata balances when applicable. Add focused automated tests when introducing a test framework; avoid relying on the placeholder `npm test` as validation.

## Commits and Pull Requests

Git history is not available in this checkout, so no repository-specific commit convention could be confirmed. Use a short imperative commit subject, such as `Fix checkout GST rounding`. Pull requests should explain the behavior changed, list verification performed, link related work when available, and include screenshots for visible UI changes.

## Security and Configuration

Do not commit real credentials or customer data. Review `config.js` before deployment: it contains an admin key and shop information. Treat `data/db.json` as sensitive and preserve a backup before making manual data changes.
