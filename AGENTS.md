# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a Node/Express POS, Khata credit ledger, and GST invoicing app. `server.js` configures Express, serves static assets, mounts `/api` routers, and exposes printable invoices. `routes/` contains products, orders, customers, and reports handlers. `lib/` holds pricing, coupons, tax, inventory, orders, ledger, invoice, reports, dates, and JSON persistence logic. `public/` contains `index.html`, `js/app.js`, and `css/style.css`. `config.js` defines shop details and business settings. `data/db.json` stores application state; `docs/architecture.svg` maps the architecture. No test directory currently exists.

## Build, Test, and Development Commands

- `npm ci`: install dependencies using `package-lock.json` when environment changes are authorized.
- `npm start`: run `node server.js`; defaults to port 3000, configurable through `PORT`.
- `npm test`: currently prints “Error: no test specified” and exits with failure; it does not validate changes.

There is no build, lint, formatting, or development-watch script. Honor task-specific read-only restrictions; do not install packages or start the server during a read-only review.

## Coding Style & Naming Conventions

Follow existing JavaScript: two-space indentation, semicolons, single-quoted strings, CommonJS `require`/`exports`, and `var` declarations. Use camelCase for functions and variables and lowercase module filenames. Keep HTTP handling in `routes/` and reusable business calculations in `lib/`. Avoid unrelated style migrations or new tooling.

## Testing Guidelines

No testing framework, coverage threshold, or test naming convention is configured. For new automated tests, propose a focused setup and use descriptive names such as `pricing.test.js`. Prioritize mixed GST slabs, coupon minimums/caps, rounding, invoice-versus-checkout totals, stock deductions/cancellations, and Khata settlements. Use isolated fixtures instead of modifying `data/db.json`. State exactly what was checked and which checks were unavailable.

## Commit & Pull Request Guidelines

History uses short, lowercase descriptive subjects, such as `invoice page for accountant`; follow that style and keep commits focused. In PRs, explain the problem, resulting behavior, related issue, validation performed, and financial or data effects. Include screenshots for UI or invoice layout changes. These are contributor recommendations; no PR template is present.

## Financial Data & Configuration

Checkout uses `lib/pricing.js`, `lib/coupons.js`, and `lib/tax.js`; `lib/invoice.js` independently recalculates figures. Check both paths when changing totals. Persistence rewrites the whole JSON database. Avoid committing incidental transaction changes or exposing customer data and the hardcoded admin key in review artifacts.
