# Repository Guidelines

## Project Structure & Module Organization

`server.js` hosts the Express app and serves the browser UI from `public/`. API endpoints live in `routes/`, grouped by products, orders, customers and reports. Business logic lives in `lib/`, including `pricing.js`, `tax.js`, `invoice.js`, inventory and Khata operations. `config.js` contains shop settings and coupon rules. `data/db.json` holds local records. Architecture documentation is in `docs/`.

## Development Commands

- `npm install` installs the dependencies listed in `package.json`.
- `npm start` runs `server.js` on port 3000 by default. Set `PORT` to override it.
- `npm test` currently exits with an error because no test suite is configured.

There is no separate build step.

## Coding Style & Naming

Use two-space indentation, semicolons and single-quoted JavaScript strings. Follow the existing CommonJS `require()` and `exports` patterns. Use camelCase for functions and variables, and descriptive lowercase filenames such as `inventory.js`. Keep route handlers focused on request handling and put reusable calculations in `lib/`. No formatter or linter is configured.

## Testing Guidelines

No testing framework or coverage threshold is configured. When adding tests, place them in `tests/` with names such as `pricing.test.js` and update the `test` script to run them. Cover mixed GST slabs, coupon limits, rounding and invoice totals alongside stock and Khata changes. Use isolated fixture data so tests never overwrite `data/db.json`.

## Commits & Pull Requests

Recent commits use short, lowercase descriptions, such as `support hsn gst slabs and coupon maxDiscount caps`. Describe the behavior changed in the commit subject. In pull requests, summarize the change, list verification steps and link related issues when available. Include screenshots for visible UI or invoice changes and note any changes to persisted data or calculation rules.
