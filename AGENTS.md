# Repository Guidelines

## Project Structure & Module Organization

This repository is a small Node.js and Express application. `server.js` configures the app, serves `public/`, and mounts API routes. HTTP handlers live in `routes/`; business logic is separated into `lib/` modules for orders, inventory, pricing, tax, reports, and related functions. `data/db.json` is the local JSON-backed store, `config.js` contains application settings, and `docs/architecture.svg` documents the module flow. Browser assets are in `public/` (`index.html`, `css/`, and `js/`). There is no dedicated test directory yet.

## Build, Test, and Development Commands

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `node server.js`; the app listens on port 3000 unless `PORT` is set.
- `npm test` is currently a placeholder that exits with an error because no test suite is configured. Do not treat it as a passing validation command.

There is no separate build or lint script. For local development, start the server and exercise the UI and relevant `/api` endpoints.

## Coding Style & Naming Conventions

Follow the existing CommonJS JavaScript style: single-quoted strings, semicolons, `var` declarations, and two-space indentation. Keep route handlers in `routes/` and reusable domain logic in `lib/`; use descriptive lowercase filenames such as `orders.js` and `pricing.js`. Preserve the existing callback-based patterns unless a change consistently updates its callers.

## Testing Guidelines

No test framework, test files, or coverage requirement is currently configured. For behavior changes, manually verify the affected UI or API flow and check relevant data in `data/db.json`. If adding automated tests, document the runner and command in `package.json` and use descriptive names tied to the behavior being tested.

## Commit & Pull Request Guidelines

Git metadata and project-specific commit conventions are not available in this checkout. Use a short imperative commit subject (for example, `Fix order total rounding`). Pull requests should explain the user-visible change, note relevant routes or data changes, list verification performed, and include screenshots for UI changes. Link an issue when one exists.

## Security & Configuration

Keep credentials and deployment-specific values out of source control. Use environment variables for runtime settings such as `PORT`; review `config.js` carefully before changing shop, tax, coupon, or administrative settings. Treat `data/db.json` as persistent application data and avoid overwriting it during development.
