# Repository Guidelines

## Project Structure

- `server.js` starts Express, serves the browser UI, mounts the API under `/api`, and handles printable invoices at `/orders/:id/invoice`.
- `routes/` handles HTTP requests. Keep pricing, inventory, Khata, invoice, and persistence logic in the corresponding modules in `lib/`.
- `public/` contains the vanilla JavaScript, HTML, and CSS. `config.js` holds shop settings, GST slabs, and coupon rules. See `docs/architecture.svg` for the module map and checkout flow.
- `data/db.json` is the runtime store. Local orders and settlements rewrite it. Use a disposable checkout or copy for write-path testing, and keep customer data and export credentials out of commits and examples.

## Development Commands

- `npm install` installs the Node.js dependencies.
- `npm start` runs `node server.js`. Open `http://localhost:3000` or set `PORT` to use a different port.
- `node --check routes/orders.js` checks JavaScript syntax without starting the server. Substitute the path of each changed JavaScript file.

The browser assets are served directly. The project has no build step or configured formatter or linter.

## Coding Style

Match the surrounding JavaScript. Use two-space indentation, single quotes, CommonJS imports and exports, and descriptive camelCase function names such as `computeTotals` and `recordSettlement`. Keep router filenames aligned with their resources, as in `routes/customers.js`. Reuse existing helpers and keep unrelated formatting changes out of the diff.

## Testing

`npm test` is a placeholder that exits with an error. There is no configured test framework, coverage threshold, or test naming convention. Manually verify the affected flow and record the steps and results in the pull request. For pricing changes, try a mixed-GST cart and a capped coupon. Compare the cart preview, saved order, and printable invoice. For Khata changes, also check the saved balance and inventory.

## Commits and Pull Requests

Recent commit subjects are short, lowercase descriptions such as `express routes for products and orders`. Follow that pattern. In the pull request, describe the behavior change and how you verified it. Link the issue when available and include a screenshot for visible checkout, dashboard, or invoice changes.
