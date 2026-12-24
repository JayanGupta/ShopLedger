# Repository Guidelines

## Project Structure & Module Organization

This repository is a small Node.js and Express point of sale app. `server.js` configures the app and mounts the routers in `routes/`. Business logic lives in `lib/` (pricing, tax, inventory, orders, coupons, Khata ledger, reports, invoices, and JSON storage). Browser assets are in `public/`; shop settings and GST/coupon rules are in `config.js`; local records are in `data/db.json`. The architecture diagram is `docs/architecture.svg`. No test directory or test files are present.

## Build, Test, and Development Commands

- `npm start` starts the Express app on the configured port (default `3000`).
- `npm test` currently exits with “no test specified”; there is no automated test suite.

After installing dependencies using the project lockfile, open `http://localhost:3000` for the POS. Do not use a live or shared `data/db.json` for experiments; back up data before exercising write routes.

## Coding Style & Naming Conventions

Follow the existing CommonJS style (`require`, `module.exports`) and two-space indentation. Keep route handlers thin and put reusable business rules in `lib/`. Use lower camel case for functions and variables, descriptive route paths, and small pure helpers for calculations. Preserve the project’s existing rounding behavior and ensure checkout and invoice calculations remain consistent when changing pricing or GST logic. No formatter or linter is configured.

## Testing Guidelines

There is no configured framework, coverage target, or test naming convention. For changes, document manual checks and cover the relevant endpoint or calculation with focused tests if adding a test framework. Verify coupon boundaries, HSN slab selection, stock limits, Khata balances, and invoice totals when touching checkout logic.

## Commit & Pull Request Guidelines

Git history is not available in this checkout, so no established commit message convention could be confirmed. Use a concise imperative subject (for example, `Fix invoice GST calculation`). A pull request should explain behavior changes, list validation performed, note any `data/db.json` implications, and include screenshots for visible UI changes.

## Security & Configuration Tips

Do not commit real customer data, production database contents, credentials, or shop secrets. The current `config.js` includes an admin key and shop details; move sensitive deployment values to environment configuration before production use. Treat `data/db.json` as mutable application data, not a schema or migration system.
