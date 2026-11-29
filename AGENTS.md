# ShopLedger Agent Guide

## Stack
- Node.js CommonJS application using Express 4 and body-parser (see package.json).
- Serves static assets from public/ and persists application data in data/db.json through lib/store.js.

## Module map
- routes/customers.js - customer listing and Khata settlement endpoints.
- routes/orders.js - order list, detail, creation, and cancellation endpoints.
- routes/products.js - product listing and active coupon endpoints.
- routes/reports.js - dashboard, GST reconciliation, pricing preview, and admin export endpoints.
- lib/coupons.js - coupon normalization, lookup, validation, discount calculation, and active listing.
- lib/dates.js - today's DD/MM/YYYY date, date-key normalization, and fiscal-year formatting.
- lib/inventory.js - product lookup, stock checks and updates, and inventory summary.
- lib/invoice.js - invoice figure calculation and HTML rendering.
- lib/ledger.js - customer lookup/listing, Khata charges and reversals, and settlements.
- lib/orders.js - order add/get/cancel and filtered order listing.
- lib/pricing.js - subtotals, discounts, tax calculations, and order totals.
- lib/reports.js - dashboard summary and GST reconciliation.
- lib/store.js - JSON database read/write, structure defaults, and audit logging.
- lib/tax.js - GST rate resolution and CGST/SGST splitting.

## Commands
- Start the app: `npm start`
- Run tests: `node --test`

## Rules
1. Write characterization tests before changing behaviour.
2. Change only the module(s) the ticket is about.
3. Tests never read or write data/db.json; use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket
Order history sorting and date filter are broken, and Khata settlements corrupt customer balances.
Allowed files: lib/orders.js (list only), lib/dates.js, lib/ledger.js, routes/customers.js.
