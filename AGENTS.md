# AGENTS.md

## Stack
- ShopLedger 0.8.4: Node.js, CommonJS, Express (^4.17.1), body-parser (^1.19.0).
- Static browser UI in `public/`; Express serves JSON APIs under `/api` and printable HTML at `/orders/:id/invoice`.
- Synchronous JSON persistence in `data/db.json`; shop, GST, coupons and port settings in `config.js`.

## Module map
- `routes/customers.js`: lists customers and settlements; records Khata payments.
- `routes/orders.js`: lists, retrieves, creates and cancels orders; handles checkout, stock and Khata charges.
- `routes/products.js`: lists and filters products with GST and stock details; lists active coupons.
- `routes/reports.js`: dashboard, GST reconciliation, pricing preview and key-protected database export.
- `lib/coupons.js`: normalizes and validates coupons; calculates discounts and lists active offers.
- `lib/dates.js`: DD/MM/YYYY dates, date normalization and fiscal-year labels.
- `lib/inventory.js`: product lookup, sellable stock, stock checks, reservation/release and inventory summary.
- `lib/invoice.js`: independently computes invoice figures and renders printable HTML with a mismatch notice.
- `lib/ledger.js`: customer lookup, balances, credit-limit checks, Khata charges, reversals and settlements.
- `lib/orders.js`: adds, retrieves, cancels and filters orders.
- `lib/pricing.js`: computes checkout subtotal, coupon discount, proportional line discounts, GST and total.
- `lib/reports.js`: dashboard aggregates and comparison of saved order figures against invoice figures.
- `lib/store.js`: synchronous JSON reads/writes, structure defaults and audit log.
- `lib/tax.js`: GST rate resolution from explicit rate or HSN mapping, fallback rate and CGST/SGST split.

## Commands
- Start: `npm start` (runs `node server.js`); default port 3000, overridable with PORT.
- Tests: `node --test`. The current npm test script is a failing placeholder; no test suite is present.

## Rules
1. Write characterization tests before changing behaviour.
2. Change only the module(s) the ticket is about.
3. Tests never read or write `data/db.json`; use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket
Invoice total and GST breakdown do not match what the customer was billed.
- Checkout uses `pricing.computeTotals`: coupon discounts on subtotal, proportional line discounts, then item-specific GST.
- `invoice.computeInvoiceFigures` independently uses item GST or the default rate and calculates discounts on a different basis for percentage coupons.
- Allowed implementation files: `lib/invoice.js` (`lib/tax.js` only if truly needed).
