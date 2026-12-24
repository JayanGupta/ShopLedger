# Repository Guidelines

## Project Structure & Module Organization

This is a small Node.js and Express POS application. `server.js` mounts the API and serves the browser app. `routes/` contains product, order, customer, and report endpoints; `lib/` holds inventory, pricing, tax, coupon, order, ledger, invoice, report, date, and JSON-store logic. Browser assets are in `public/` (`index.html`, `js/app.js`, and `css/style.css`). `config.js` contains shop and business settings, while `data/db.json` is the local application data. The architecture overview is in `docs/architecture.svg`. No test directory is currently present.

## Build, Test, and Development Commands

- `npm start` — starts the Express server on port 3000, or the port set by `PORT`.
- `node server.js` — equivalent direct start command.
- `npm test` — currently exits with “Error: no test specified”; there is no configured test suite.

There is no separate build or lint command. When dependencies are available, install the declared packages with `npm install` before starting the app.

## Coding Style & Naming Conventions

Follow the existing CommonJS style: `require()` imports, `module.exports` / `exports` exports, two-space indentation, semicolons, and single-quoted strings. Use lowercase descriptive filenames such as `routes/orders.js`; use camelCase for functions and variables. Keep HTTP request handling in `routes/` and reusable business rules in `lib/`. Preserve existing response and data shapes unless a change updates all callers.

## Testing Guidelines

No test framework, test files, or coverage target are configured. For changes, add focused automated tests if introducing a test framework, and document how to run them. At minimum, manually verify the affected API flow and browser screen; do not treat the current `npm test` placeholder as validation.

## Commit & Pull Request Guidelines

Recent history does not establish a consistent convention. Use a short, imperative subject, preferably with a `feat:` or `fix:` prefix (for example, `fix: restore stock when cancelling orders`). Pull requests should explain the user-visible change, list validation performed, link any related issue, and include screenshots for UI changes. Call out changes to `data/db.json`, API payloads, or tax and ledger calculations.

## Data & Configuration Safety

`data/db.json` is both the development dataset and the app’s file-backed store. Avoid committing personal or production customer data; keep examples anonymized. Review changes to `config.js` carefully, especially tax slabs and coupon rules, and do not add production credentials or secrets there.
