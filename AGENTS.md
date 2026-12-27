# Repository Guidelines

## Project Structure & Module Organization

This is a small Node.js/Express POS app. `server.js` wires the app and serves `public/`; `routes/` contains API handlers; `lib/` contains pricing, tax, inventory, ledger, order, persistence, and reporting logic. `config.js` holds shop, coupon, GST, and inventory settings. `public/` contains the HTML, CSS, and browser JavaScript. `data/db.json` is the local JSON store. `docs/` contains project documentation and diagrams. No test directory is currently present.

## Build, Test, and Development Commands

- `npm start` — start the local Express server on `PORT` or port 3000.
- `npm test` — currently a placeholder that exits with an error; there is no test suite configured.

There is no build, lint, or formatting script defined in `package.json`. Avoid adding generated artifacts or dependencies without updating the project scripts and documentation.

## Coding Style & Naming Conventions

Follow the existing CommonJS style (`require` and `module.exports`) and the repository’s two-space indentation. Use descriptive camelCase names for functions and variables, and keep route handlers thin by placing reusable business logic in `lib/`. Match surrounding files: this codebase mostly uses `var`, function expressions, and explicit `round2()` helpers for currency calculations. No formatter or linter is configured.

## Testing Guidelines

No framework, coverage target, or test naming pattern is established. For new behavior, add focused tests when introducing a test framework, especially around totals, GST slabs, coupon limits, stock boundaries, and invoice reconciliation. Do not treat the current `npm test` placeholder as verification.

## Commit & Pull Request Guidelines

Git history is unavailable in this checkout, so no repository-specific commit convention can be confirmed. Use short imperative subjects (for example, `Fix GST slab calculation`). Pull requests should explain the user-visible change, note relevant routes or data changes, include verification steps, and attach screenshots for UI changes.

## Security & Configuration

Do not commit real customer data or secrets. Treat `data/db.json` as persistent business data; preserve existing records when changing its structure. Keep credentials out of `config.js`, and validate request input at route boundaries. When changing pricing or tax behavior, keep checkout and invoice calculations aligned and describe any data migration needed.
