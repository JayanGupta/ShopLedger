# Repository Guidelines

## Project Structure & Module Organization

This is a small Node.js/Express POS and Khata ledger app. `server.js` wires middleware and routes; `config.js` holds shop, tax, coupon, and inventory settings. HTTP handlers live in `routes/`; business logic and JSON persistence live in `lib/` (`pricing.js`, `tax.js`, `coupons.js`, `orders.js`, `ledger.js`, `inventory.js`, `invoice.js`). The browser UI is in `public/` (`index.html`, `js/app.js`, `css/style.css`). `data/db.json` is the application data store. There is currently no test directory or test framework.

## Build, Test, and Development Commands

- `npm start` — run the Express app with `node server.js` (default port 3000; `PORT` overrides it).
- `npm test` — currently a placeholder that exits with “Error: no test specified”; do not treat it as a passing test suite.

There is no build or lint script. Use an existing Node.js/npm installation with dependencies available before starting locally. Avoid committing runtime edits to `data/db.json`.

## Coding Style & Naming Conventions

Follow the existing CommonJS JavaScript style: `var`, semicolons, single quotes, and two-space indentation. Use lower camel case for functions and variables; keep filenames lowercase (for example, `gst-reconciliation` route paths). Keep route handlers thin and put reusable rules in `lib/`. Preserve the established `round2` behavior where monetary rounding applies. No formatter or linter is configured.

## Testing Guidelines

No automated tests or coverage requirements are configured. For changes, manually verify affected flows in the browser/API and record the steps and outcomes. Pricing or tax changes should check mixed HSN slabs, coupon caps/minimums, and invoice reconciliation; ledger or stock changes should check credit limits, settlements, and cancellations. Do not claim `npm test` passed until a real test suite exists.

## Commit & Pull Request Guidelines

Recent history uses short, descriptive, lowercase summaries (for example, `support hsn gst slabs and coupon maxDiscount caps`); follow that style. PRs should explain behavior changes, include verification steps, note impacts on stored JSON data, and include screenshots for UI changes. Call out pricing, GST, ledger, or inventory effects explicitly.

## Security & Data

Treat `data/db.json` as persistent business data; back it up before any manual data operation. Keep secrets and deployment-specific values out of source control; `config.js` currently contains an admin key, so do not copy or expose it in logs or examples. Validate request data at route boundaries and keep invoice/customer output safely escaped.
