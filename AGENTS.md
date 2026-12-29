# Repository Guidelines

## Project Structure & Module Organization

- `server.js` is the Express entrypoint and serves the static POS UI from `public/`.
- `routes/` contains API routers for products, orders, customers, and reports.
- `lib/` contains domain logic for pricing, GST, coupons, inventory, orders, Khata, reports, dates, invoices, and JSON persistence.
- `config.js` holds shop settings, tax slabs, inventory defaults, coupons, and the admin key.
- `data/db.json` is the file-backed application database; treat it as mutable runtime data.
- `docs/` contains architecture documentation. There is currently no test directory.

## Build, Test, and Development Commands

Install dependencies with `npm install`.

- `npm start` — start the server on `PORT` or port `3000`.
- `node server.js` — equivalent direct server startup.
- `npm test` — currently runs a placeholder command and exits with an error; no test framework is configured.

Do not add generated dependency folders or runtime data changes to a pull request unless explicitly required.

## Coding Style & Naming Conventions

Use two-space indentation, semicolons, single-quoted strings, and the existing CommonJS style (`require`, `module.exports`, and `exports.*`). Use lower-case camelCase for functions and variables, descriptive route filenames, and keep business rules in `lib/` rather than duplicating them in routers or browser code. Preserve the existing synchronous `store.read()`/`store.write()` pattern unless the persistence design is intentionally being changed.

## Testing Guidelines

No automated framework or coverage requirement is present. For changes, manually exercise the affected API and UI paths, especially order creation, coupon totals, GST slabs, inventory changes, Khata billing, cancellation, and invoice reconciliation. Document the commands and scenarios used in the pull request.

## Commit & Pull Request Guidelines

No usable Git history is available in this workspace to establish an existing commit convention. Use concise imperative messages, such as `Fix HSN tax calculation` or `Add order cancellation validation`. Pull requests should explain the behavior change, identify affected routes/modules, include manual verification steps, call out any `data/db.json` migration or fixture impact, and include screenshots for visible UI changes.

## Security & Configuration Tips

Do not expose or commit real credentials, customer data, or production database files. Review changes involving `config.js`, `/api/admin/export`, raw HTML generation, and JSON writes for authorization, injection, and data-loss risks.
