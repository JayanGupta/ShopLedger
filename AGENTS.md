# ShopLedger

## Stack
- Node.js, CommonJS, Express 4 and body-parser; plain HTML/CSS/JavaScript UI.
- Synchronous JSON persistence in data/db.json via lib/store.js.

## Module map
- server.js: middleware, four /api routers and printable invoice route.
- config.js: port, shop details, GST slabs, coupons and inventory settings.
- routes/products.js: products and active coupons.
- routes/orders.js: order list, detail, creation and cancellation.
- routes/customers.js: customer accounts and settlement recording.
- routes/reports.js: dashboard, GST reconciliation, pricing preview and admin export.
- lib/coupons.js: normalize, validate and calculate capped coupon discounts.
- lib/dates.js: local dates, date normalization and fiscal year.
- lib/inventory.js: find, check, reserve, release and summarize stock.
- lib/invoice.js: invoice figures and printable HTML rendering.
- lib/ledger.js: customer balances, order debits, reversals and settlements.
- lib/orders.js: add, get, cancel and list orders.
- lib/pricing.js: checkout subtotal, discount and per-line GST totals.
- lib/reports.js: dashboard summaries and invoice/ledger reconciliation.
- lib/store.js: read/write JSON and append bounded audit entries.
- lib/tax.js: GST rates, slabs and CGST/SGST split.
- public/: index.html, css/style.css and js/app.js implement the browser UI.

## Commands
- Start the app: npm start (PORT environment variable overrides port 3000).
- Tests: node --test (the existing npm test script is a placeholder).
- For this ticket, install existing dependencies and start only in a temporary copy.

## Rules
1. Write characterization tests before changing behaviour.
2. Change only the module(s) the ticket is about.
3. Tests never read or write data/db.json; use in-memory data.
4. Add no dependencies.
5. Make the smallest fix that works.
- Never change or stage data/db.json or package-lock.json for this ticket.

## Current ticket
- Invoice total and GST breakdown do not match what the customer was billed.
- Allowed production file: lib/invoice.js (lib/tax.js only if truly needed).
- Allowed test file: test/invoice.test.js.
- Required documentation: AGENTS.md and docs/architecture.svg.
