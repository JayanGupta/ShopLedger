# Repository Guidelines

## Project Structure & Module Organization

- `server.js` is the Express entry point. It serves `public/`, mounts the routers under `/api`, and serves printable invoices at `/orders/:id/invoice`.
- `routes/` handles HTTP requests for products, orders, customers, and reports. Keep business rules in `lib/`, where inventory, pricing, GST, Khata, invoicing, and persistence are implemented.
- `public/index.html`, `public/js/app.js`, and `public/css/style.css` make up the browser UI. `config.js` holds shop settings, GST rates, coupon rules, and the default port.
- `data/db.json` is the local datastore for stock, orders, customers, settlements, and audit entries. Checkout, cancellation, and settlement rewrite this file.

## Development Commands

Run commands from the directory containing `package.json`.

- `npm install` installs Express and body-parser.
- `npm start` runs `node server.js`. Open `http://localhost:3000` or set `PORT` to use a different port.
- `npm test` currently runs a placeholder that exits with an error. The project has no build or lint script.

## Coding Style & Naming

Match the surrounding code. JavaScript uses two-space indentation, single quotes, semicolons, CommonJS imports and exports, and camelCase names such as `computeTotals`. Keep module filenames lowercase. Preserve persisted field names when changing logic that reads existing orders. For example, order lines identify products with `id` and store quantity in `qty`.

## Testing Guidelines

The repository has no configured test framework, coverage threshold, or test naming convention. Verify the affected workflow through the browser or API against a disposable copy of `data/db.json`. For checkout and cancellation changes, inspect both the response and saved stock and Khata balances. For pricing changes, compare checkout, the printable invoice, and GST reconciliation.

## Commits & Pull Requests

Recent commits use short, plain-language subjects, often in lowercase, such as `support hsn gst slabs and coupon maxDiscount caps`. Keep each commit focused. In pull requests, describe the behavior change and how you verified it. Link the relevant issue when available, include screenshots for visible UI changes, and call out any changes to stored data or invoice totals.
