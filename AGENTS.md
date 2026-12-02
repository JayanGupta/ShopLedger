# Repository Guidelines

## Project Structure & Module Organization

- `server.js` starts Express, serves `public/`, mounts the four routers in `routes/` under `/api`, and serves `GET /orders/:id/invoice`.
- `lib/` holds checkout pricing, GST and coupons, inventory, orders, Khata, reporting, invoice rendering, dates, and JSON persistence. Keep HTTP handling in `routes/` and reusable business rules in `lib/`.
- `public/` contains the browser UI: `index.html`, `css/style.css`, and `js/app.js`. `config.js` holds shop settings, GST rates, and coupon rules. `data/db.json` is the tracked starting data and the runtime datastore.

## Build, Test, and Development

- `npm install` installs Express and body-parser.
- `npm start` runs `node server.js`. Open `http://localhost:3000` or set `PORT` to use another port. There is no build step.
- `npm test` currently exits with an error by design. There is no configured test framework, test naming convention, or coverage threshold.

## Coding Style & Naming

Match nearby JavaScript: two-space indentation, single quotes, semicolons, and CommonJS (`require`, `exports`, `module.exports`). Use descriptive camelCase names such as `computeTotals` and lowercase module filenames such as `routes/orders.js`. Keep the browser code in plain JavaScript. No formatter or linter is configured.

## Verification

Use a disposable checkout or copy for manual checks because order and settlement requests rewrite `data/db.json`. For pricing changes, verify a mixed-GST cart with a coupon and compare the preview, saved order, printable invoice, and reconciliation report. Checkout and invoice calculations are separate. For inventory or Khata changes, check stock and customer balances before and after placing and cancelling an order. Record the scenarios and results in your PR.

## Commits & Pull Requests

Follow the existing short, lowercase commit subjects, such as `support hsn gst slabs and coupon maxDiscount caps`. Keep each PR focused. Describe the behavior change, link the issue if one exists, and include screenshots for visible UI or invoice changes. Leave local order and settlement data out of the diff.
