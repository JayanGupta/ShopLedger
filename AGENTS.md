# Repository Guidelines

## Project Structure

- `server.js` configures Express, serves the browser UI, mounts the `/api` routers, and handles printable invoices. `config.js` defines shop settings, GST slabs, coupon rules, and inventory defaults.
- `routes/` handles product, order, customer, and report requests. `lib/` owns business rules and persistence. Keep reusable pricing and tax calculations in the existing pricing and tax modules.
- `public/` contains the HTML, browser JavaScript, and CSS. `test/` contains regression tests, and `docs/architecture.svg` maps the application and checkout flow.

## Local Development

Run these commands from the project root.

- `npm install` installs the declared Express and body-parser dependencies.
- `npm start` runs `node server.js` and serves the app on port 3000 by default. Use a disposable copy for checkout or settlement exercises because these actions write to the database.
- `node --test` runs the test suite. Use `node --test test/invoice.test.js` to run the invoice tests alone. The `npm test` script runs the full suite. The app serves its static assets directly and has no build script.

## Coding and Testing

Use two-space indentation, single quotes, and semicolons to match the existing JavaScript. Server modules use CommonJS. Use camelCase for functions and variables and follow the existing lowercase module filenames.

Trace the code before editing. Work on one ticket at a time and keep changes small. Write a failing regression test before fixing a bug, then run the suite after each fix. Put tests in `test/<feature>.test.js` and use `node:test` and `node:assert` with names that describe the behavior. Keep valid baseline assertions and avoid adding dependencies.

Treat the original `data/db.json` as read-only. Use in-memory fixtures or a disposable copy for tests that need to write data.

## Commits and Pull Requests

Use a short, imperative subject such as “Sort orders by calendar date.” Link the ticket, explain the behavior change, and report the checks you ran. Include screenshots when they help reviewers verify a visible change.
