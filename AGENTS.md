# Repository Guidelines

## Project Structure & Module Organization

- `server.js` starts Express, mounts the routers under `/api`, serves the browser UI, and exposes printable invoices at `/orders/:id/invoice`.
- `routes/` handles HTTP requests. Put reusable inventory, order, pricing, tax, Khata, and reporting logic in the relevant module under `lib/`. Keep datastore access in `lib/store.js`.
- `public/` holds `index.html`, `css/style.css`, and `js/app.js`. `config.js` holds shop settings and business rules. `data/db.json` is both checked-in starter data and the writable local datastore. See [the architecture diagram](docs/architecture.svg) for the checkout flow.

## Build, Test, and Development Commands

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `node server.js`. Open `http://localhost:3000` or set `PORT` to use a different port. The static frontend requires no build step.
- `npm test` runs a placeholder that exits with status 1. The repository has no automated test suite, coverage requirement, or test naming convention.

## Coding Style & Naming Conventions

Match adjacent code. Use two-space indentation, single quotes, and semicolons in JavaScript. Keep CommonJS imports and exports on the server, lowercase module filenames, and camelCase function names such as `getSellableStock`. The browser uses plain JavaScript. The repository has no configured linter or formatter.

## Testing & Local Data

Use a disposable checkout for checks that write data. Checkout, cancellation, and Khata settlement rewrite `data/db.json`. For order changes, place and cancel a sale and compare persisted `stock`, `reserved`, order status, and any Khata balance change. Order lines reference products with `id` and store quantity as `qty`. For pricing changes, compare checkout totals with the printable invoice. Keep local customer and transaction data out of commits.

## Commit & Pull Request Guidelines

Use short, descriptive subjects. Git history favors lowercase, unprefixed summaries such as `support hsn gst slabs and coupon maxDiscount caps`. In the PR, summarize the behavior change and verification steps, link the issue when available, and include screenshots for visible UI changes.
