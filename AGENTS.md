# Repository Guidelines

## Project Structure

`server.js` creates the Express app and mounts routers from `routes/`. Reusable logic is in `lib/`; `config.js` holds shop, tax, inventory, and coupon settings. Browser files are in `public/`. `data/db.json` is the local JSON database. `docs/` holds documentation.

## Development Commands

- `npm.cmd start` starts `server.js` on port 3000 by default (PowerShell; `PORT` overrides it).
- Run the tests with `node --test`. `npm.cmd test` is still a placeholder that exits with an error.
- No build, lint, or format scripts are configured in `package.json`.

## Code and Change Rules

- Match the existing CommonJS JavaScript style: two-space indentation, semicolons, single-quoted strings, and camelCase function and variable names.
- Write characterization tests before changing behaviour.
- Change only the modules the ticket is about; make the smallest fix that works.
- Add no dependencies.
- Tests must use in-memory data. They must never read or write `data/db.json`.
- Keep route handling in `routes/` and reusable application logic in `lib/`.

## Current Ticket

**Order history sorting and date filter are broken, and Khata settlements corrupt customer balances**

Allowed files for this ticket:
- `lib/orders.js` (list function only)
- `lib/dates.js`
- `lib/ledger.js`
- `routes/customers.js`
- `test/orders-ledger.test.js`

Do not change other files for this ticket.

## Pull Requests

Describe the behavior change and checks performed. Include screenshots for visible UI changes. Git history is unavailable in this checkout, so repository-specific commit conventions could not be confirmed.
