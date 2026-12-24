# Repository Guidelines

## Project Structure

- `server.js` serves the browser UI, mounts the four routers in `routes/` under `/api`, and handles printable invoices.
- `lib/` holds inventory, pricing, GST, orders, Khata, reporting, and JSON storage. `config.js` holds shop settings and business rules. `data/db.json` holds application state.
- `public/index.html`, `public/css/style.css`, and `public/js/app.js` make up the browser UI. See [the architecture diagram](docs/architecture.svg) for checkout and cancellation.

## Local Development

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `node server.js`. Open `http://localhost:3000` or set `PORT` to use a different port.
- `node --check lib/inventory.js` checks syntax without starting the app. Run it for each changed JavaScript file.
- `npm test` currently exits with a placeholder error. There is no build step.

## Coding Style and Change Scope

Use two-space indentation, single quotes, and semicolons. Follow CommonJS conventions with `require` and `exports`, camelCase function names, and lowercase filenames. Keep HTTP handling in `routes/` and business logic in `lib/`. No linter or formatter is configured.

Write characterization tests before changing behaviour. Prefix cases that capture a known bug with `CURRENT BEHAVIOUR:`. Make the smallest fix within the ticket's allowed files and add no dependencies.

## Current Ticket

Checkout rejects the last sellable unit, and cancelling an order never restores stock.

Allowed files are `lib/inventory.js`, `lib/orders.js` (`cancel()` only), and `test/inventory.test.js`.

## Testing and Data

This checkout has no automated suite or coverage threshold. Put new tests in `test/<module>.test.js`, use `node:test` and `node:assert/strict`, and run `node --test`.

Use in-memory test fixtures. Tests must never read or write `data/db.json`. Use a disposable project copy for manual flows that save records. For stock changes, check quantity boundaries, duplicate lines, and cancellation effects on `stock` and `reserved`. Keep customer records and export credentials out of fixtures and screenshots.

## Commits and Pull Requests

Git history uses short, lowercase subjects without type prefixes, such as `invoice page for accountant`. Keep each subject focused on one change. In pull requests, summarize the behaviour change, link the issue when available, and list the checks run. Include screenshots for visible changes and describe any effects on stored records or balances.
