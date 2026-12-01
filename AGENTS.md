# ShopLedger

## Stack

- Node.js CommonJS application using Express 4 and body-parser.
- `server.js` serves `public/`, mounts API routers, and renders printable invoice HTML.
- Persistent application data is stored in `data/db.json` through `lib/store.js`.

## Module map

- `routes/customers.js` — customer listing and Khata settlement endpoint.
- `routes/orders.js` — order listing, lookup, placement, and cancellation endpoints.
- `routes/products.js` — product listing and active coupon endpoint.
- `routes/reports.js` — dashboard and GST reconciliation, pricing preview, and admin export endpoints.
- `lib/coupons.js` — coupon lookup, normalization, validation, discount calculation, and active coupon listing.
- `lib/dates.js` — current date formatting, date-key normalization, and fiscal-year calculation.
- `lib/inventory.js` — product lookup, sellable stock, availability checks, stock reservation/release, and inventory summary.
- `lib/invoice.js` — invoice figure calculation and printable HTML rendering.
- `lib/ledger.js` — customer lookup/listing, Khata debit and reversal, and settlement recording.
- `lib/orders.js` — order creation, lookup, cancellation, and filtered listing.
- `lib/pricing.js` — subtotal, coupon discount delegation, and checkout total calculation.
- `lib/reports.js` — dashboard summary and GST reconciliation using invoice calculations.
- `lib/store.js` — JSON database read/write, structure defaults, and audit log append.
- `lib/tax.js` — item GST rate/slab lookup and CGST/SGST split.

## Commands

- Start the app: `node server.js` (also exposed as `npm start`).
- Run tests: `node --test`.

## Rules

1. Write characterization tests before changing behaviour.
2. Change only the module(s) the ticket is about.
3. Tests never read or write `data/db.json`; use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket

Invoice total and GST breakdown do not match what the customer was billed.

Allowed files: `lib/invoice.js` (`lib/tax.js` only if truly needed).
