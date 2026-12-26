# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a Node.js and Express point-of-sale application. `server.js` mounts the API routers and serves the browser UI from `public/`. Keep HTTP handlers in `routes/` and reusable business logic in `lib/`. For example, `routes/orders.js` coordinates order placement while `lib/pricing.js` calculates totals. `config.js` holds shop settings, tax slabs and coupons. `data/db.json` is the persistent JSON store. Browser assets live in `public/js/` and `public/css/`, with the entry page at `public/index.html`. Architecture documentation lives in `docs/`.

## Build, Test, and Development Commands

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `server.js` on port 3000 by default. Set `PORT` to change the port.
- `npm test` currently prints a placeholder message and exits with failure. There is no build script.

## Coding Style & Naming Conventions

Follow the existing JavaScript style with two-space indentation, single-quoted strings, semicolons and CommonJS `require()` / `exports`. Use camelCase for functions and variables, and descriptive lowercase filenames such as `lib/ledger.js`. Keep calculations in library functions and request handling in routers. No formatter or linter is configured in `package.json`.

## Testing Guidelines

No automated test framework or coverage threshold is configured. When adding tests, use a `test/` directory and descriptive filenames such as `orders.test.js`, and wire the runner into the `test` script. Cover date ranges across month boundaries, GST and coupon totals, stock changes on cancellation, and Khata settlement balances. Use temporary fixtures instead of changing `data/db.json` during tests.

## Required Code Change Workflow

Follow this sequence for every code change:

1. Run characterization tests and confirm they pass before fixing anything.
2. Reproduce the bug in a temporary copy using isolated data.
3. Add a test for the correct behavior and demonstrate that it fails before the fix.
4. Make the smallest fix in the allowed files only.
5. Run all tests and confirm they pass. Verify that the original data and lock file remain unchanged.
6. Review the changes and verify the fix against the reproduction.

If the baseline or full test suite is unavailable or failing, report that explicitly. Do not claim the workflow passed without evidence.

## Commit & Pull Request Guidelines

Git history was unavailable in this checkout, so no established commit convention could be verified. Use a short, descriptive subject such as `Fix order date filtering`. In pull requests, summarize behavior changes, describe validation performed and link related issues when available. Include screenshots for visible UI changes and call out any changes to stored data formats.
