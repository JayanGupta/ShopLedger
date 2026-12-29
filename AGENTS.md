# Repository Guidelines

## Project Structure & Module Organization

`server.js` starts the Express application, with settings in `config.js`. Keep HTTP handlers in `routes/` (`products.js`, `orders.js`, `customers.js`, `reports.js`) and reusable business logic in `lib/` (pricing, inventory, ledger, invoices, and reporting). The browser interface is under `public/`: `index.html`, `css/style.css`, and `js/app.js`. `data/db.json` is the local JSON store; avoid committing real customer or transaction data. Dependencies are managed by `package.json` and `package-lock.json`.

## Build, Test, and Development Commands

- `npm install` installs the declared dependencies.
- `npm start` runs the app with `node server.js`; open the local address configured by the server.
- `npm test` is currently a placeholder and exits with an error. No build, lint, or automated test command is configured.

## Coding Style & Naming Conventions

Use the existing CommonJS JavaScript style and match nearby files. Indent with two spaces, use `camelCase` for variables and functions, and use lowercase descriptive filenames (for example, `lib/inventory.js`). Keep route modules focused on request/response handling and put reusable calculations or data operations in `lib/`. There is no configured formatter or linter, so keep changes consistent with the surrounding code.

## Testing Guidelines

There is no established test framework or coverage requirement. For changes, manually exercise the affected UI or API flow with `npm start`, including relevant pricing, stock, order, or ledger cases. If adding automated tests, document the chosen framework and command in `package.json` and use descriptive test names tied to the behavior under test.

## Commit & Pull Request Guidelines

Recent commits use short, descriptive, feature-focused subjects, such as `support hsn gst slabs and coupon maxDiscount caps`. Follow that pattern and keep each commit focused. Pull requests should explain the user-visible or operational change, note how it was checked, link any related issue, and include screenshots for UI changes. Call out any changes to `data/db.json` or configuration explicitly.

## Security & Configuration

Keep credentials and machine-specific settings out of source control. Treat `data/db.json` as application data, and do not include private customer or billing information in examples, screenshots, or commits.
