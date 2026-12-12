# Repository Guidelines

## Project Structure & Module Organization

This is a small Express application. `server.js` registers middleware and routes; `routes/` handles HTTP endpoints; `lib/` contains order, pricing, tax, inventory, ledger, invoice, and report logic. `config.js` holds defaults. `data/db.json` is the JSON-backed store. Browser assets are in `public/` (`index.html`, `css/`, and `js/`). Architecture documentation is in `docs/`; focused tests are in `test/`.

## Build, Test, and Development Commands

<!-- Changes made by RCninjax: Document the Node test runner configured in package.json. JSON does not support comments, so the script is documented here. -->

Run commands from the directory containing `package.json`:

- `npm install` installs Express and body-parser.
- `npm start` starts the app at `http://localhost:3000`; set `PORT` to use another port.
- `npm test` runs the focused suite with Node's built-in test runner.

There is no build or lint script.

## Coding Style & Naming Conventions

Follow the existing CommonJS JavaScript style: `require` imports, `module.exports`/`exports`, `var` declarations, and callback-based Express handlers. Use two spaces for indentation, semicolons, and single-quoted strings. Name route files and library modules in lowercase (`routes/orders.js`, `lib/pricing.js`); use descriptive camelCase for functions and variables. Keep HTTP handling in `routes/` and reusable business rules in `lib/`. Document impacts when changing persisted order fields.

## Testing Guidelines

<!-- Changes made by RCninjax: Document the built-in test setup for ticket 1. -->

Tests use Node's built-in `node:test` and `node:assert/strict`; run them with `npm test` (or `node --test test/*.test.js`). There is no coverage threshold. Keep tests focused and use disposable data for checks that read or modify the JSON store; avoid altering the sample data during checks.

## Commit & Pull Request Guidelines

Git history is not available in this checkout, so repository-specific commit conventions could not be verified. Use concise imperative subjects, such as `Align invoice tax with order pricing`. Pull requests should describe behavior changes, affected routes and data fields, verification steps, and screenshots for visible UI changes.

## Security & Configuration

`config.js` contains shop details, tax slabs, coupons, and a hard-coded admin key. Keep real secrets out of commits; use environment configuration for deployment-specific values. Treat `data/db.json` as application data and do not include customer information in examples or logs.
