# Repository Guidelines

## Project Structure

- `server.js` configures Express, serves the browser UI, mounts the routers under `/api`, and handles printable invoices at `/orders/:id/invoice`.
- `routes/` handles HTTP requests for products, orders, customers, and reports. `lib/` contains stock, pricing, GST, invoicing, Khata, reporting, and persistence logic. `config.js` holds shop settings, tax rates, and coupon rules.
- `public/` contains the plain HTML, CSS, and browser JavaScript. `data/db.json` is the writable JSON store. See `docs/architecture.svg` for the checkout flow.

## Local Development

- `npm install` installs dependencies. `npm start` runs `node server.js`. Open `http://localhost:3000` or set `PORT` to use another port.
- The browser assets are served directly, so there is no build step.
- Use a disposable checkout or back up `data/db.json` before placing orders or recording settlements locally. Keep test transactions and real customer data out of commits.

## Coding Style

Use two-space indentation, single quotes, and semicolons in JavaScript. Follow the existing CommonJS imports and exports in server code, camelCase for functions and variables, and lowercase filenames such as `lib/inventory.js`. Keep request and response handling in routers and business rules in `lib/`. Preserve stored field names such as line-item `id` and `qty` when editing existing flows. The project has no configured linter or formatter.

## Testing

`npm test` is a placeholder that exits with an error. The repository has no test suite, test naming convention, or coverage threshold. Manually verify affected flows with disposable data and record expected versus observed results. For checkout changes, check stock and totals before and after placement and cancellation. For invoice changes, compare the printed figures with saved order totals and the GST reconciliation report.

## Commits and Pull Requests

Follow the history with short, lowercase commit subjects that describe the change, such as `invoice page for accountant`. In pull requests, summarize the behavior change, list verification steps, link the relevant issue when available, and include screenshots for visible UI or invoice changes.
