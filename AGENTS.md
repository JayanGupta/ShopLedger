# Repository Guidelines

## Project Structure & Module Organization

This is a small Node.js/Express application with no separate build or test directories. `server.js` wires the Express app and routes; `config.js` holds shop, tax, inventory, and coupon settings. HTTP handlers live in `routes/`, reusable business logic in `lib/`, and the browser interface in `public/` (`index.html`, `css/`, and `js/`). `data/db.json` is the file-backed application store. The architecture diagram is in `docs/architecture.svg`.

## Build, Test, and Development Commands

- `npm start` — starts the Express server on `PORT`, or port 3000 by default.
- `npm test` — currently exits with “no test specified”; no automated test suite is configured.

There is no build or lint command. Do not assume a successful `npm test` is evidence of coverage. For local development, use a disposable copy of `data/db.json` if you need to exercise write paths.

## Coding Style & Naming Conventions

Match the existing CommonJS JavaScript style: two-space indentation, single-quoted strings, semicolons, and `var` declarations. Use lowercase filenames such as `lib/pricing.js`; name exported functions for their action (`computeTotals`, `recordSettlement`). Keep route handlers focused on request/response handling and put reusable calculations or persistence behavior in `lib/`. No formatter or linter is configured.

## Testing Guidelines

No test framework, test files, or coverage requirements are present. When adding tests, first agree on a framework and add a repeatable `npm test` script. Cover pricing and GST calculations, coupon boundaries, stock checks, cancellation, and Khata balance changes. Avoid tests that mutate the checked-in `data/db.json`; use isolated fixtures or a temporary store.

## Commit & Pull Request Guidelines

Git metadata and commit history are not available in this checkout, so no repository-specific commit convention could be verified. Use concise imperative commit subjects (for example, `Fix invoice GST calculation`). Pull requests should explain behavior changes, list manual or automated checks, link related work when available, and include screenshots for visible UI changes.

## Security & Configuration Tips

Do not commit real customer data, credentials, or production database copies. Review `config.js` before deployment: it currently contains a hardcoded admin key and shop details. Treat `data/db.json` as sensitive and back it up before operational changes. Validate and normalize all request input at route boundaries.

