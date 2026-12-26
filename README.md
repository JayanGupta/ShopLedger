# ShopLedger

ShopLedger is a Node.js and Express point-of-sale application for a retail and wholesale shop. It records sales, tracks physical and reserved stock, calculates GST and discounts, and maintains customer credit accounts (Khata). The browser interface includes order history, printable tax invoices, settlement entry and reporting.

## Getting started

Install a current Node.js release with npm. The test suite uses the built-in `node:test` runner.

```sh
npm install --no-package-lock
npm start
```

Open [http://localhost:3000](http://localhost:3000). To choose another port in PowerShell, run `$env:PORT = '3001'; npm start`. Stop the server with Ctrl+C.

The app reads and writes `data/db.json` in place. Use a disposable copy of the project for manual experiments, and back up the file before working with important records. Do not run multiple instances against the same file.

## Project layout

| Path | Purpose |
| --- | --- |
| `server.js` | Express setup, static assets, API routers and printable invoice route. |
| `config.js` | Port, shop details, GST rates, inventory settings and coupons. |
| `routes/` | HTTP handlers for products, orders, customers and reports. |
| `lib/` | Pricing, tax, coupons, invoices, dates, inventory, ledger, orders, reports and JSON storage. |
| `public/` | Browser UI in `index.html`, `js/app.js` and `css/style.css`. |
| `data/db.json` | Products, orders, customers, settlements, audit log and ID counters. |
| `test/` | In-memory tests using `node:test` and `node:assert/strict`. |
| `docs/architecture.svg` | Architecture and numbered order-placement flow. |
| `AGENTS.md` | Contributor and AI-agent instructions, including the required change workflow. |

## How the app works

The browser calls the Express API. A new order goes through `routes/orders.js`, which resolves product details, checks sellable stock and validates the coupon. `lib/pricing.js` applies the discount before calculating item GST through `lib/tax.js`. Khata orders also check the customer’s credit limit and update the ledger. The route deducts stock, adds the order and audit entry, then writes the JSON store.

Invoices use the same pricing calculation as checkout. Order dates remain `DD/MM/YYYY` in storage and are compared using year-first keys for sorting and filtering. Settlements accept positive numeric amounts or numeric strings and update the customer’s settled total and balance. Cancellation restores physical stock, preserves reserved units and reverses a Khata debit where applicable. A cancelled order cannot be cancelled again.

## API overview

All endpoints below use the `/api` prefix unless noted.

| Method and path | Purpose |
| --- | --- |
| `GET /products`, `GET /coupons` | Browse products and active coupons. |
| `POST /pricing/preview` | Preview totals for `items` and an optional `coupon`. |
| `GET /orders` | List orders with optional `status`, `search`, `from` and `to` filters. Dates may be `YYYY-MM-DD`. |
| `POST /orders` | Place an order with `items` containing `id` and `qty`, plus optional customer, coupon and payment fields. Khata requires `customerId`. |
| `GET /orders/:id`, `POST /orders/:id/cancel` | Retrieve or cancel an order. Cancellation accepts an optional `reason`. |
| `GET /customers`, `POST /customers/:id/settle` | List accounts or record a settlement with `amount`, optional `mode` and `note`. |
| `GET /reports/dashboard`, `GET /reports/gst-reconciliation` | Retrieve dashboard and reconciliation figures. |

The printable HTML invoice is at `/orders/:id/invoice` without the `/api` prefix. For example, an order payload can be `{"items":[{"id":1,"qty":2}],"paymentMode":"cash"}`. Choose an existing product ID and available quantity in your local copy.

## Testing and contributing

```sh
node --test
```

The `npm test` script is still a failing placeholder. There is no build step or configured lint tool. Tests cover invoice and coupon calculations, date sorting and filters, Khata settlements, and inventory cancellation. Keep fixtures in memory and avoid modifying `data/db.json` in tests.

Read `AGENTS.md` before changing code. The required workflow is to pass characterization tests, reproduce in an isolated copy, demonstrate a failing regression test, make the smallest scoped fix, run the full suite and review the changes. Verify that the original database and lock file remain unchanged. Use two-space indentation, CommonJS and descriptive camelCase names.

## Operational limitations

Storage uses synchronous whole-file JSON writes and is unsuitable for concurrent writers. Configuration contains shop and tax settings that should be reviewed for the deployment. The app has no general user authentication layer. Keep it on a trusted local environment and review access controls and tax rules before production use.
