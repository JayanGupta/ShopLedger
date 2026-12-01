# Repository Guidelines

## Project Structure & Module Organization

- `server.js` is the Express entry point. It serves the browser UI, mounts the four routers in `routes/` under `/api`, and handles printable invoices at `/orders/:id/invoice`.
- Keep HTTP handling in `routes/` and business logic in `lib/`. Checkout uses `lib/pricing.js`, `lib/tax.js`, and `lib/coupons.js`. Printable invoices recalculate figures in `lib/invoice.js`, which the GST reconciliation report also uses.
- Browser assets live in `public/` as plain HTML, CSS, and JavaScript. `config.js` holds shop, GST, coupon, and inventory settings. `lib/store.js` reads and rewrites `data/db.json`. See [the architecture diagram](docs/architecture.svg) for the order flow.

## Development Commands

Run these from the repository root:

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `server.js`. Open `http://localhost:3000` or set `PORT` to use another port.
- `node --check routes/orders.js` checks JavaScript syntax without executing the file. Substitute any changed JavaScript path.

The app serves its source assets directly. There is no build step.

## Coding Style & Naming

Use two-space indentation, single quotes, semicolons, and descriptive camelCase names such as `computeTotals`. Follow the surrounding CommonJS `require()` and `exports` patterns and keep formatting changes focused. No linter or formatter is configured.

## Testing Guidelines

`npm test` is a placeholder that exits with status 1. The repository has no configured test framework, test naming convention, or coverage threshold. For checkout changes, verify preview, saved order totals, printable invoices, and GST reconciliation with a mixed-HSN cart and a coupon. For stock or Khata changes, exercise order placement and cancellation. Use a disposable checkout for write-path checks because they modify `data/db.json`.

## Commits & Pull Requests

Git history uses short, lowercase, change-focused subjects, such as `invoice page for accountant`. In pull requests, summarize the behavior change, list the checks performed, link any relevant issue, and include screenshots for visible UI or invoice changes.
