# Repository Guidelines

## Project Structure & Module Organization

This Node.js/Express app has `server.js` and `config.js` at the root. Browser assets are in `public/`, persistent data is in `data/db.json`, and architecture documentation is in `docs/`. Tests use in-memory objects under `test/`.

### Routes
- `routes/customers.js` serves Khata customers and records settlements.
- `routes/orders.js` handles order placement, lookup, and cancellation.
- `routes/products.js` serves products and coupons.
- `routes/reports.js` serves dashboard, pricing preview, GST reconciliation, and admin export.

### Library Modules
- `lib/coupons.js` normalizes and validates discounts.
- `lib/dates.js` formats and compares date keys.
- `lib/inventory.js` checks, reserves, restores, and summarizes stock.
- `lib/invoice.js` computes and renders printable invoices.
- `lib/ledger.js` updates customer balances and settlements.
- `lib/orders.js` adds, finds, lists, and cancels orders.
- `lib/pricing.js` computes checkout totals.
- `lib/reports.js` builds dashboard and reconciliation reports.
- `lib/store.js` reads and writes the JSON store and audit log.
- `lib/tax.js` resolves GST rates and splits CGST/SGST.

## Build, Test, and Development Commands

- `node --test` runs the test suite.
- `npm start` runs the app (`node server.js`); the default port is 3000 and can be changed with `PORT`.
- `npm test` is currently a placeholder that prints “Error: no test specified” and exits with failure.

## Coding Style & Naming Conventions

Follow the existing CommonJS style, two-space indentation, semicolons, single-quoted strings, and `camelCase` names. Use lowercase descriptive filenames. No formatter or linter is configured.

## Testing Guidelines

Tests use Node's built-in test runner and strict assertions. Inventory tests are in `test/inventory.test.js`. Test business logic with in-memory data; tests must never read or write `data/db.json`.

## Rules

1. Write characterization tests before changing behaviour.
2. Change only the module(s) the ticket is about.
3. Tests never read or write `data/db.json`; use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current Ticket

Reported issue: Cannot sell the last sellable unit in stock, and cancelling an order never restores stock. Allowed files: `lib/inventory.js`, `test/inventory.test.js`. The inspected implementation currently allows ordering exactly the sellable quantity, and cancellation restores stock once; `test/inventory.test.js` asserts these behaviors. Verify the reported failure before changing code.

## Commit & Pull Request Guidelines

Use a short imperative commit subject. Describe behavior and data impacts in pull requests, report test/verification results, link issues when available, and add screenshots for browser UI changes.

## Security & Data Handling

Keep real customer data and credentials out of commits. Avoid changing local records in `data/db.json`. Review authentication and export access when changing API routes.
