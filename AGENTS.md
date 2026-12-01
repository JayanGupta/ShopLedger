# Repository Guidelines

## Project Structure

- `server.js` configures Express, serves `public/`, mounts the `/api` routers, and serves printable invoices.
- `routes/` handles products, orders, customers, and reports. Keep HTTP handling there and put reusable business logic in `lib/`.
- `public/` contains the browser UI in `index.html`, `js/app.js`, and `css/style.css`. There is no frontend build step.
- `config.js` holds shop settings, GST rates, and coupon rules. `lib/store.js` reads and writes `data/db.json`. See `docs/architecture.svg` for the module map and order flow.

## Local Development

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `node server.js`. Open `http://localhost:3000` or set `PORT` to use a different port.
- `npm test` is a placeholder that exits with an error. There is no configured build, lint, or formatting command.

Use a disposable checkout for manual tests that place or cancel orders or record settlements. These actions modify `data/db.json`. Keep local transaction changes and real customer data out of commits.

## Coding Style

Match the surrounding JavaScript with two-space indentation, single-quoted strings, semicolons, and camelCase names such as `computeTotals`. Follow the existing CommonJS `require()` and `exports` conventions in server modules. Keep browser code compatible with the plain JavaScript served from `public/`.

## Testing

The repository has no automated test suite, test naming convention, or coverage target. For billing changes, check a mixed-GST cart with and without a coupon. Compare the checkout preview, saved order, printable invoice, and GST reconciliation report. Checkout and invoice calculations currently differ, so record the expected figures for each affected path. For order or Khata changes, also verify stock and customer balance updates.

## Commits and Pull Requests

Git history is unavailable in this copy, so no project-specific commit convention could be verified. Use a short, imperative subject such as `Fix GST rounding on discounted lines`. In the pull request, describe the behavior changed and what you verified. Link the issue when available and include screenshots for browser or invoice layout changes.
