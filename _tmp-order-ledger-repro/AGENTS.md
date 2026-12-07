# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a CommonJS Node.js/Express app. `server.js` wires middleware, static assets, and routers; `config.js` contains shop, GST, coupon, and inventory settings. Put HTTP endpoints in `routes/` and reusable business logic in `lib/`. The browser UI lives in `public/index.html`, `public/js/`, and `public/css/`. `data/db.json` is the local persistent store. `docs/` contains repository documentation and diagrams. No test directory or test files are currently present.

## Build, Test, and Development Commands

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `node server.js`; open `http://localhost:3000` unless `PORT` is set.
- `npm test` currently exits with “Error: no test specified”; it is not a working test suite.

There is no separate build, lint, or formatting command configured. Do not claim tests passed unless a real test suite has been added and run.

## Coding Style & Naming Conventions

Match the existing JavaScript style: CommonJS `require`/`module.exports`, two-space indentation, semicolons, single-quoted strings, and `var` declarations. Use lower camel case for functions and variables, descriptive filenames such as `pricing.js`, and Express route paths in lowercase. Keep calculations in `lib/` rather than duplicating them in route handlers or invoice rendering. There is no configured formatter or linter.

## Testing Guidelines

No framework, coverage threshold, or test naming convention is configured. For behavior changes, add focused tests when introducing a test framework, especially for totals, HSN tax slabs, coupons, stock changes, date filters, and Khata balances. Until then, include concrete manual verification steps in the pull request; do not rely on the placeholder `npm test` script.

## Commit & Pull Request Guidelines

Recent commits use short, descriptive, mostly imperative subjects, sometimes with a scope prefix, for example `docs: add project README` or `invoice page for accountant`. Keep commits focused. Pull requests should summarize behavior and affected modules, link the relevant issue, describe verification performed, and include screenshots for browser UI changes. Call out any changes to the sample database format.

## Security & Configuration

`config.js` includes a static admin key and business settings. Do not add real credentials or customer data to commits. Review access control and configuration handling before deploying; treat `data/db.json` as sensitive operational data.
