# Repository Guidelines

## Project Structure

- `server.js` starts Express, mounts the routers under `/api`, serves static files, and handles printable invoices at `/orders/:id/invoice`.
- `routes/` contains HTTP handlers for products, orders, customers, and reports. Keep request parsing and response handling here.
- `lib/` contains business logic for pricing, GST, coupons, inventory, orders, customer balances, and reports. Use `lib/store.js` to read and write `data/db.json`.
- `public/index.html`, `public/js/app.js`, and `public/css/style.css` define the browser interface.
- `config.js` holds shop details, tax rates, inventory defaults, and the server port.

## Local Development

Run these commands from the repository root with Node.js and npm installed.

- `npm install` installs the server dependencies.
- `npm start` runs `node server.js`. Open `http://localhost:3000` or set `PORT` before starting the server.

Express serves the frontend directly. No build step is required.

## Coding Style and Naming

Use two spaces for indentation, single-quoted JavaScript strings, and semicolons. Follow the existing CommonJS style with `require`, `exports`, and `module.exports`. Match surrounding code with `var` and traditional functions. Use camelCase for functions and variables, such as `getDashboardSummary`, and uppercase names for constants such as `DB_FILE`. No formatter or linter is configured.

## Testing Guidelines

`npm test` is a placeholder that exits with an error. The repository has no automated test suite, test naming convention, or coverage threshold.

Verify changes manually. Start with `GET /api/products` and `GET /api/reports/dashboard`. For checkout changes, compare the cart totals with the saved order and printable invoice. Cancel a test credit order and check that stock and the customer balance return to their previous values.

Back up the tracked `data/db.json` before testing writes. Review `git diff -- data/db.json` before committing to exclude test transactions.

## Commits and Pull Requests

Follow the history’s short, lowercase commit subjects, such as `invoice page for accountant`. Keep each commit focused on one change.

In pull requests, describe the affected workflow, link any related issue, and list manual checks and results. Include screenshots for visible changes and flag any changes to the stored JSON structure.
