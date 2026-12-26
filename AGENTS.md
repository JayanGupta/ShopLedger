# Repository Guidelines

## Project Structure

- `server.js` starts Express, serves the browser app, mounts API routes under `/api`, and renders printable invoices at `/orders/:id/invoice`.
- `routes/` handles HTTP requests for products, orders, customers, and reports. Keep business rules in `lib/`, such as stock checks in `lib/inventory.js` and checkout calculations in `lib/pricing.js`.
- `public/index.html`, `public/js/app.js`, and `public/css/style.css` contain the browser interface.
- `config.js` defines shop settings, GST rates, and coupons. `lib/store.js` reads and writes the tracked database at `data/db.json`. Keep regression tests in `test/`.

## Development Commands

Run these commands from the repository root with Node.js 18 or later. The app serves static files directly, so there is no build step.

- `npm install` installs Express and body-parser.
- `npm start` serves the app at http://localhost:3000. Set `PORT` to override the default.
- `node --test` runs the full suite. On this branch, `npm test` is a placeholder.

## Coding Style

Use two-space indentation, semicolons, and single quotes in JavaScript. Follow the surrounding CommonJS style with `require`, `exports`, and named functions such as `getSellableStock`. Use camelCase for JavaScript identifiers and kebab-case for CSS classes. Match nearby formatting. The project has no configured linter or formatter.

## Testing

Use `node:test` and `node:assert/strict` in files named `test/<feature>.test.js`. Run one file with `node --test test/order-history.test.js`. Add a regression test for each bug, confirm it fails before the fix, then rerun the suite. Use fresh in-memory fixtures for orders and payments so tests leave `data/db.json` intact. Cover boundary cases such as date ranges across New Year and invalid settlement amounts. No numeric coverage threshold is configured.

## Commits and Pull Requests

Keep each commit focused. Git history uses short, descriptive subjects such as `customer khata credit ledger and order cancellation`. Open one pull request per issue. Explain the bug, the fix, and how you verified it. Link the issue with `Fixes #2` and include screenshots for visible UI changes. Review the staged diff for incidental database or lockfile changes before committing.
