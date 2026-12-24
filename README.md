# ShopLedger

ShopLedger is a small billing, inventory, and khata (customer credit) app for a grocery shop. Shop staff use it to prepare bills, track products and stock, record customer payments, and review GST totals.

## Main features and screens

- **New Sale:** search the product catalog, set quantities, apply a coupon, select a customer and payment mode, and place an order.
- **Orders:** search and filter the order register, cancel an order, and open its printable invoice.
- **Khata:** view customer credit balances and record settlements, including payments larger than the balance (the extra amount is kept as an advance).
- **Inventory & GST Audit:** review physical and sellable stock, wholesale holds, invoices, and GST reconciliation.

## How it works

The browser loads `public/index.html` and `public/js/app.js`. It sends JSON requests to Express routes. Route handlers use the files in `lib/` for stock, pricing, orders, and ledger rules. `lib/store.js` reads and writes `data/db.json` (or the file named by `DB_FILE`). Writes go to a temporary file beside the database and then replace the database file.

When an order is placed, ShopLedger validates its fields and quantities, finds the products, checks their combined sellable stock, validates the coupon, computes the subtotal, discount, GST, and total, and checks the customer's credit limit if the payment mode is khata. It then deducts physical stock, adds the order and audit entry, and saves the database. Invalid requests return an error before the database is saved.

## Folder structure

| File or folder | Purpose |
|---|---|
| `server.js` | Creates the Express app, serves the browser files, mounts API routes, and serves invoices. |
| `config.js` | Port, shop details, GST slabs, and coupon definitions. |
| `routes/orders.js` | Order list, create, read, and cancel endpoints. |
| `routes/products.js` | Product catalog and active coupon endpoints. |
| `routes/customers.js` | Customer list and khata settlement endpoints. |
| `routes/reports.js` | Dashboard, GST reconciliation, price preview, and admin export endpoints. |
| `lib/store.js` | Database file reads, safe writes, and audit log updates. |
| `lib/orders.js` | Order creation, lookup, cancellation, filtering, and sorting. |
| `lib/inventory.js` | Sellable stock checks, stock deduction and return, and summaries. |
| `lib/pricing.js` | Subtotal, coupon discount allocation, GST and final totals. |
| `lib/tax.js` | HSN GST rates and CGST/SGST split. |
| `lib/coupons.js` | Coupon lookup, validation, and discount rules. |
| `lib/ledger.js` | Customer balances, khata orders, reversals, and settlements. |
| `lib/dates.js` | Indian date display and calendar date comparison helpers. |
| `lib/invoice.js` | Printable invoice HTML based on the pricing calculation. |
| `lib/reports.js` | Dashboard summary and GST reconciliation. |
| `data/db.json` | The JSON database with products, customers, orders, settlements, and audit entries. |
| `public/index.html` | The four screen layouts. |
| `public/js/app.js` | Browser requests, screen behavior, and safe table rendering. |
| `public/css/style.css` | Screen and print styles. |
| `test/shopledger.test.js` | Node built-in regression tests using a temporary database copy. |
| `README.md` | Project guide. |
| `ISSUES.md` | Issue details, fixes, and test evidence. |

## Install, run, and test

Use Node.js 22 or newer (an LTS release is recommended) and npm. From this folder:

```sh
npm install
npm start
```

Open `http://localhost:3000`. Set `PORT` to use another port. Set `DB_FILE` to use a different JSON database file. For example:

```sh
cp data/db.json /tmp/shopledger-test-db.json
PORT=3100 DB_FILE=/tmp/shopledger-test-db.json npm start
```

`DB_FILE` must point to an existing writable JSON database file. `ADMIN_KEY` controls `GET /api/admin/export`. When it is unset, that endpoint is disabled and returns 403. Set a private value in the process environment to enable it; do not put a real key in source control.

Run the automated tests with:

```sh
npm test
```

Tests copy the checked-in database to a temporary file and never write to `data/db.json`.

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/products` | List products, with optional `category` and `search` filters. |
| `GET` | `/api/coupons` | List active coupons. |
| `GET` | `/api/orders` | List orders, with optional `status`, `search`, `from`, and `to` filters. |
| `GET` | `/api/orders/:id` | Get one order. |
| `POST` | `/api/orders` | Create an order. Quantities must be positive whole JSON numbers. |
| `POST` | `/api/orders/:id/cancel` | Cancel an order and return its quantity to physical stock. |
| `GET` | `/api/customers` | List customer balances and recent settlements. |
| `POST` | `/api/customers/:id/settle` | Record a positive numeric settlement amount. |
| `GET` | `/api/reports/dashboard` | Get dashboard totals and recent audit entries. |
| `GET` | `/api/reports/gst-reconciliation` | Compare invoice calculations with saved order totals. |
| `POST` | `/api/pricing/preview` | Preview totals for a cart and coupon. |
| `GET` | `/api/admin/export?key=...` | Export the database when `ADMIN_KEY` is configured. |
| `GET` | `/orders/:id/invoice` | Open the printable HTML invoice. |

## GST, coupon, stock, and khata rules

- GST comes from the product HSN slab. If no slab matches, the configured default rate is used. GST is split into CGST and SGST.
- Coupons are checked against the pre-discount subtotal. Minimums and maximum discount caps apply. The discount is spread across item lines, then GST is calculated on each discounted taxable amount.
- Sellable stock is physical `stock` minus `reserved` wholesale holds. An order may use all remaining sellable units, but cannot exceed them. Repeated lines for one product are checked as a combined quantity.
- Placing an order subtracts its quantity from physical `stock`. Cancelling returns the quantity to `stock` and leaves `reserved` unchanged. A cancelled order cannot be cancelled again.
- Khata billing increases the customer's billed amount, subject to the credit limit. A settlement reduces the balance. Overpayments are allowed and remain as a customer advance.
- Order and invoice dates remain displayed as `DD/MM/YYYY`. Date filters compare calendar dates, and order lists are newest first with higher order IDs first for matching dates.

## Known limitations

- The app has no user login.
- Anil Kulkarni has 200 settled but no matching settlement record. The existing data is left as-is; no settlement was invented.

See [ISSUES.md](ISSUES.md) for the issue list and verification details.
