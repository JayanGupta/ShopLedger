# ShopLedger contributor guide

## Project overview

ShopLedger is a small Node.js/Express point-of-sale application for billing,
inventory, customer Khata credit, settlements, and printable GST invoices.
It uses a static browser UI and a JSON file as its only persistent store.

## Layout

- `server.js` configures Express, static assets, API routers, and invoice HTML.
- `config.js` contains shop settings, GST slabs, inventory defaults, coupons, and
  the admin export key.
- `routes/` contains HTTP handlers:
  - `products.js`: product and coupon reads.
  - `orders.js`: order creation, listing, lookup, and cancellation.
  - `customers.js`: customer ledger reads and settlements.
  - `reports.js`: dashboard, GST reconciliation, pricing preview, and export.
- `lib/` contains the business logic and persistence helpers.
- `public/` contains the browser UI (`index.html`, `js/app.js`, `css/style.css`).
- `data/db.json` is the live data store; treat edits as data migrations, not
  source changes.

## Commands

```powershell
npm install
npm start
```

The app listens on port `3000` by default. `npm test` is a placeholder and no
automated test suite currently exists.

## Important domain rules

- Checkout totals are computed in `lib/pricing.js`; it calls `lib/coupons.js`
  and `lib/tax.js`.
- Product GST normally comes from the exact HSN mapping in
  `config.tax.hsnSlabs`, falling back to `config.tax.defaultRate`.
- Khata orders call `ledger.chargeOrderToKhata`; settlements call
  `ledger.recordSettlement`.
- Orders, product stock, customer balances, ID counters, and audit entries are
  written together by `store.write(db)` to `data/db.json`.
- Printable invoices are generated separately in `lib/invoice.js`. Keep its
  calculation behavior aligned with `lib/pricing.js` when changing tax or
  coupon rules; the reconciliation report compares the two paths.

## Change guidelines

- Preserve the CommonJS module style and the existing plain JavaScript target.
- Validate request input in route handlers before mutating the JSON store.
- Make a backup before manually changing `data/db.json`.
- Account for cancelled orders when changing inventory or Khata behavior.
- Do not expose or copy the admin key from `config.js` into client-side code.
- Add tests before making material changes to pricing, GST, coupons, inventory,
  or customer balances.
