# Repository Guidelines

## Project Structure

ShopLedger is a CommonJS Node.js and Express application. `server.js` wires middleware, API routes, and the printable invoice endpoint; `config.js` holds runtime and shop settings. Keep HTTP handlers in `routes/` and business logic in `lib/` (pricing, inventory, orders, ledger, and related modules). The browser interface is under `public/` (`index.html`, `js/`, and `css/`). `data/db.json` is the local JSON data store. There is no separate test directory currently.

## Build, Test, and Development

- `npm start` starts the server on port 3000, or the port set by `PORT`.
- `node server.js` runs the same entry point directly.
- There is no build step. Run `npm install` when setting up dependencies.
- `npm test` is currently a placeholder that exits with an error; it is not a working test suite.

## Coding Style and Naming

Follow the existing JavaScript style: CommonJS `require`/`module.exports`, two-space indentation, semicolons, and single-quoted strings. Use lower camel case for variables and functions. Name route files for their resource (for example, `customers.js`) and library modules for their domain (for example, `pricing.js`). Keep business rules in `lib/` instead of duplicating them in route handlers. No formatter or linter is configured.

## Testing

No test framework or test files are configured. For a change, start the app with `npm start` and manually verify the affected UI or API behavior. Add focused automated tests when introducing a test framework or extending test coverage, and document the checks performed in your pull request.

## Commits and Pull Requests

The available Git history has only an initial commit, so no commit-message convention is established. Use a short imperative subject, such as `Fix order discount calculation`. Pull requests should explain the change, link related issues when applicable, list checks performed, and include screenshots for UI changes.

## Data and Configuration

The app reads and writes `data/db.json` directly. Preserve valid JSON and do not commit local customer or order data. Keep environment-specific values out of committed configuration; the server port can be supplied through `PORT`.
