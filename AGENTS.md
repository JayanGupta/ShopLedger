# ShopLedger project instructions

## Project overview

ShopLedger is a Node.js and Express point-of-sale application for wholesale and retail billing, inventory, GST invoices and Khata credit accounts.

## Project layout

- `server.js` configures Express and serves the interface and API.
- `routes/` contains API endpoints.
- `lib/` contains pricing, GST, coupons, invoices, inventory, orders, ledger and reporting logic.
- `public/` contains the HTML, CSS and browser JavaScript.
- `data/db.json` stores application records.
- `test/` contains Node.js regression tests and fixed order fixtures.

## Development

- Install dependencies with `npm install`.
- Start the app with `npm start` and open `http://localhost:3000`.
- Run `npm test` after changing business logic.
- Follow the existing CommonJS JavaScript style and keep changes focused on the requested task.

## Business logic

- Use `lib/pricing.js` for shared checkout and invoice calculations.
- Resolve GST through `lib/tax.js` and coupon rules through `lib/coupons.js`.
- Validate settlement amounts before updating the Khata ledger.
- Preserve recorded orders and customer balances during tests. Use in-memory fixtures for mutation tests.
- Keep reconciliation warnings for historical orders whose recorded totals differ from current rules.

## Verification

- Check invoice totals, per-line GST, discount caps and rounding when changing pricing or invoices.
- Check invalid amounts and unchanged ledger state on rejection when changing settlements.
- Review GST reconciliation against saved orders without modifying `data/db.json`.
