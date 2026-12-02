# Repository Guidelines

## Project Structure

ShopLedger is a Node.js and Express point-of-sale, inventory, Khata ledger, and GST invoicing app. `server.js` mounts the API routers and serves the browser app. `routes/` contains Express endpoints; `lib/` holds business logic for pricing, tax, coupons, orders, inventory, ledger, reports, dates, storage, and invoices. `config.js` holds shop and rule configuration. `public/` contains the HTML, JavaScript, and CSS UI. `data/db.json` is the JSON-backed application store. `docs/architecture.svg` maps the modules and checkout flow. There is currently no test directory.

## Development Commands

- `npm install` installs dependencies declared in `package.json`.
- `npm start` runs `node server.js` and serves the app at `http://localhost:3000` unless `PORT` is set.
- `npm test` is currently a placeholder that exits with an error; no test framework or build script is configured.

## Coding Style

Follow the existing CommonJS and Express style: two-space indentation, semicolons, single-quoted strings, and `camelCase` function and variable names. Keep route handlers in `routes/` and reusable business rules in `lib/`. Export library functions through `exports.name`. No formatter or linter is configured, so match nearby code and keep changes focused.

## Testing

Automated tests and coverage requirements are not present. For a change, add focused tests if introducing a test framework is in scope; otherwise describe the manual checks performed. For checkout changes, verify stock, coupon, GST, and Khata behavior, and check invoice reconciliation when pricing rules change.

## Commits and Pull Requests

Recent history uses short, lowercase descriptive subjects without a formal prefix (for example, `support hsn gst slabs and coupon maxDiscount caps`). Use the same concise style. PRs should explain the behavior changed, note relevant routes or data fields, and include verification steps. Add screenshots for visible UI changes and call out any migration or `data/db.json` impact.

## Data and Configuration

`data/db.json` is runtime data and is rewritten by the app; avoid committing real customer or sales information. Keep shop settings and coupon/GST rules in `config.js`. Do not add secrets to source control; the current admin key is hard-coded and should be treated as a configuration weakness when making security changes.
