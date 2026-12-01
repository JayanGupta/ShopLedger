# Repository Guidelines

## Project Structure

- `server.js` sets up Express, serves `public/`, mounts the `/api` routers, and serves printable invoices at `/orders/:id/invoice`.
- `routes/` handles HTTP requests for products, orders, customers, and reports. `lib/` contains pricing, GST, coupons, inventory, Khata, invoicing, and JSON persistence.
- `public/index.html`, `public/js/app.js`, and `public/css/style.css` make up the browser UI. `config.js` holds shop details and business settings. `data/db.json` is the writable datastore for orders, stock, customer balances, settlements, and audit entries.

## Development Commands

- `npm install` installs the Express and body-parser dependencies.
- `npm start` runs `node server.js`. Open `http://localhost:3000` unless you set `PORT`.
- `node --check routes/orders.js` checks JavaScript syntax without starting the app. Replace the path with each changed JavaScript file. There is no build step.

## Coding Style

Use two-space indentation, single-quoted strings, and semicolons. Follow the existing CommonJS `require` and `exports` patterns. Use lowercase module filenames and camelCase function names. Keep HTTP response handling in `routes/` and business calculations in `lib/`. The repository has no configured formatter or linter.

## Testing

`npm test` is a placeholder that exits with an error. The repository has no automated test framework, naming convention, or coverage threshold. Use a disposable copy of the repository for manual checks because placing orders and recording settlements rewrite `data/db.json`. For checkout changes, compare the cart preview, saved order, and printable invoice. Exercise a mixed-GST cart, a capped coupon, and a Khata payment when those paths are affected.

## Commits and Pull Requests

Recent commits use short, descriptive, mostly lowercase subjects such as `invoice page for accountant`. In pull requests, explain the behavior change and list what you verified. Link the issue when available and include screenshots for UI or invoice changes. Call out any effect on existing orders or stored data.
