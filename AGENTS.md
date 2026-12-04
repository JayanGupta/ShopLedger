# Repository Guidelines

## Project Structure & Module Organization

This is a small CommonJS Node/Express application. `server.js` mounts the API routers and serves `public/`, whose `index.html`, `js/app.js`, and `css/style.css` make up the browser UI. HTTP handlers live in `routes/`; reusable business logic is in `lib/` (orders, inventory, pricing, tax, coupons, ledger, invoices, reporting, dates, and storage). `config.js` holds shop and application settings. `data/db.json` is the local JSON data store. `docs/architecture.svg` diagrams the application and order flow. There is no separate test directory.

## Build, Test, and Development Commands

- `npm start` — starts the Express server on port 3000, or the port set by `PORT`.
- `npm test` — currently exits with “no test specified”; no test suite is configured.

There is no build or lint command. For local development, run `npm start` and open `http://localhost:3000`. Avoid using real customer data in the checked-in JSON store.

## Coding Style & Naming Conventions

Follow the existing JavaScript style: CommonJS `require`/`module.exports`, two-space indentation, semicolons, and single-quoted strings. Use descriptive camelCase names for functions and variables; route modules and library files use lowercase names such as `routes/orders.js` and `lib/pricing.js`. Keep HTTP validation in route handlers and reusable calculations or state changes in `lib/`. Update `docs/architecture.svg` when changing major module boundaries or order flow.

## Testing Guidelines

No framework, test files, or coverage requirement is present. When adding tests, introduce a repeatable test runner and cover affected route and business-logic behavior, especially stock checks, coupon/tax totals, Khata limits, and cancellation. Do not treat the existing `npm test` placeholder as a passing test suite.

## Commit & Pull Request Guidelines

Git history is not available in this workspace, so no established commit message pattern could be confirmed. Use a concise imperative summary (for example, `Fix stock validation for exact quantities`). Pull requests should explain the behavior change, list affected routes/modules, note manual or automated verification, and include screenshots for visible UI changes. Call out any data-store or invoice calculation changes explicitly.

## Security & Configuration

Do not commit real customer records, secrets, or production credentials. Review `config.js` for hard-coded credentials or shop-specific values before deployment, and validate request data at API boundaries. Changes to `data/db.json` affect the application’s local persistent state.
