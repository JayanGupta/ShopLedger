# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a Node.js and Express app for checkout, inventory, Khata credit, and GST invoicing.

- `server.js` serves the browser UI, mounts the `/api` routers, and handles printable invoices at `/orders/:id/invoice`.
- `routes/` handles HTTP requests for products, orders, customers, and reports. Put business rules in the relevant `lib/` module and use `lib/store.js` for persistence.
- `public/` contains `index.html`, `js/app.js`, and `css/style.css`. `config.js` holds shop settings, GST slabs, and coupon rules. The app reads and overwrites the tracked `data/db.json` file.

## Build, Test, and Development Commands

Run commands from the repository root.

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `node server.js`. Open `http://localhost:3000` or use the port set by `PORT`.
- `npm test` reports that no tests are specified and exits with status 1.

The app serves static assets directly and has no build step.

## Coding Style & Naming Conventions

Match the surrounding JavaScript. Use two-space indentation, single quotes, semicolons, and CommonJS imports and exports. Use lower-case module filenames such as `lib/pricing.js` and camelCase function names such as `computeTotals`. Keep unrelated formatting out of your changes. The repository has no configured linter or formatter.

## Testing Guidelines

There is no automated test suite or coverage target. Smoke-test the affected browser or API flow with disposable data. For billing changes, compare the cart preview, saved order, printable invoice, and GST reconciliation report. For order or Khata changes, verify stock and customer balances before and after the operation. Check `git diff -- data/db.json` before committing to catch accidental data changes.

## Commit & Pull Request Guidelines

Use short, descriptive commit subjects. Existing subjects are mostly lowercase, such as `express routes for products and orders`. In a pull request, describe the behavior change, link the issue if available, and list the checks you ran. Include screenshots for visible UI or printable invoice changes. Call out any change to saved order fields or billing calculations.
