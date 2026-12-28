# Repository Guidelines

## Project Structure

ShopLedger is an Express application for billing, inventory, and customer ledgers. Start with `server.js` to see how the app serves `public/`, mounts routers under `/api`, and handles printable invoices.

- Use `routes/` for HTTP requests and responses involving orders, products, customers, and reports.
- Keep reusable business rules in `lib/`. For example, check `lib/pricing.js` for price calculations and `lib/ledger.js` for balance changes.
- Edit `public/index.html`, `public/js/app.js`, and `public/css/style.css` for browser changes.
- Use `lib/store.js` to read and write `data/db.json`. Writes replace the entire file.

## Local Development

Run these commands from the directory containing `package.json` with Node.js and npm installed.

- `npm install` installs dependencies.
- `npm start` runs the server at `http://localhost:3000`. To change the port in PowerShell, run `$env:PORT = 3001` before starting the server.

Refresh the browser after editing static assets. Restart the server after changing server-side JavaScript.

## Coding Style

Follow the surrounding JavaScript. Use two-space indentation, single quotes, semicolons, and camelCase names such as `appendAudit`. Use CommonJS imports and exports in server modules. Define router paths relative to the mount point. For example, `router.get('/orders', ...)` serves `GET /api/orders`.

## Testing Changes

`npm test` is a placeholder that exits with an error. There is no automated test suite yet. Run `node --check routes/orders.js` for a syntax check, substituting each edited JavaScript file.

Use a disposable project copy for tests that change data. For billing changes, record the starting stock and customer balance, create a credit order, and compare the expected total with the order and its printable invoice at `/orders/:id/invoice`. Verify the stock decrease and balance increase. Try an invalid order and confirm that neither value changes.

## Commits and Pull Requests

Use focused, imperative commit subjects such as `Fix invoice rounding for discounted orders`. Describe the affected workflow, expected results, and checks performed. Include screenshots for UI changes and exclude incidental edits to `data/db.json`.
