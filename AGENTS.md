# Repository Guidelines

## Project Structure & Module Organization

This is a small Node.js/Express POS app. `server.js` mounts API routers from `routes/` and serves the browser UI in `public/` (`index.html`, `js/app.js`, `css/style.css`). Business logic is in `lib/`: pricing, tax, coupons, inventory, orders, Khata ledger, reports, persistence, dates, and invoice rendering. `config.js` contains shop and application settings. `data/db.json` is the local JSON store. Architecture documentation is in `docs/`.

Keep route handling in `routes/` and reusable business rules in `lib/`. When changing billing or GST behavior, review both checkout (`lib/pricing.js`, `lib/tax.js`) and printable invoice calculations (`lib/invoice.js`).

## Build, Test, and Development Commands

- `npm start` — starts the Express server at the configured port (default `3000`).
- `npm test` — currently a placeholder that exits with an error; no test suite is configured.

There is no build, lint, or formatting script in `package.json`. Do not assume tests pass until a real suite is added. Run the app locally only when your task requires it.

## Coding Style & Naming Conventions

Use the existing CommonJS style (`require` / `module.exports`), two-space indentation, and semicolons. Existing server code uses `var` and descriptive camelCase function names; match nearby code when editing. Name route files after their domain (for example, `orders.js`) and keep public assets under their existing `public/` subdirectories.

## Testing Guidelines

No test framework or test files are currently present. For changes, add focused tests when introducing a test framework, especially for totals, coupon limits, GST slabs, inventory boundaries, and Khata credit limits. Until then, document any manual checks in the pull request; avoid describing `npm test` as a passing validation command.

## Commit & Pull Request Guidelines

Git history is unavailable in this checkout, so no established commit convention could be verified. Use concise imperative subjects such as `Fix invoice GST calculation`. Pull requests should describe the user-visible change, note affected routes/modules, include relevant screenshots for UI work, and list validation performed or explain why it was not run.

## Security & Configuration Tips

Do not commit real customer or transaction data from `data/db.json`. Keep credentials and deployment-specific settings out of source control; `config.js` currently includes a hardcoded admin key and should be treated as sensitive configuration that needs review before deployment.

