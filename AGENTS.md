# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a small Node.js/Express POS and Khata ledger app. `server.js` configures Express and mounts routers. `routes/` contains API handlers; `lib/` contains pricing, tax, inventory, orders, ledger, persistence, reporting, dates, and invoice logic. `public/` holds the browser UI (`index.html`, `js/app.js`, `css/style.css`). `config.js` contains shop, tax, coupon, and inventory settings. `data/db.json` is the application’s JSON data store; treat its contents as runtime data. `docs/` contains project documentation. There is no test directory in this repository.

## Build, Test, and Development Commands

- `npm start` — starts the Express app at the configured port (3000 by default).
- `npm test` — currently exits with “no test specified”; no automated test framework is configured.

No build, lint, or formatting scripts are defined in `package.json`.

## Coding Style & Naming Conventions

Use the existing CommonJS style (`require`, `module.exports` / `exports`) and the repository’s two-space indentation. Keep route handlers in their matching `routes/*.js` module and reusable business logic in `lib/*.js`. Use lower camel case for functions and variables, and descriptive route paths such as `/orders/:id/cancel`. Keep calculations in the pricing, tax, and coupon modules rather than duplicating them in route handlers. No formatter or linter configuration is present; follow nearby code formatting.

## Testing Guidelines

Tests use Node's built-in `node:test` and `node:assert` modules in `test/`. Run the suite with `node --test`; no coverage thresholds or external test framework are configured. For calculation or state changes, cover normal cases and boundaries such as coupon caps, GST slabs, stock limits, and Khata credit limits.

## Commit & Pull Request Guidelines

Recent commits use short, lowercase, descriptive summaries (for example, “customer khata credit ledger and order cancellation”). Follow that style and describe the user-visible change. Pull requests should explain the behavior changed, list verification performed, and include screenshots for browser UI changes. Call out any changes to persisted JSON fields or pricing behavior.

## Security & Configuration Tips

Keep credentials and deployment-specific values out of source control. `config.js` currently includes an admin key and shop settings; use environment-backed configuration for secrets in deployed environments. Changes to `data/db.json` can affect live application state, so avoid using real data for local experiments.
