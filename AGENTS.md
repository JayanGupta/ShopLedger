# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a Node/Express POS, Khata credit ledger, and GST invoicing app. `server.js` serves the browser UI, mounts routers under `/api`, and exposes printable invoices. `routes/` contains products, orders, customers, and reports HTTP handlers. Keep business rules in `lib/`: inventory, orders, pricing, tax, coupons, ledger, invoices, reports, dates, and storage. `public/` contains `index.html`, `js/app.js`, and `css/style.css`. `config.js` holds shop settings and business defaults. `data/db.json` stores all operational state. See `docs/architecture.svg` for the module map. No test directory currently exists.

## Build, Test, and Development Commands

- `npm install`: installs dependencies when installation is authorized; no lockfile is currently committed.
- `npm start`: runs `node server.js`, normally at `http://localhost:3000`; `PORT` overrides the port.
- `npm test`: currently prints “no test specified” and exits unsuccessfully; it does not validate changes.

There is no build, lint, formatting, or development-watch script. Do not install packages or start the server during a read-only task.

## Coding Style & Naming Conventions

Match existing JavaScript: two-space indentation, semicolons, single-quoted strings, CommonJS `require`/exports, and named functions or function expressions. Use camelCase for functions and variables, and lowercase module filenames such as `inventory.js`. Keep request handling in routers and reusable calculations in `lib/`. Avoid unrelated style modernization.

## Testing Guidelines

No test framework or coverage threshold is configured. For new tests, use descriptive `*.test.js` names in `test/` and document the chosen runner. Exercise stock boundaries, duplicate product lines, cancellation, Khata limits and settlements, coupons, GST/invoice agreement, and date filters. Use isolated fixtures; order and settlement requests rewrite `data/db.json`. Report which checks actually ran and any limitations.

## Commit & Pull Request Guidelines

History uses short, lowercase descriptive subjects, such as `support hsn gst slabs and coupon maxDiscount caps`; no formal commit prefix is established. Keep commits focused. PRs should explain the behavior change, link the relevant ticket, state validation performed, and include screenshots for UI changes. Disclose data-format or accounting changes explicitly.

## Data & Configuration Precautions

Do not commit customer information or credentials. Treat the hard-coded admin key as sensitive. Preserve operational data and use copies for testing. Order lines reference products with `id`; `inventory.release()` currently expects `productId` and reduces `reserved`, while placement reduces `stock`. Do not assume cancellation restores inventory; cover this mismatch when changing that workflow.