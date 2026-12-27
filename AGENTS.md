# Repository Guidelines

## Project Structure

`server.js` serves `public/`, mounts four routers under `/api`, and handles `GET /orders/:id/invoice` directly. Keep HTTP validation in `routes/` and business rules in `lib/`. Edit the UI in `public/index.html`, `public/js/app.js`, and `public/css/style.css`. See the [architecture diagram](docs/architecture.svg).

## Development and Testing

Run commands from the repository root.

- `npm install` installs Express and body-parser. `npm start` serves the app at `http://localhost:3000` unless `PORT` overrides it. No build step is needed.
- `node --test` runs all 35 tests. `npm test` is a placeholder that exits with code 1.
- Run one file with `node --test test/inventory.test.js`. Use `node:test`, strict `node:assert` assertions, and in-memory fixtures. Use a disposable copy for manual transactions because `lib/store.js` rewrites `data/db.json` in full.

| Test file | Tests | Coverage |
| --- | ---: | --- |
| `test/inventory.test.js` | 9 | Stock limits and cancellation |
| `test/invoice.test.js` | 5 | Coupons, GST and checkout parity |
| `test/order-creation.test.js` | 6 | Status validation, reprints and same-day sorting |
| `test/orders-ledger.test.js` | 15 | Date ranges, fiscal years and settlements |

## Order and Ledger Rules

- Accept only `pending` or `completed` at creation. Omitted status defaults to `completed`. Reject other values before charging Khata or deducting stock.
- Sum repeated lines per product. Allow the full sellable quantity (`stock - reserved`). Cancellation restores physical stock once, preserves wholesale reservations and reverses any Khata debit.
- Compare stored `DD/MM/YYYY` dates using `YYYY-MM-DD` keys. Include both filter endpoints. Sort by date descending, then ID descending.
- Convert settlement strings to numbers. Reject nonpositive, nonfinite or sub-paise amounts before changing balances or settlement IDs.

## Pricing and Reprints

In `lib/pricing.js`, `computeTotals()` allocates capped discounts proportionally before applying each line’s HSN rate from `config.tax`. Save the result as `order.pricing`, including CGST, SGST, totals and per-line discounts, rates and taxes in `order.pricing.lines`.

`lib/invoice.js` reads this snapshot for reprints. For older orders with recorded tax, preserve billed totals and reconstruct lines using the saved discount and frozen `config.legacyTax`. If reconstructed GST differs from saved tax, mark the breakdown unavailable. Check `GET /api/reports/gst-reconciliation` for tax and total differences.

## Style and Pull Requests

Use CommonJS, two-space indentation, single quotes, semicolons, lowercase filenames and camelCase identifiers. Use imperative commit subjects. Link related issues, report test results and include screenshots or billing examples when relevant. Redact customer data and credentials.
