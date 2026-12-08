# Repository Guidelines

## Project Structure and Module Organization

- `server.js` is the Express entry point. It serves the static UI, mounts API routers under `/api`, and handles printable invoices at `/orders/:id/invoice`.
- `routes/` handles HTTP requests. Put business rules in `lib/`, alongside the existing pricing, tax, inventory, Khata, and reporting modules.
- `public/index.html`, `public/css/style.css`, and `public/js/app.js` make up the browser UI. See [the architecture diagram](docs/architecture.svg) for the order flow.
- `config.js` holds shop, tax, coupon, and inventory settings. `lib/store.js` reads and rewrites `data/db.json`, which holds the catalog, orders, customer balances, settlements, and audit history.

## Local Development

- Run `npm install` to install dependencies. Use `npm ci` when a lockfile is available.
- `npm start` runs `node server.js`. Open `http://localhost:3000` or set `PORT` to use a different port.
- The browser assets are served directly. There is no build step or configured lint command.

## Coding Style and Naming

Match the surrounding JavaScript. Use two-space indentation, single-quoted strings, camelCase identifiers, and lowercase module names such as `lib/pricing.js`. Server code uses CommonJS with `require()` and `exports` or `module.exports`. Keep route handlers focused on request handling and responses.

## Testing Guidelines

Run `node --test` for the in-memory tests in `test/*.test.js`. The suite uses Node's built-in test runner and assertions. The `npm test` script is still a placeholder. Use a disposable copy for manual checks because checkout, cancellation, and settlements rewrite the JSON database. For pricing changes, compare preview, saved order totals, printable invoice, and GST reconciliation using a mixed-HSN cart with and without a coupon. For order changes, check stock and Khata balances before and after placement and cancellation.

## Commits and Pull Requests

Use a short Conventional Commit subject such as `fix(invoice): align totals with checkout`. In the PR, explain the behavior change, link the issue when available, and include verification steps and results. Add screenshots for visible UI or print changes. Keep temporary database edits and customer data out of the diff.
