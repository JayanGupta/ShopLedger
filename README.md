# ShopLedger

ShopLedger is a browser-based point-of-sale app for retail and wholesale sales. It records orders, tracks stock, calculates GST and coupon discounts, supports customer credit accounts (Khata), and provides printable invoices and reports.

## Requirements

- Node.js
- npm

## Run locally

```powershell
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000). The server reads `PORT` from the environment and defaults to port `3000`.

The app writes directly to `data/db.json`. Back up the file before trying workflows with data you need to keep; use a separate copy of the project for experiments.

## Features

- Point-of-sale order entry and order history with search, status, and date filters.
- Product catalog with stock, reserved quantity, sellable quantity, HSN, and GST slab display.
- Coupon validation, order totals, item-level GST, and CGST/SGST split calculations.
- Khata customer balances, credit-limit checks, order charges, and payment settlements.
- Printable HTML invoices, dashboard metrics, and GST reconciliation.
- Order cancellation that restores committed stock once and reverses a Khata debit when applicable.

## API overview

All API endpoints are mounted under `/api` except the printable invoice route.

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/products` | List products and calculated sellable stock. |
| `GET` | `/api/coupons` | List active coupons. |
| `GET` | `/api/orders` | List orders; accepts status, search, and date filters. |
| `GET` | `/api/orders/:id` | Get one order. |
| `POST` | `/api/orders` | Check stock, calculate totals, record an order, and persist it. |
| `POST` | `/api/orders/:id/cancel` | Cancel an order and persist stock / ledger changes. |
| `GET` | `/api/customers` | List customer balances and recent settlements. |
| `POST` | `/api/customers/:id/settle` | Record a Khata settlement. |
| `POST` | `/api/pricing/preview` | Calculate cart totals and coupon status without placing an order. |
| `GET` | `/api/reports/dashboard` | Return dashboard summary and recent audit entries. |
| `GET` | `/api/reports/gst-reconciliation` | Compare stored order figures with invoice calculations. |
| `GET` | `/api/admin/export` | Export the stored JSON data after checking the configured admin key. |
| `GET` | `/orders/:id/invoice` | Render a printable HTML invoice. |

## Data and calculations

The app persists `products`, `orders`, `customers`, `settlements`, `auditLog`, and ID counters in `data/db.json` using `lib/store.js`.

Products use `stock` for physical stock and `reserved` for held units. Sellable stock is `max(0, stock - reserved)`. Order lines use `id`, `sku`, `name`, `hsn`, `price`, and `qty`. GST rates are resolved from the configured HSN slabs, with a configured default rate as fallback.

## Tests

Run the checked-in tests with Node's test runner:

```powershell
node --test
```

The `npm test` script is currently a placeholder and exits with an error; use `node --test` directly.

## Project map

- `server.js` — Express setup, static UI serving, router mounts, and invoice endpoint.
- `routes/` — product, order, customer, and report HTTP handlers.
- `lib/` — inventory, pricing, tax, coupons, order, ledger, reporting, invoice, date, and storage logic.
- `public/` — browser UI, JavaScript, and styles.
- `config.js` — shop details, tax slabs, inventory defaults, coupon rules, and admin key.
- `data/db.json` — local JSON application store.

See [the architecture diagram index](docs/architecture.md) for the system overview, order and inventory lifecycle, and supporting service flows.

## Before deployment

Review `config.js` for shop-specific settings and its literal admin key. Keep secrets and real customer or transaction data out of source control, and secure backups of `data/db.json`.
