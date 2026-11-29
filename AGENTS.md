# Repository Guidelines

## Project Structure & Module Organization

- `server.js` starts the Express app, serves `public/`, and mounts the API routers.
- `routes/` contains the product, order, customer, and report endpoints. Keep request and response handling here.
- `lib/` contains shared business logic for inventory, orders, pricing, GST, coupons, Khata, invoices, reports, dates, and storage.
- `public/` holds the plain HTML, CSS, and browser JavaScript interface.
- `data/db.json` is the file-backed application store; `config.js` holds shop, tax, coupon, and inventory settings.
- `docs/architecture.svg` diagrams the current modules and order flow. There is no test directory at present.

## Build, Test, and Development Commands

- `npm install` installs dependencies from the package manifest and lockfile.
- `npm start` starts the local server on `PORT`, or port `3000` when `PORT` is unset.
- There is no build command. `npm test` is currently a placeholder that exits with “Error: no test specified”; it is not a passing test suite.

## Coding Style & Naming Conventions

Follow the existing CommonJS style: two-space indentation, single-quoted strings, semicolons, and `var`/function declarations. Use lower-case module filenames (for example, `inventory.js`) and `camelCase` for functions and object properties. Keep route input handling in `routes/` and reusable business rules in `lib/`; prefer shared calculations over separate copies.

## Testing Guidelines

No test framework, coverage target, or automated test suite is configured. For behavior changes, manually verify the affected endpoint and UI, and cover boundary cases such as stock limits, coupon eligibility, GST rates, Khata balances, and cancellation. If adding automated tests, add a clear test command to `package.json` and replace the current placeholder.

## Commit & Pull Request Guidelines

Recent commits use short, lowercase summaries, often naming the feature (for example, `invoice page for accountant`). Keep commit subjects similarly concise. Pull requests should explain the behavior change, list verification steps, and mention any `data/db.json` or configuration impact. Include screenshots for UI changes and link a related issue when available; no PR template is currently present.

## Security & Data Handling

`config.js` currently contains a hard-coded admin key, and `data/db.json` includes customer and transaction records. Do not add real credentials or production customer data to commits. Use disposable data for local changes, and move secrets to environment-backed configuration before using them in a deployment.
