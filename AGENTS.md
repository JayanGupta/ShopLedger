# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a Node.js and Express point-of-sale app. `server.js` serves the UI and mounts the routers in `routes/`. Keep request handling in routers and business logic in `lib/`, including inventory, orders, pricing, GST, and Khata accounting. `config.js` holds shop settings and rate tables. Browser assets live in `public/`, with JavaScript in `public/js/` and styles in `public/css/`. `data/db.json` is the persisted data store. See `docs/architecture.svg` for the component map.

## Build, Test, and Development Commands

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `node server.js`. The default port is 3000; set `PORT` to override it.
- `npm test` currently prints an error and exits unsuccessfully because no test suite is configured.

There is no separate build step.

## Coding Style & Naming Conventions

Follow the existing CommonJS style with `require`, `exports`, two-space indentation, semicolons, and single-quoted strings. Use camelCase for functions and variables, and lowercase filenames such as `inventory.js`. Keep calculations in library functions so routes stay focused on HTTP handling. No formatter or linter is configured.

## Testing Guidelines

No automated test framework or coverage target is configured. When adding tests, cover stock boundaries, duplicate line items, cancellation, Khata balances, and GST calculations. Use isolated data rather than modifying `data/db.json` during tests. Document the test command when introducing a runner.

## Commit & Pull Request Guidelines

Git history was unavailable in this checkout, so no existing commit convention could be verified. Use short, descriptive messages such as `Fix stock restoration on cancellation`. In pull requests, describe the behavior change and verification performed, link the relevant issue when available, and include screenshots for UI changes.
