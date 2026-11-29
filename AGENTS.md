# Repository Guidelines

## Project Structure

- `server.js` starts Express, serves `public/`, mounts the API under `/api`, and serves printable invoices.
- `routes/` handles HTTP requests for products, orders, customers, and reports. Keep business rules in `lib/`, which contains inventory, pricing, GST, Khata, invoicing, and persistence logic.
- `public/index.html`, `public/js/app.js`, and `public/css/style.css` form the browser UI. `config.js` holds shop settings, GST rates, coupons, and inventory defaults.
- `data/db.json` is the tracked datastore. See `docs/architecture.svg` for the checkout flow.

## Local Development

Run commands from the repository root.

- `npm install` installs Express and body-parser.
- `npm start` runs `node server.js`. Open `http://localhost:3000` by default. Set `PORT` to use another port.
- `npm test` is a placeholder that exits with an error. There is no build or lint script.

## Coding Style

Use two spaces for indentation, single quotes, and semicolons. Follow the surrounding CommonJS style with `require()`, `module.exports`, and `exports`. Use camelCase for functions and variables and lowercase filenames such as `inventory.js`. Keep route handlers focused on HTTP handling and reuse the helpers in `lib/`. The repository has no configured formatter or linter.

## Testing Changes

There is no committed test suite, test naming convention, or coverage target. Verify affected flows manually in a disposable checkout, since orders and settlements rewrite `data/db.json`. Keep local transactions and customer data out of commits. For inventory changes, check stock before and after placing and cancelling an order. Saved lines identify products by `id` and use `qty`, while product records track `stock` and `reserved`. For pricing changes, compare checkout totals with the saved order and printable invoice.

## Commits and Pull Requests

Git history uses short, lowercase subjects without prefixes, such as `support hsn gst slabs and coupon maxDiscount caps`. Keep each commit focused. In pull requests, explain the behavior change, list the verification steps and results, link the relevant issue when available, and include screenshots for visible UI changes.
