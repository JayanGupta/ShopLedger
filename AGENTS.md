# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a Node.js/Express point of sale and Khata ledger app. `server.js` configures the HTTP app; `config.js` contains shop, tax, coupon, inventory, and port settings. API handlers are in `routes/`, with business logic in `lib/` (orders, dates, ledger, pricing, tax, inventory, invoices, and reports). The browser UI is in `public/` (`index.html`, `js/app.js`, `css/style.css`). `data/db.json` is the local data store. There is no test directory or build output directory.

## Build, Test, and Development Commands

- `npm start` starts the server at `http://localhost:3000`; set `PORT` to use another port.
- `npm test` currently prints an error and exits; no test framework is configured.
- No build, lint, or formatting scripts are defined. Dependencies are Express and body-parser.

## Coding Style & Naming Conventions

Match the existing CommonJS JavaScript: two-space indentation, semicolons, single quotes, and `var` declarations. Use camelCase for functions and variables. Name route modules for their resource, such as `routes/customers.js`, and keep reusable calculations and data transformations in focused `lib/` modules. Keep request and response handling in routes. No formatter or linter is configured.

## Testing Guidelines

Automated tests and coverage requirements are not configured. If adding a test framework, use focused cases for successful and invalid inputs and document how to run them. Until then, include manual verification steps with behavior changes; do not report the placeholder `npm test` as a passing check.

## Commit & Pull Request Guidelines

Use a short imperative commit subject, for example `Fix order date sorting`. Pull requests should describe user-visible behavior, affected modules, and verification. Include screenshots for UI changes and call out changes to the `data/db.json` structure.

## Data & Configuration

`lib/store.js` reads and rewrites `data/db.json` synchronously. Preserve the existing JSON structure when changing stored data, and avoid editing the data file for routine code changes. `PORT` can be supplied through the environment; other settings currently live in `config.js`.
