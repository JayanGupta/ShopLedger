# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a Node.js and Express POS, Khata credit ledger, and GST invoicing app. `server.js` mounts the API routers in `routes/` and serves `public/`. Keep business logic in `lib/`, including pricing, tax, coupons, inventory, orders, and invoice rendering. Shop settings live in `config.js`. The file-backed store uses `data/db.json`; `docs/architecture.svg` illustrates the components. Browser assets live in `public/js/` and `public/css/`.

## Build, Test, and Development Commands

- `npm install` installs the dependencies listed in `package.json`.
- `npm start` runs `node server.js` on port 3000 by default. Set `PORT` to override it.
- `npm test` currently exits with an error because no test suite is configured.

There is no separate build step. Use a disposable copy of the data before exercising write endpoints locally.

## Coding Style & Naming Conventions

Follow the existing JavaScript style with two-space indentation, semicolons, single-quoted strings, and CommonJS `require` and `exports`. Use camelCase for functions and variables and lowercase filenames such as `pricing.js`. Keep route handlers focused on request validation and delegate calculations to library modules. No formatter or linter is configured.

## Testing Guidelines

There is no test framework or coverage threshold configured. When adding tests, use descriptive names such as `pricing.test.js` and cover mixed GST slabs, coupon limits, rounding, stock boundaries, and Khata credit limits. Compare saved order totals with printable invoice figures when changing billing logic. Document any new test command in `package.json`.

## Commits & Pull Requests

Git history was unavailable in this checkout, so no commit convention could be verified. Use short, descriptive commit messages such as `Fix invoice GST calculation`. In pull requests, explain the behavior change, list verification steps, and link related issues when available. Include screenshots for visible UI or invoice changes.

## Configuration & Data

Avoid committing real customer data or credentials. Review `config.js` for hardcoded settings and keep changes to `data/db.json` intentional, since the app rewrites it on writes.
