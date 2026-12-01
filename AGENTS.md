# Repository Guidelines

## Project Structure and Module Organization

ShopLedger is a Node.js and Express point-of-sale app with a Khata credit ledger and printable GST invoices. `server.js` serves the browser UI from `public/`, mounts the API routers in `routes/`, and serves the printable invoice. Keep business rules in `lib/` and use `lib/store.js` for persistence. Shop details, GST slabs, and coupon rules live in `config.js`. The runtime database is `data/db.json`.

## Build, Test, and Development Commands

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `node server.js`. Open http://localhost:3000 or set `PORT` to use another port. The UI is served directly and requires no build step.
- `npm test` runs a placeholder that exits with status 1. The repository has no configured test suite.

## Coding Style and Naming Conventions

Use two-space indentation, single quotes for JavaScript strings, and semicolons. Follow the surrounding CommonJS style with `require()`, `exports`, and `module.exports`. Use lowercase module filenames such as `lib/pricing.js` and camelCase function names such as `computeTotals()`. Keep route handlers focused on requests and responses. The repository has no configured linter or formatter.

## Verification

Use a disposable checkout or back up the local database before manual checks that change records. For order changes, try a valid order and a rejected request, then verify the saved order, stock, and any Khata balance changes. For pricing changes, compare the cart preview, saved order, and printable invoice using mixed GST slabs and a capped coupon. Record the observed results in the pull request. The repository has no test-file naming convention or coverage threshold.

## Commits and Pull Requests

Follow the Git history with short, lowercase summaries that describe the change, for example `express routes for products and orders`. Explain what changed and how you verified it. Link a related issue when available and include screenshots for visible UI or invoice changes. Keep local database edits and real customer data out of commits.
