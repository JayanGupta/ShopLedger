# Repository Guidelines

## Project Structure & Module Organization

This is a small Node.js/Express point-of-sale and Khata ledger app. `server.js` starts the app and mounts the API; `routes/` contains Express handlers; `lib/` contains storage, order, pricing, tax, coupon, inventory, ledger, date, invoice, and report logic. Browser assets live in `public/` (`index.html`, `js/app.js`, and `css/style.css`). `config.js` holds shop, tax, inventory, and coupon settings. `data/db.json` is the local JSON database. Architecture documentation is in `docs/`. There is no test directory or test framework currently configured.

## Build, Test, and Development Commands

- `npm start` runs `node server.js` on port 3000 by default; set `PORT` to override it.
- `node server.js` starts the same local server directly.
- `npm test` is currently a placeholder that exits with an error; do not treat it as a passing test suite.

There is no build, lint, or formatting script in `package.json`. Install dependencies with the project's existing package manager and lockfile when available; do not commit generated dependency directories.

## Coding Style & Naming Conventions

Follow the existing CommonJS style: `require(...)`, `module.exports` or `exports.name`, `var` declarations, semicolons, and two-space indentation. Use lower camelCase for functions and variables; route and library filenames are lowercase (`routes/orders.js`, `lib/pricing.js`). Keep HTTP handling in `routes/` and reusable business rules in `lib/`. Preserve monetary rounding behavior and validate request data at API boundaries.

## Testing Guidelines

No automated test framework or coverage target is configured. For changes to order totals, coupons, tax slabs, inventory, or Khata, manually verify representative API cases and ensure stored order totals and printable invoice figures remain consistent. Add focused automated tests when introducing a test framework; name tests after the module or behavior they cover.

## Commit & Pull Request Guidelines

Recent commits use short, lowercase, descriptive summaries (for example, `customer khata credit ledger and order cancellation`); no strict prefix convention is evident. Use a concise imperative summary. Pull requests should explain the behavior change, note affected routes/data, include verification steps, and attach screenshots for visible UI changes. Call out any data migration or invoice/tax impact.

## Security & Configuration

Keep secrets and environment-specific values out of source control. `config.js` currently includes an admin key and shop settings; use environment configuration for deployment secrets. Treat `data/db.json` as application data and avoid committing real customer information.
