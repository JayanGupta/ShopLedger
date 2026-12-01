# Repository Guidelines

## Project Structure

- `server.js` initializes Express, serves `public/`, mounts the API, and serves printable invoices. `config.js` holds the port, shop details, GST slabs, and coupon rules.
- `routes/` contains the product, order, customer, and report endpoints. Put reusable business logic in `lib/`, which handles pricing, tax, invoices, inventory, Khata, and JSON persistence.
- `public/index.html`, `public/js/app.js`, and `public/css/style.css` make up the browser UI. `data/db.json` is the writable store for products, orders, customers, settlements, and audit history. See `docs/architecture.svg` for the order flow.

## Local Development

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `node server.js`. Open `http://localhost:3000` or use the port set by `PORT`. The browser assets are served directly.
- `npm test` runs a placeholder that exits with an error. The repository defines no build or lint script.

## Coding Style

Use two-space indentation, single quotes for JavaScript strings, and semicolons. Match the existing CommonJS `require` and `exports` style. Use descriptive camelCase function names such as `computeTotals` and keep route handlers focused on request handling and validation.

## Testing and Data

The repository has no automated test suite, coverage target, or test naming convention. Use disposable local data for manual checks because order placement, cancellation, and Khata settlements rewrite `data/db.json`. For pricing changes, check a mixed-GST cart, a capped coupon, and the resulting order, printable invoice, and reconciliation report. For stock or Khata changes, compare stock and balances before and after placement and cancellation. Keep customer data and admin keys out of commits and screenshots.

## Commits and Pull Requests

Recent commits use short, lowercase subjects that describe the change, such as `support hsn gst slabs and coupon maxDiscount caps`. In pull requests, summarize behavior changes and list the checks you ran. Link the issue when available and include a screenshot for visible POS or invoice changes.
