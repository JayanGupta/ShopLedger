# Repository Guidelines

This branch, `ticket-3`, starts directly from the official ShopLedger baseline `68c85a9`. Keep the ticket independent of the other workshop branches.

## Project layout

Work from the repository root. `server.js` serves `public/`, mounts the Express routers in `routes/` under `/api`, and renders invoices. Keep business logic in `lib/`. Follow the order flow in [the architecture diagram](docs/architecture.svg).

## Ticket 3 — Stock and cancellation

Keep production changes in `lib/inventory.js`. In `check()`, total quantities by product ID across all lines. Allow an exact sale of the remaining sellable stock. Reject excess demand even when other products separate duplicate lines.

`reserve()` deducts physical stock. `release()` restores it by matching each line's `id` and adding `qty`. Both preserve wholesale reservations. Test pending and completed orders, then repeat cancellation to verify that the existing guard in `lib/orders.js` prevents a second restoration.

## Running tests

Use Node.js 24. Run `node --test` for the branch suite or `node --test test/inventory.test.js` for this ticket. The inherited `npm test` script is a placeholder. These tests need no server, installed dependencies, or database access.

Use `node:test` with `node:assert/strict` and synthetic in-memory fixtures. Follow the existing CommonJS style, two-space indentation, and camelCase names. Review `git diff main...HEAD` and your working changes before submission.

## Data safety

The upstream database is tracked. Never use it for tests or demonstration transactions. Keep credentials and customer records out of logs, screenshots, and patches. Use only an isolated environment with synthetic records for manual checks. The inherited export endpoint is unsafe to expose.
