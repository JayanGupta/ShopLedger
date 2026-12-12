# Repository Guidelines

## Project Structure

- `server.js` configures Express, serves the browser UI, mounts the `/api` routers, and serves printable invoices.
- `routes/` handles catalog, order, customer, and report requests. Put shared business rules in `lib/`, including pricing, GST, coupons, inventory, and Khata balances.
- `public/` contains plain HTML, CSS, and browser JavaScript. `config.js` holds shop settings and pricing rules. `data/db.json` is the live local datastore and the repository's sample data.

## Development Commands

- `npm install` installs Express and the other dependencies.
- `npm start` runs the app at `http://localhost:3000` by default. Restart it after editing server-side code and refresh the page after editing browser assets.
- `node --check lib/invoice.js` checks JavaScript syntax. Substitute the path you changed. There is no build step, configured linter, or working `npm test` script.

## Coding Style

Use two-space indentation, single quotes, semicolons, and camelCase for JavaScript identifiers. Match the existing CommonJS `require` and `exports` conventions. Keep routes focused on request validation and responses. Reuse the pricing calculator for cart preview and checkout, and preserve the recorded amounts when reprinting an order.

## Testing

There is no configured test suite or coverage requirement. For regression checks, use Node's built-in `node:assert/strict` with in-memory fixtures. If you add a reusable test, use a descriptive name such as `test/invoice.test.js` and run it with `node --test test/invoice.test.js`. Exercise the affected UI too. For pricing changes, compare checkout, the printed invoice, and GST Audit. For cancellation or Khata changes, verify the resulting stock counts and customer balance. Use a copy of the data for operations that write orders or settlements.

## Commits and Pull Requests

Use a short, descriptive subject such as `Fix invoice totals after coupon expiry`. Keep each PR focused, link the issue when available, describe the behavior before and after, and include verification steps. Add screenshots for visible UI changes. Review the diff for accidental changes to `data/db.json` and keep real customer data and credentials out of commits.
