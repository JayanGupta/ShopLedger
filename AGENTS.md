# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a Node.js/Express POS, Khata ledger, and GST invoicing application. `server.js` configures Express and mounts the API; `config.js` holds shop, tax, coupon, and inventory settings. Route handlers live in `routes/`, while business logic and persistence live in `lib/`. The browser UI is in `public/` (HTML, CSS, and JavaScript). `data/db.json` stores products, customers, orders, settlements, and audit entries. `docs/architecture.svg` maps the main components and order flow.

## Build, Test, and Development Commands

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `server.js`; open `http://localhost:3000` by default. Set `PORT` to change the port.
- `npm test` currently prints “no test specified” and exits with an error; it does not run tests.

There is no build script. Running the app and exercising write endpoints can modify `data/db.json`; use a safe copy of the data when developing.

## Coding Style & Naming Conventions

Follow the existing JavaScript style: two-space indentation, semicolons, single-quoted strings, CommonJS `require`/`exports`, and `var` declarations. Use lower-case descriptive filenames such as `lib/pricing.js`, and camelCase for functions and variables. Keep HTTP handling in `routes/` and reusable calculations or data operations in `lib/`. No formatter or linter is configured.

## Testing Guidelines

No test framework, test directory, or coverage target is configured. When adding tests, document how to run them and use isolated fixture data rather than the live JSON file. For pricing or invoice changes, cover mixed GST slabs, coupon limits, rounding, and agreement between checkout and printable figures. Verify any manual checks without leaving unintended database changes.

## Commit & Pull Request Guidelines

Recent commits use short, lower-case, descriptive subjects, for example `support hsn gst slabs and coupon maxDiscount caps`. Keep each commit focused. Pull requests should describe the problem and behavior change, list verification performed, and link the relevant issue when available. Include screenshots for visible UI or invoice changes, and call out data or configuration changes.

## Security & Configuration

Treat `data/db.json` as potentially sensitive customer and financial data. Do not commit real customer information or new secrets. Review `config.js` carefully: it contains shop settings and an existing hard-coded admin key. Avoid exposing the export endpoint or relying on that key as strong access control.
