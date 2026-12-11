# Repository Guidelines

## Project Structure & Module Organization

This is a small Node.js/Express application with a static browser UI. `server.js` configures the app and mounts the API; `routes/` contains the product, order, customer, and report endpoints; `lib/` holds pricing, GST, coupons, inventory, orders, Khata, reporting, invoice, date, and file-store logic. The UI lives in `public/` (`index.html`, `js/app.js`, `css/style.css`). `config.js` contains shop and business rules, while `data/db.json` is the local persistent store. `docs/` contains project documentation and diagrams. There is no test directory or test suite currently defined.

## Build, Test, and Development Commands

- `npm start` starts the Express server on port 3000 by default (or the `PORT` environment value).
- `npm test` currently exits with “no test specified”; do not treat it as a passing test suite.
- No build or lint command is configured. Do not add tools or dependencies without aligning with the maintainers.

## Coding Style & Naming Conventions

Follow the existing CommonJS style (`require`, `module.exports`) and two-space indentation. Use single-quoted strings, semicolons, and the existing callback/function style. Keep route handlers in `routes/<resource>.js`; keep reusable business rules in focused `lib/` modules. Use lower camelCase for functions and variables, and descriptive names such as `computeTotals` or `getDashboardSummary`. Keep GST and coupon calculations centralized and consistent across checkout, reports, and invoice rendering.

## Testing Guidelines

There is no configured test framework, coverage requirement, or established test naming pattern. For logic changes, add focused tests when a framework is agreed with the team; cover order totals, GST slabs, coupon bounds, stock checks, and Khata balance changes. Until then, document manual verification steps in the pull request and clearly state that automated tests are unavailable.

## Commit & Pull Request Guidelines

Git history is not available in this checkout, so no repository-specific commit convention could be confirmed. Use a short imperative subject (for example, `Fix invoice GST slab calculation`). Describe the behavior changed, link any related issue, list verification performed, and include screenshots for visible UI changes. Call out changes to `config.js` or the shape of `data/db.json`.

## Security & Data Handling

`data/db.json` is read and rewritten as a whole file by `lib/store.js`; back it up before manual data edits and avoid concurrent writes. Do not commit real customer data, credentials, or production configuration. Treat invoice totals and persisted order data as accounting-sensitive; verify checkout and invoice figures together when changing pricing or tax behavior.
