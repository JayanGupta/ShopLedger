# ShopLedger

## Stack
- Node.js with CommonJS modules; Express and body-parser.
- Plain HTML, CSS and browser JavaScript in `public/`.
- POS sales, Khata credit accounts and GST invoice rendering.
- Persistence: synchronous whole-file JSON reads/writes to `data/db.json`.
- `server.js` serves the UI, mounts routers at `/api` and renders invoice HTML.
- `config.js` holds shop details, port, admin key, tax, inventory and coupon settings.

## Module map
- `routes/products.js`: product catalog with sellable stock and active coupon listing.
- `routes/orders.js`: order listing, lookup, creation and cancellation.
- `routes/customers.js`: customer ledger listing and settlement recording.
- `routes/reports.js`: dashboard, GST reconciliation, pricing preview and keyed database export.
- `lib/coupons.js`: coupon normalization, lookup, validation, discounts and active listing.
- `lib/dates.js`: local date formatting, date-key normalization and fiscal-year labels.
- `lib/inventory.js`: product lookup, sellable stock, checks, deductions, release and summary.
- `lib/invoice.js`: independent invoice calculations and printable HTML rendering.
- `lib/ledger.js`: customer lookup, balances, Khata charges, reversals and settlements.
- `lib/orders.js`: in-memory order creation, lookup, cancellation and filtered listing.
- `lib/pricing.js`: subtotal, coupon discount and per-line post-discount tax calculations.
- `lib/reports.js`: dashboard aggregation and invoice-versus-order GST reconciliation.
- `lib/store.js`: database structure defaults, JSON persistence and capped audit history.
- `lib/tax.js`: explicit GST rate or HSN/default resolution and CGST/SGST splitting.

## Commands
- Start the app: `node server.js` (the command in the package start script).
- Run tests using Node's built-in test runner: `node --test`.
- No repository test files currently exist; the package test script is a failing placeholder.

## Rules
1. Write characterization tests before changing behaviour.
2. Change only the module(s) the ticket is about.
3. Tests never read or write `data/db.json`; they use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket
- Cannot sell the last sellable unit in stock, and cancelling an order never restores stock.
- Allowed files: `lib/inventory.js`, and `lib/orders.js` (`cancel` only).
- `check()` rejects `qty >= sellable`; sellable stock is `max(0, stock - reserved)`.
- `reserve()` deducts `stock` using line-item `id`; it does not increase `reserved`.
- `release()` looks for `productId` and only reduces `reserved`; stored lines use `id` and `qty`.
- `cancel()` marks cancellation, calls `release()` and reverses a Khata debit when applicable.
