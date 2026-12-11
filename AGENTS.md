# ShopLedger agent guidance

## Project overview

ShopLedger is a CommonJS Node/Express point-of-sale app with inventory, customer Khata credit, GST invoicing, and a static browser UI. `server.js` serves `public/` and mounts the routers under `routes/`. Business logic is in `lib/`; `config.js` contains shop, tax-slab, inventory, and coupon settings. `lib/store.js` reads and rewrites `data/db.json`.

## Working conventions

- Follow the existing CommonJS and JavaScript style in nearby files.
- Treat the server as authoritative for product IDs, prices, stock, customer balances, discounts, and totals; do not trust client-calculated values.
- Treat `data/db.json` as mutable business data. Do not edit or replace it unless the task explicitly requires that change. Avoid running the server or mutating routes against real data as a way to verify a change.
- Checkout and printable invoices calculate totals separately. `lib/pricing.js` uses `lib/tax.js` and `lib/coupons.js`; `lib/invoice.js` recomputes figures independently, and `lib/reports.js` compares invoice figures with stored order totals. When changing pricing, tax, coupons, or invoice behavior, inspect all four paths and preserve or deliberately update reconciliation behavior.
- GST slab lookup and coupon rules live in `config.js` and `lib/tax.js` / `lib/coupons.js`. Confirm intended business rules before changing rates, discount bases, limits, or rounding.
- Protect customer and order data. The code has no visible authentication middleware; do not expose or broaden data endpoints without an explicit security design.

## Verification

- `package.json` has no useful test suite configured; its `test` script is a placeholder. Do not report it as meaningful verification.
- Inspect `package.json` and relevant code before choosing verification commands. Do not install dependencies or start the server unless the task calls for it; starting the app exposes routes that can rewrite `data/db.json`.
- Make the smallest scoped change and report exactly which files changed and which checks were actually run.
