# Repository Guidelines

## Project Structure

ShopLedger is a CommonJS Node/Express POS and ledger application. `server.js` wires the app and serves the UI; `config.js` contains shop, tax, coupon, and inventory settings. HTTP handlers live in `routes/`, business logic in `lib/`, and browser assets in `public/` (`index.html`, `js/app.js`, and `css/style.css`). `data/db.json` is the file-backed application store. `docs/architecture.svg` diagrams the current structure. No test directory or test files are present.

## Development Commands

- `npm start` runs `node server.js` and starts the local app on port 3000 by default; set `PORT` to override it.
- `npm test` is currently a placeholder that exits with “Error: no test specified”; do not treat it as a passing test suite.
- There is no build, lint, or formatting script configured. Do not install new tooling without a project need and team agreement.

## Style and Organization

Follow the existing JavaScript style: two-space indentation, semicolons, single-quoted strings, `var`, and CommonJS `require`/`module.exports`. Use lowercase file names such as `inventory.js`; export focused functions from `lib/` and keep request/response handling in route modules. Match neighboring code and keep UI changes in `public/`.

## Testing and Data

There is no configured test framework or coverage requirement. For behavioral changes, describe manual verification steps in the pull request; add automated tests only when a framework is agreed on. Treat `data/db.json` as persistent application data: avoid replacing or resetting it during development, and review any fixture or schema changes carefully. Preserve inventory, order, and ledger consistency when changing their logic.

## Commits and Pull Requests

Recent history uses short, descriptive, lowercase summaries (for example, “customer khata credit ledger and order cancellation”); follow that style and keep each commit focused. Pull requests should explain user-visible and data-impacting changes, list verification performed (or state that it was not run), link related issues when available, and include screenshots for browser UI changes.

## Configuration and Security

Keep configuration changes explicit and never add real credentials to source control. `config.js` includes operational settings and a hardcoded admin key; handle that value as sensitive and raise key-management concerns rather than copying it into examples or logs.
