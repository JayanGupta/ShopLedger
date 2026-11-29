# Repository Guidelines

## Project Structure & Module Organization

This is a small Node.js/Express POS, Khata ledger, and GST invoicing app. `server.js` wires the Express app and serves `public/` (HTML, browser JavaScript, and CSS). API handlers live in `routes/`; business logic is in `lib/` (inventory, orders, ledger, pricing, tax, coupons, reports, dates, storage, and invoices). `config.js` contains shop and business settings. `data/db.json` is the app's local data store. `docs/architecture.svg` diagrams the current architecture. There is no separate test directory.

## Build, Test, and Development Commands

- `npm start` — run the app locally at the configured port (3000 by default).
- `npm test` — currently a placeholder that exits with “no test specified”; no test suite is configured.

There is no build, lint, or formatting script. Do not assume a test command validates changes; describe any manual verification performed.

## Coding Style & Naming Conventions

Follow the existing CommonJS style (`require`, `module.exports`), use two-space indentation, semicolons, and single-quoted strings. Keep route handlers in the matching `routes/*.js` module and reusable business rules in `lib/*.js`. Use descriptive lower camelCase for functions and variables; keep API paths lowercase and resource-oriented (for example, `/api/orders`). Avoid adding dependencies for small changes.

## Testing Guidelines

No testing framework or coverage target is present. For changes, review affected route and library paths and manually exercise relevant behavior where practical. If adding tests, document the chosen framework and command; avoid implying `npm test` passes until its placeholder is replaced.

## Commit & Pull Request Guidelines

Recent history uses short, lowercase, descriptive summaries (for example, `invoice page for accountant` and `support hsn gst slabs and coupon maxDiscount caps`); no formal prefix convention is evident. Keep commits focused and summarize the user-visible or business-logic change. Pull requests should explain behavior changes, list manual checks, link related issues when available, and include screenshots for UI changes.

## Security & Data Handling

`data/db.json` contains customer and transaction data and is rewritten by the app. Preserve a backup before any manual data changes. Do not commit real customer data or secrets. `config.js` currently contains an admin key; do not copy it into documentation or logs, and use environment-based secret configuration for future deployments.
