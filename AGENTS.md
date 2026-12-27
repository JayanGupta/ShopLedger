# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a Node.js/Express POS, inventory and Khata billing application. `server.js` mounts the API and serves `public/`. Routes live in `routes/`, with business logic in `lib/`. Keep pricing, GST, coupons, stock and ledger calculations in their respective modules. `config.js` contains shop settings and rate definitions. `data/db.json` holds persistent application data. The browser uses `public/index.html`, `public/css/style.css` and `public/js/app.js`. Architecture documentation is in `docs/`.

## Build, Test, and Development Commands

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `node server.js` and serves the app on port 3000 by default. Set `PORT` to change the port.
- `npm test` currently prints a placeholder message and exits with failure.

On Windows PowerShell, use `npm.cmd` in place of `npm` if the PowerShell launcher is unavailable. There is no separate build script.

## Coding Style & Naming Conventions

Use two-space indentation, single-quoted JavaScript strings and semicolons, matching the existing files. Use CommonJS `require` and `exports` in backend modules. Name functions and variables in `camelCase` and use descriptive lowercase filenames such as `pricing.js`. No formatter or linter is configured in `package.json`.

## Testing Guidelines

No automated test framework or coverage target is currently configured. For new tests, use descriptive names such as `pricing.test.js` under a `tests/` directory and document the runner in `package.json`. Cover GST slabs, coupon limits, rounding, stock changes and Khata balances. Keep test data separate from `data/db.json`.

## Commit & Pull Request Guidelines

Git history was unavailable in this checkout, so no established commit convention could be verified. Prefer short, action-oriented messages such as `Fix invoice GST calculation`. In pull requests, describe the behavior changed, list verification steps and link related issues. Include screenshots for visible UI changes.

## Billing Changes

When changing totals, compare `lib/pricing.js` with `lib/invoice.js` and check the reconciliation report. Record any intentional differences in the pull request.
