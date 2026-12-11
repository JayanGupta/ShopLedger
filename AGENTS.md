# Repository Guidelines

## Project Structure

ShopLedger is an Express app with a vanilla JavaScript frontend. `server.js` mounts the API handlers in `routes/` and serves `public/`. Business logic and persistence live in `lib/`. The app uses `data/db.json` as its local store.

## Development Commands

- `npm install` installs the dependencies listed in `package.json`. Keep any generated lockfile local for the workshop submission.
- `npm start` serves the app at `http://localhost:3000`. Set `PORT` to use a different port.
- `node --test` runs the complete suite using Node.js's built-in test runner.
- `node --check lib/pricing.js` checks JavaScript syntax. Substitute the path you changed.

The app serves its frontend files directly and has no build step.

## Workshop Scope

- Follow the workshop's permitted file list for each of the three tickets, including test files. Make the smallest ticket-specific change that preserves the existing architecture, UI, and API contracts.
- Leave the original `data/db.json` and `package-lock.json` untouched. Avoid unnecessary dependencies, refactoring, and unrelated security changes.
- Match the existing CommonJS style, two-space indentation, single quotes, semicolons, and `camelCase` names. Reuse existing helpers where they preserve the required behavior.

## Test Workflow

1. Write and run characterization tests for the existing behavior that the ticket should preserve.
2. Reproduce the bug with isolated temporary data. Use fresh in-memory fixtures for module tests or a disposable app copy for flows that write to disk.
3. Write and run a regression test that asserts the intended behavior. Confirm it fails for the expected reason before implementing the fix.
4. After each fix, rerun all relevant tests, including the characterization and regression tests.

## Reproductions Before the Workshop Fixes

- Billing reconciliation flagged seven of eight seed orders. Order `1001` showed ₹676.90 in the ledger and ₹719.80 on the invoice.
- Selling two units from a stock of five and cancelling left stock at three. The stock check also rejected a quantity equal to the sellable stock.
- Order history sorted by day of month before comparing month and year. Submitting Meera Joshi's ₹500 payment as text produced `"1200500"` instead of `1700`.

## Reporting

Respond only in English. For every ticket, list the exact changed files, test commands and results before and after the fix, and any remaining risks. Link the workshop ticket in the PR if available.
