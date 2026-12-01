# Repository Guidelines

## Project Structure & Module Organization

This is a small Node.js/Express point-of-sale app. `server.js` configures Express and mounts handlers from `routes/`; reusable business logic lives in `lib/`. `config.js` contains shop, tax, inventory, and coupon settings. The browser application is in `public/` (`index.html`, `js/app.js`, and `css/style.css`). The local JSON database is `data/db.json`. Architecture documentation is in `docs/`. There is currently no test directory.

## Build, Test, and Development Commands

- `npm start` starts the Express server at the configured port (3000 by default).
- `npm test` currently exits with “no test specified”; no test framework or build command is configured.
- For local development, install dependencies with `npm install`, then run `npm start`. Do not commit generated or local environment data.

## Coding Style & Naming Conventions

Follow the existing CommonJS JavaScript style: two-space indentation, single-quoted strings, semicolons, and `var` declarations. Use lowercase filenames such as `routes/orders.js`; use camelCase for functions and variables. Keep HTTP request handling in route modules and put reusable calculations or persistence operations in `lib/`. There is no configured formatter or linter, so match nearby code.

## Testing Guidelines

No automated tests or coverage requirements are configured. The package test script is a placeholder, not a test suite. When adding tests, introduce and document the chosen framework and command; cover order totals, GST slabs, coupons, inventory changes, and Khata updates, including edge cases.

## Commit & Pull Request Guidelines

Recent commit subjects are short, lowercase summaries describing the feature or change (for example, “support hsn gst slabs and coupon maxDiscount caps”). Follow that style. Pull requests should explain user-visible behavior and data changes, link relevant issues, and include screenshots for UI changes. Call out any changes to pricing, tax, stock, or ledger behavior for review.

## Security & Data Handling

Do not commit real customer or business data. The app writes directly to `data/db.json`; back it up before manual edits and avoid concurrent writes. Keep secrets out of source control: `config.js` currently contains a hard-coded admin key, so use a protected configuration mechanism when changing deployment credentials. Invoice and checkout totals are calculated in separate modules; keep their behavior aligned when changing tax or discount rules.
