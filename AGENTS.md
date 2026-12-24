# Repository Guidelines

## Project Structure & Module Organization

This is a small Node.js/Express POS application. `server.js` is the entry point; `routes/` contains HTTP handlers; `lib/` contains business logic for orders, pricing, tax, inventory, coupons, Khata, reports, dates, storage, and invoices. The browser UI is in `public/` (`index.html`, `js/app.js`, and `css/style.css`). `config.js` holds shop and business settings, while `data/db.json` is the local application store. There is no test directory or test suite currently present.

## Build, Test, and Development Commands

- `npm start` starts the Express server on port 3000 by default; set `PORT` to override it.
- `npm test` is currently a placeholder that exits with an error (“no test specified”); it does not run tests.

No build, lint, or formatting scripts are configured. Do not treat a successful install or server start as validation of accounting behavior; exercise relevant API flows and inspect persisted data when verifying a change.

## Coding Style & Naming Conventions

Follow the existing CommonJS style (`require` and `module.exports`) and use two-space indentation. Keep route handlers thin and put reusable business rules in `lib/`. Use lowercase filenames such as `gst-reconciliation.js` only when matching established naming; current modules use short lowercase names like `orders.js`. Export descriptive functions, and preserve the existing response shape and status-code conventions unless a change intentionally updates the API.

## Testing Guidelines

There is no configured test framework or coverage target. For changes, add focused tests if introducing a test harness is part of the task; otherwise document manual checks. Cover order validation, stock changes, coupon thresholds, GST slab calculations, Khata limits, and invoice totals where relevant. Do not report `npm test` as passing: the current script is a deliberate placeholder failure.

## Commit & Pull Request Guidelines

Git history is unavailable in this checkout, so no repository-specific commit convention could be confirmed. Use a concise imperative subject, for example `Fix invoice GST slab calculation`. In pull requests, describe user-visible behavior and data changes, list verification performed, link related work where applicable, and include screenshots for UI changes.

## Security & Data Handling

Do not commit real customer or shop data. Treat `data/db.json` as mutable state and back it up before manual edits. Keep credentials and admin keys out of source control; use environment-based configuration for secrets.
