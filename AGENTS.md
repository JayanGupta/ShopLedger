# Repository Guidelines

This branch, `ticket-1`, starts directly from the official ShopLedger baseline `68c85a9`. Keep the ticket independent of the other workshop branches.

## Project layout

Work from the repository root. `server.js` serves `public/`, mounts the Express routers in `routes/` under `/api`, and renders invoices. Keep business logic in `lib/`. Follow the order flow in [the architecture diagram](docs/architecture.svg).

## Ticket 1 — Invoice totals

Keep the production change in `lib/invoice.js`. The printable invoice and checkout both call `pricing.computeTotals()`. Map its rows to invoice fields without recalculating GST, splitting tax again, or applying a second discount.

Test fixed totals as well as parity with checkout. Cover mixed 5% and 12% HSN rates, a single 18% rate, and the SAVE10 discount cap of ₹150. Reprinting uses the current coupon and tax configuration.

## Running tests

Use Node.js 24. Run `node --test` for the branch suite or `node --test test/invoice.test.js` for this ticket. The inherited `npm test` script is a placeholder. These tests need no server, installed dependencies, or database access.

Use `node:test` with `node:assert/strict` and synthetic in-memory fixtures. Follow the existing CommonJS style, two-space indentation, and camelCase names. Review `git diff main...HEAD` and your working changes before submission.

## Data safety

The upstream database is tracked. Never use it for tests or demonstration transactions. Keep credentials and customer records out of logs, screenshots, and patches. Use only an isolated environment with synthetic records for manual checks. The inherited export endpoint is unsafe to expose.
