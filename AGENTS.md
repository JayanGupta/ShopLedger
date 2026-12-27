# Repository Guidelines

## Project Structure

This is a small Node.js/Express application with a static browser UI. `server.js` configures Express and mounts the routers in `routes/`. Business logic lives in `lib/` (pricing, tax, inventory, orders, Khata ledger, reports, invoices, dates, coupons, and JSON storage). `config.js` contains shop and business settings. The UI is in `public/` (`index.html`, `css/style.css`, and `js/app.js`); persistent sample/runtime data is in `data/db.json`. Architecture documentation is in `docs/`. No test directory or test framework is currently present.

## Development Commands

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` starts the Express app at the configured port (default `3000`).
- `npm test` currently runs a placeholder that exits with an error; it is not a test suite.

There is no build or lint command. For UI and API changes, run the app locally and check the affected browser flow and endpoint manually. Avoid testing against valuable data because successful requests rewrite `data/db.json`.

## Coding Style

Follow the existing CommonJS and JavaScript style: two-space indentation, single-quoted strings, semicolons, and `var` declarations. Use descriptive camelCase function and variable names. Keep route handlers in `routes/` focused on HTTP input/output and put reusable business rules in `lib/`. Keep frontend changes in the existing vanilla HTML, CSS, and JavaScript files; there is no bundler or frontend framework.

## Testing Guidelines

No automated test framework or coverage requirement is configured. If adding tests, first propose a lightweight framework and document its command in `package.json`; name test files clearly (for example, `pricing.test.js`). Cover money rounding, GST slab selection, coupon limits, inventory boundaries, Khata balance updates, and invoice reconciliation. Until then, report manual checks and do not describe `npm test` as passing.

## Commits and Pull Requests

Git history is not available in this checkout, so no established commit convention could be confirmed. Use short imperative commit subjects, such as `Validate settlement amounts`. Pull requests should describe the behavior change, list manual or automated checks, link related work when available, and include screenshots for visible UI changes.

## Security and Data

Do not commit real customer, order, or payment data. Review changes to `config.js` and `data/db.json` carefully; the app currently stores data locally and includes an admin export key in configuration. Validate and escape all request and display data, and preserve existing accounting behavior unless the change explicitly updates it.
