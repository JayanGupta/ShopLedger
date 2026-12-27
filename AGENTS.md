# Repository Guidelines

## Project Structure & Module Organization

`server.js` configures the Express app, serves the browser assets, mounts API routes, and provides the printable invoice endpoint. `routes/` contains the product, order, customer, and report routers. Business logic is in `lib/` (pricing, tax, coupons, inventory, Khata ledger, orders, reporting, persistence, dates, and invoice rendering). The browser UI is under `public/` (`index.html`, `css/`, and `js/`). `config.js` holds shop and application settings; `data/db.json` is the local JSON datastore. Architecture documentation is in `docs/`. No test directory or test files are currently present.

## Build, Test, and Development Commands

- `npm start` runs `node server.js` and starts the local Express server (default port 3000; set `PORT` to override).
- `npm test` is currently a placeholder that prints “no test specified” and exits unsuccessfully; it does not run a test suite.

There is no build, lint, or formatting script configured in `package.json`. Do not treat a successful install as a substitute for tests.

## Coding Style & Naming Conventions

Follow the existing CommonJS style (`require`, `module.exports`), use two-space indentation, and terminate statements with semicolons. Keep route handlers in `routes/` and reusable business rules in `lib/`. Files and functions use lowercase names, usually camelCase for functions (for example, `computeTotals` and `getRateForItem`). Keep pricing and tax changes aligned across checkout (`lib/pricing.js`) and printable invoices (`lib/invoice.js`), and preserve the current JSON response shapes unless a change requires a coordinated UI update.

## Testing Guidelines

No automated testing framework or coverage requirement is configured. For a change, describe the relevant manual verification in the pull request. If adding tests, first document the chosen framework and use clear names describing the behavior under test; cover validation failures and calculation edge cases as well as the successful path.

## Commit & Pull Request Guidelines

There is no Git commit history in this checkout to establish a commit-message convention. Use a concise imperative subject, such as `Fix invoice GST fallback`. Pull requests should summarize behavior changes, list verification performed, note any data-format or configuration impact, and include screenshots for visible UI changes.

## Security & Configuration Tips

Do not commit secrets or real customer data. Review `config.js` before exposing the app: it contains shop settings, coupon rules, and an admin key. `data/db.json` is the live local datastore, so back it up before manual changes and avoid formatting or replacing it casually.
