# Repository Guidelines

## Project Structure

- `server.js` starts Express, serves the browser UI, mounts the API routers, and handles printable invoice requests.
- `routes/` contains product, order, customer, and report endpoints. Put shared business logic in `lib/`, which handles pricing, GST, coupons, inventory, Khata balances, invoices, and persistence.
- `public/index.html`, `public/css/style.css`, and `public/js/app.js` make up the browser UI. `config.js` holds shop settings, tax rates, and coupon rules. `data/db.json` holds the catalog, orders, customer accounts, settlements, and audit log.

## Local Development

- `npm install` installs Express and body-parser.
- `npm start` runs `node server.js`. Open `http://localhost:3000` or set `PORT` to use another port.
- `npm test` runs a placeholder that exits with an error. The app serves static assets directly and has no build step.

## Coding Style

Use two-space indentation, single quotes, and semicolons in JavaScript. Follow the existing CommonJS style with `require()` and `exports`. Keep module filenames lowercase and use descriptive camelCase names such as `computeTotals`. Keep request handling in routes and reuse helpers in `lib/`. There is no configured linter or formatter.

## Testing and Data

The repository has no test framework, test naming convention, or coverage requirement. Use a disposable checkout or data copy for manual checks. Orders, cancellations, and settlements rewrite `data/db.json`; keep local test transactions out of commits.

For pricing changes, compare the cart preview, saved order, and printable invoice using a mixed-HSN cart and a capped coupon such as `SAVE10`. Checkout and invoices calculate their figures separately. For order or Khata changes, check stock and customer balances before and after the affected operation.

## Commits and Pull Requests

Recent commits use short, lowercase descriptions such as `support hsn gst slabs and coupon maxDiscount caps`. Keep commits focused. In a PR, describe the behavior change, list the checks you ran, and link the issue if one exists. Include screenshots for visible changes to the POS or printable invoice, and call out changes to saved data or billing calculations.
