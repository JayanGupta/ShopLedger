# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a small Node.js/Express POS and ledger app. `server.js` mounts the HTTP routes and serves the browser app. API handlers live in `routes/`; business logic lives in `lib/` (`pricing.js`, `tax.js`, `inventory.js`, `ledger.js`, `orders.js`, and related modules). Browser assets are under `public/` (`index.html`, `js/app.js`, `css/style.css`). `config.js` holds shop and business settings. `data/db.json` is the local JSON datastore. `docs/architecture.svg` diagrams the application, and `test/` contains Node.js tests.

## Build, Test, and Development Commands

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` starts the Express server at port 3000 by default; set `PORT` to use another port.
- `npm test` currently exits with “Error: no test specified”; it is not a working test suite.

There is no build or lint command configured. Do not describe a change as tested unless a real check was run and its result is reported.

## Coding Style & Naming Conventions

Follow the existing CommonJS JavaScript style: single quotes, semicolons, `var`, and two-space indentation. Use lower camel case for functions and variables, and descriptive lower-case module filenames such as `gst-reconciliation.js` only if a new multiword module is needed (existing modules use short names such as `pricing.js`). Keep HTTP validation in route handlers and reusable business rules in `lib/`. Avoid adding dependencies for small utilities.

## Testing Guidelines

Tests use Node.js's built-in `node:test` and `node:assert`; run them with `node --test`. No coverage target is configured. Add tests as `*.test.js` under `test/`, covering business rules such as pricing, GST slab selection, coupon boundaries, inventory updates, and Khata balance changes. Keep tests separate from the production `data/db.json`.

## Commit & Pull Request Guidelines

Git history is unavailable in this checkout, so no repository-specific commit convention could be confirmed. Use a concise imperative subject, for example `Fix HSN tax calculation`. Pull requests should explain user-visible behavior, list relevant routes or modules, include manual verification steps, and attach UI screenshots when changing `public/`.

## Security & Data Handling

`lib/store.js` writes directly to `data/db.json`; use a disposable copy for experiments and review the resulting data diff before committing. Do not put credentials or real customer data in configuration or fixtures. Treat the admin export key in `config.js` as sensitive and do not expose it in logs or examples.