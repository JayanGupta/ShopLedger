# Repository Guidelines

## Project Structure & Module Organization

This is a small Node.js/Express POS and Khata application. `server.js` creates the app and mounts routers from `routes/`; reusable business logic lives in `lib/`. Browser assets are in `public/` (`index.html`, `css/`, and `js/`). `config.js` holds shop, GST, inventory, and coupon settings. `data/db.json` is the local JSON store. Printable invoices are rendered by `lib/invoice.js`; the architecture diagram is in `docs/architecture.svg`. There is no test directory in the current repository.

## Build, Test, and Development Commands

- `npm start` — starts the Express app on `PORT`, or port 3000 by default.
- `npm test` — currently exits with “Error: no test specified”; no test suite is configured.

There is no build or lint script in `package.json`. Do not treat `npm test` as a passing verification until a real test suite is added.

## Coding Style & Naming Conventions

Use the existing CommonJS style (`require`, `module.exports`) and two-space indentation. Keep route handlers in the matching `routes/<area>.js` file and put reusable calculations or state changes in `lib/`. Use descriptive camelCase function and variable names; route paths use lowercase, plural resource names, such as `/orders` and `/customers`. Avoid adding dependencies or changing the JSON data shape without documenting the impact.

## Testing Guidelines

No framework, coverage target, or test naming convention is configured. When adding tests, first establish the project’s test tooling and add a working script to `package.json`. Cover order validation, pricing and GST calculations, invoice reconciliation, stock changes, and Khata balance updates. Keep fixtures separate from `data/db.json` so tests do not alter the sample store.

## Commit & Pull Request Guidelines

Recent Git history could not be inspected in this environment because the `git` command is unavailable, so no existing commit-message convention can be confirmed. Use a short imperative subject (for example, `Fix invoice GST calculation`). In pull requests, describe user-visible behavior and data changes, list verification performed, and include screenshots for browser UI changes. Call out any changes to pricing, GST, or persisted fields.

## Security & Configuration Tips

Do not commit real customer data, credentials, or production exports. Review `config.js` before deployment: it currently contains an admin key and shop-specific details. Treat `data/db.json` as sensitive and back it up before any manual changes.
