# Repository Guidelines

## Project Structure

- `server.js` starts Express, serves `public/`, mounts the `/api` routers, and serves printable invoices at `/orders/:id/invoice`.
- `routes/` contains HTTP handlers for products, orders, customers, and reports. Keep business rules in `lib/`, which handles pricing, GST, coupons, inventory, Khata, invoices, reporting, and persistence.
- `public/` contains plain HTML, CSS, and browser JavaScript. `config.js` holds shop settings and business defaults. `data/db.json` is the mutable datastore for stock, orders, customer accounts, settlements, and audit entries.
- See `docs/architecture.svg` for the module map and order placement flow.

## Local Development

- `npm install` installs dependencies. The repository has no lockfile.
- `npm start` runs `node server.js`. Open `http://localhost:3000` or set `PORT` to use a different port.
- `npm test` exits with a placeholder error. There is no build, lint, or format script.

## Coding Style

Use two-space indentation, single quotes, and semicolons in JavaScript. Match the existing CommonJS imports and exports, `var` declarations, and function expressions. Use camelCase for variables and functions and lowercase filenames such as `routes/orders.js`. Keep request parsing in route handlers and reuse library functions for shared rules.

## Testing and Data

There is no automated test suite, naming convention, or coverage target. Use a disposable checkout for manual checks because order placement, cancellation, and settlements write to `data/db.json`. For pricing changes, compare the cart preview, saved order, printable invoice, and GST reconciliation report. For inventory or Khata changes, verify the before-and-after stock or balance and check the cancellation path. Keep local test transactions and real customer data out of commits.

## Commits and Pull Requests

Follow the history’s short, lowercase commit subjects, such as `support hsn gst slabs and coupon maxDiscount caps`. In pull requests, explain the behavior change and how you verified it. Link the relevant issue when available, include screenshots for visible UI changes, and show before-and-after figures for pricing or invoice changes.
