# ShopLedger

ShopLedger is an internal retail and wholesale billing, inventory, and Khata (customer credit) app.
It uses Node.js, Express, and body-parser. The browser UI uses HTML, CSS, and plain JavaScript.
`server.js` serves `public/`, mounts the API routes, and handles printable invoice requests.
`config.js` defines shop details, GST rates, and coupons. `lib/store.js` persists data in `data/db.json`.

## Routes

- `routes/products.js` lists products and active coupons.
- `routes/orders.js` lists, retrieves, creates, and cancels orders.
- `routes/customers.js` lists customers and records Khata settlements.
- `routes/reports.js` serves dashboard and GST reconciliation reports, pricing previews, and admin export.

## Libraries

- `lib/coupons.js` normalizes and validates coupon codes and calculates discounts.
- `lib/dates.js` supplies date keys, date normalization, and fiscal-year lookup.
- `lib/inventory.js` looks up products, checks sellable stock, and handles stock changes.
- `lib/invoice.js` calculates invoice figures and renders printable HTML.
- `lib/ledger.js` handles Khata charges, credit limits, reversals, and settlements.
- `lib/orders.js` creates, retrieves, filters, and cancels orders.
- `lib/pricing.js` computes checkout discounts, line-level GST, and totals.
- `lib/reports.js` builds dashboard summaries and compares invoice figures with recorded checkout figures.
- `lib/store.js` reads and writes the JSON data file and appends audit entries.
- `lib/tax.js` resolves item GST rates and splits GST into CGST and SGST.

## Commands

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `node server.js`.
- `node --test` runs tests with Node's built-in test runner. The `npm test` script is a failing placeholder.

## Change rules

- Write tests before changing behaviour.
- Make the smallest fix.
- Add no dependencies.
- Never let tests read or write `data/db.json`.

## Current task

Make invoice GST, discount, and total match checkout. Checkout uses `lib/pricing.js`, while the invoice currently calculates its figures separately.
Edit only `lib/invoice.js` and `test/invoice.test.js`.
Ask before changing `lib/tax.js`.
