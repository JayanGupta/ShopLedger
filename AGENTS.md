# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a small Node.js and Express application. `server.js` wires the HTTP app and API routes; `routes/` contains endpoint handlers; `lib/` holds business logic such as pricing, inventory, invoices, and ledger operations. The browser UI and its assets live in `public/` (`index.html`, `js/`, and `css/`). Local JSON data is in `data/db.json`. Keep route concerns in `routes/` and reusable domain logic in `lib/`.

## Build, Test, and Development Commands

- `npm install` installs the dependencies declared in `package-lock.json`.
- `npm start` runs the Express server at `http://localhost:3000` (or the `PORT` environment variable).
- `npm test` currently exits with “no test specified”; there is no test suite or build step configured. Do not treat it as a passing verification command.

## Coding Style & Naming Conventions

The server uses CommonJS (`require`/`module.exports`) and ES5-style JavaScript. Match the existing style: two-space indentation, semicolons, single-quoted strings, and `var` declarations. Use lowercase plural filenames for route modules (for example, `routes/orders.js`) and descriptive lowercase names for `lib/` modules. Keep browser code in `public/js/` and styles in `public/css/`. No formatter or linter is configured.

## Testing Guidelines

No testing framework, test directory, or coverage requirement is currently configured. If adding tests, first add a real test command and document the chosen framework; use clear names that identify the behavior being checked. For manual checks, start the app with `npm start` and exercise the relevant UI or `/api` endpoint, avoiding edits to production-like data unless intended.

## Commit & Pull Request Guidelines

Git metadata is not present in this checkout, so repository commit conventions cannot be confirmed. Use concise imperative commit subjects (for example, `Fix invoice totals`). Pull requests should describe the user-visible change, note relevant API or data changes, and include reproduction or manual verification steps. Add screenshots for UI changes.

## Configuration & Data

The app reads its port and shop, tax, and inventory settings from `config.js`; keep environment-specific secrets out of source control. `data/db.json` is mutable application data. Avoid committing incidental local changes to it, and do not expose customer or ledger data in examples or screenshots.
