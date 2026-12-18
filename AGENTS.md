# Repository Guidelines

This branch, `ticket-2`, starts directly from the official ShopLedger baseline `68c85a9`. Keep the ticket independent of the other workshop branches.

## Project layout

Work from the repository root. `server.js` serves `public/`, mounts the Express routers in `routes/` under `/api`, and renders invoices. Keep business logic in `lib/`. Follow the order flow in [the architecture diagram](docs/architecture.svg).

## Ticket 2 — Order history and Khata

Keep stored dates in `DD/MM/YYYY`. In `lib/dates.js`, normalize comparison keys to `YYYY-MM-DD` and preserve the April fiscal year boundary. In `lib/orders.js`, limit changes to `list()`. Check inclusive and one-sided ranges, newest-first ordering, and stable ties without mutating the stored order list.

In `lib/ledger.js`, keep settlement amounts numeric. Test number and string payments, rounding, and rejection of invalid amounts without changing balances, settlement history, or the next ID. The customer route passes the request amount to `recordSettlement()`.

## Running tests

Use Node.js 24. Run `node --test` for the branch suite or `node --test test/orders-ledger.test.js` for this ticket. The inherited `npm test` script is a placeholder. These tests need no server, installed dependencies, or database access.

Use `node:test` with `node:assert/strict` and synthetic in-memory fixtures. Follow the existing CommonJS style, two-space indentation, and camelCase names. Review `git diff main...HEAD` and your working changes before submission.

## Data safety

The upstream database is tracked. Never use it for tests or demonstration transactions. Keep credentials and customer records out of logs, screenshots, and patches. Use only an isolated environment with synthetic records for manual checks. The inherited export endpoint is unsafe to expose.
