# Repository Guidelines

## Project structure

- `server.js` starts Express, mounts the `/api` routers, serves browser assets, and handles printable invoices. `config.js` defines shop settings, GST rates, coupons, and inventory defaults.
- `routes/` contains HTTP handlers for products, orders, customers, and reports. Keep business logic in the corresponding CommonJS modules under `lib/`.
- `public/` contains the HTML, browser JavaScript, and CSS. `data/db.json` is the writable store for products, orders, customers, settlements, and audit entries. See `docs/architecture.svg` for the order flow.

## Local development

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `node server.js`. Open `http://localhost:3000` or set `PORT` to use a different port. Express serves the browser files directly without a build step.
- `npm test` is a placeholder that exits with an error.

## Coding style

Match nearby code. Use two-space indentation, single quotes, semicolons, and camelCase function names such as `getSellableStock`. Use `require` and `module.exports` or `exports` in server code, and plain JavaScript in `public/js/`. The repository has no configured lint or format command.

## Testing and local data

The repository has no configured test framework, coverage threshold, or test naming convention. Use `node --check path/to/file.js` to check syntax and manually verify the affected browser or API flow. For checkout changes, check available stock, cancellation, and Khata balance updates as applicable. For pricing changes, compare the checkout total with the printable invoice. Run write-path checks against a disposable copy because checkout and settlement rewrite `data/db.json`.

## Commits and pull requests

Follow the history's short, lowercase commit subjects. A representative example is `express routes for products and orders`. In pull requests, describe the behavior change and how you verified it. Link the relevant issue when available and include screenshots for visible UI changes. Call out changes to persisted data or financial calculations.
