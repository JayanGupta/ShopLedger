# Repository Guidelines

## Project Structure

- `server.js` wires up Express, serves `public/`, and handles the printable invoice route. The four routers in `routes/` are mounted under `/api`.
- `lib/` holds pricing, GST, inventory, order dates, Khata, reporting, and JSON persistence. `config.js` holds shop settings and business rules. `data/db.json` holds application state.
- `public/index.html`, `public/css/style.css`, and `public/js/app.js` make up the browser UI. See [the architecture diagram](docs/architecture.svg) for the order flow.

## Development Commands

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `node server.js`. Open `http://localhost:3000` or set `PORT` to use a different port.
- `node --check lib/pricing.js` checks syntax without starting the app. Run it on each changed JavaScript file.
- `npm test` currently exits with a placeholder error. The project has no build step.

## Coding Style

Use two-space indentation, single quotes, and semicolons. Match the existing CommonJS style with `require` and `exports`. Use camelCase for functions such as `computeTotals` and lowercase filenames such as `pricing.js`. Keep HTTP handling in `routes/` and reusable logic in `lib/`. No linter or formatter is configured.

## Change Rules

- Add characterization tests before changing behaviour. Prefix tests that pin a known bug with `CURRENT BEHAVIOUR:`.
- Touch only the ticket's modules and the tests needed for it. Make the smallest fix and add no dependencies.
- Tests must use in-memory fixtures and must never read or write `data/db.json`.

## Current Ticket

Order date sorting and filtering, and Khata settlement amounts. Allowed source files are `lib/orders.js` (`list()` only), `lib/dates.js`, `lib/ledger.js`, and `routes/customers.js`.

## Testing and Data

Use Node’s built-in `node:test` and `node:assert/strict`, name files `test/<module>.test.js`, and run `node --test`. There is no coverage threshold.

Use in-memory fixtures for business logic and a disposable project copy for manual tests that write to `data/db.json`. Check date ranges across month boundaries, verify numeric and string settlement inputs, and compare checkout and printed totals for mixed GST slabs and capped coupons. Keep customer records and export credentials out of test fixtures and PR screenshots.

## Commits and Pull Requests

Recent commits use short, lowercase subjects without a type prefix, such as `invoice page for accountant`. Keep each subject focused on the affected behavior. In the PR, summarize the change, link the issue when available, and list the checks you ran. Include screenshots for visible UI or invoice changes and describe any effects on stored orders or balances.
