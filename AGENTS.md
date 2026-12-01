# Repository Guidelines

## Project Structure & Module Organization

- `server.js` is the Express entry point. It serves `public/`, mounts the JSON API under `/api`, and handles printable invoices at `/orders/:id/invoice`.
- `routes/` contains the product, order, customer, and report handlers. Keep request handling there and put reusable business logic in `lib/`. Checkout totals live in `lib/pricing.js`, with GST and coupon rules in `lib/tax.js` and `lib/coupons.js`. The printable invoice has its own calculation in `lib/invoice.js`.
- `public/` holds the HTML, browser JavaScript, and CSS. `config.js` holds shop settings. `lib/store.js` reads and writes `data/db.json`, which contains catalog, order, and Khata data.

## Development Commands

- `npm install` installs the runtime dependencies.
- `npm start` runs `node server.js`. Open `http://localhost:3000` or set `PORT` to override the default.
- `npm test` is a placeholder that exits with an error. The repository defines no build step, linter, or formatter.

## Coding Style & Naming

Use two-space indentation and match surrounding JavaScript conventions, including single-quoted strings and camelCase names such as `computeTotals`. Use CommonJS (`require`, `exports`) for server modules and plain browser JavaScript for the UI. Keep route handlers focused on HTTP validation and response handling.

## Verification

There is no configured test framework, test naming convention, or coverage threshold. Use a disposable copy of the repository for manual checks because write endpoints overwrite `data/db.json`. For billing changes, check a mixed-GST cart with a coupon and compare the preview, saved order, and printable invoice. For inventory and Khata changes, verify stock and balances after placement and cancellation.

## Commits & Pull Requests

Git history uses short, lowercase descriptions such as `invoice page for accountant`. Keep commits focused. In the PR description, summarize the behavior change and record the verification steps and results. Link the issue when one exists and attach screenshots for visible UI or invoice changes.
