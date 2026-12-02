# Repository Guidelines

## Project structure

- `server.js` serves the browser UI, mounts the Express routers under `/api`, and handles printable invoices at `/orders/:id/invoice`.
- `routes/` contains HTTP handlers for products, orders, customers, and reports. Keep request handling there and put reusable business rules in `lib/`, which owns pricing, GST, coupons, inventory, Khata, invoices, reporting, and storage.
- `public/` contains `index.html`, browser JavaScript in `js/`, and styles in `css/`. The browser loads these assets directly.
- `config.js` holds shop settings and defaults. `data/db.json` stores products, orders, customers, settlements, and audit records. Use a disposable checkout for write-path testing to keep sample data changes out of your diff.

## Local development

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `node server.js`. Open `http://localhost:3000` unless you set `PORT`.
- `node --check routes/orders.js` checks JavaScript syntax without starting the app. Substitute the path of any changed JavaScript file. The project has no build step.

## Coding style

Use two-space indentation, single-quoted JavaScript strings, and semicolons. Follow the surrounding CommonJS style with `require()` and `exports` or `module.exports`. Use lowercase module filenames and descriptive camelCase function names such as `computeTotals` and `recordSettlement`. No formatter or linter is configured.

## Testing

There is no automated test suite, naming convention, or coverage target. `npm test` is a placeholder that exits with an error. Smoke-test the affected browser or API flow and inspect the saved record. For pricing changes, compare the checkout preview, saved order, printable invoice, and GST reconciliation report. Include a mixed-GST cart and a capped coupon. For inventory or Khata changes, verify the saved quantities or balance after placement and cancellation.

## Commits and pull requests

Follow the history’s short, descriptive, mostly lowercase commit subjects, such as `express routes for products and orders`. Describe the behavior change and verification steps in the PR. Link the relevant issue when available and include a screenshot for visible POS or invoice changes. Call out changes that affect existing order records or printed totals.
