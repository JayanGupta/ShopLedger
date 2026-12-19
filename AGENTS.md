# ShopLedger contributor guide

ShopLedger is a Node.js and Express point of sale app with inventory, Khata customer credit and GST invoices. See `docs/architecture.svg` for the order flow.

## Project layout

- `server.js` serves `public/`, mounts the four routers under `/api` and handles `GET /orders/:id/invoice` directly.
- `routes/` handles HTTP input and responses. Keep business rules in `lib/`. The cart preview lives in `routes/reports.js` and checkout lives in `routes/orders.js`.
- `config.js` defines shop settings, GST slabs, coupon rules and inventory defaults. Keep the admin key out of logs, examples and screenshots.
- `public/index.html`, `public/js/app.js` and `public/css/style.css` form the browser UI. There is no frontend build step.

## Local development

Run commands from the project root. The project specifies no Node engine version or lockfile. Node.js 24 LTS is available in this workspace.

- `npm install` installs dependencies and can create a lockfile.
- `npm start` runs `node server.js`. The default URL is `http://localhost:3000`. The `PORT` environment variable overrides the port.
- `npm test` is a placeholder that exits with an error. There are no lint or build scripts. For a syntax check, use `node --check lib/invoice.js` with the path of each changed JavaScript file. Report which checks ran and what remains unverified.

## Editing and verification

Follow the surrounding CommonJS style with `require`, two spaces, single quotes and semicolons. Keep browser code in plain JavaScript. Use `textContent` for user input and escape dynamic text in HTML templates.

Treat `data/db.json` as persistent business data. `lib/store.js` reads and rewrites the entire file. Use in-memory fixtures for library checks and a disposable project copy for requests that create orders, cancel them or record payments. Changing the port does not isolate the database.

- **Billing.** Preview and checkout call `pricing.computeTotals()`. Checkout uses `coupons.calculateDiscount()` and `tax.getRateForItem()` to calculate GST after allocating discounts across lines. Order lines store HSN but omit the resolved GST rate. Printing independently calls `invoice.computeInvoiceFigures()`, which can produce different totals. Compare subtotal, discount, tax and total across preview, checkout, print and `reports.getGstReconciliation()`. Order #1004 illustrates a capped coupon and a 5% HSN slab. Its saved total is ₹2,194.50. Preserve historical records when changing calculations.
- **Inventory.** Check the last sellable unit, repeated product IDs and cancellation. Order lines use `id`. Physical stock and quantities reserved for wholesale quotes are separate fields.
- **Khata.** Check credit limits, debit reversal and repeated payments. The browser sends settlement amounts as strings. Validate and convert amounts before arithmetic.
- **Dates.** Stored dates use `DD/MM/YYYY` and browser date inputs use `YYYY-MM-DD`. Include month and year boundaries when checking filters.
