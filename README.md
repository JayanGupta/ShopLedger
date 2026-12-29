# ShopLedger

ShopLedger is a Node.js and Express point-of-sale app for a retail and wholesale shop. Staff can sell products, print GST invoices, track inventory, and record **Khata** transactions (customer credit and repayments).

## Run locally

Use Node.js 22 LTS and npm. The browser UI needs no build step or separate database server.

> **Before placing an order:** Orders, cancellations, and settlements rewrite [data/db.json](data/db.json). Use a disposable copy with synthetic data for manual testing. Keep the server on a trusted network because the sales and customer routes have no sign-in.

From the directory containing [package.json](package.json), run:

```sh
npm ci
npm start
```

Open [localhost:3000](http://localhost:3000). On macOS or Linux, use `PORT=3100 npm start` if port 3000 is busy. Press Ctrl+C to stop the server.

## Explore the app

| Task | How it works |
| --- | --- |
| Create a sale | Choose quantities, enter an optional coupon, and select cash, UPI, or Khata. Credit sales require a registered customer with enough available credit. |
| Check inventory | Sellable units equal physical stock minus wholesale reservations, with a minimum of zero. Pending and completed orders both deduct physical stock immediately. |
| Find or cancel an order | Search by order ID, customer, or coupon. Date filters include both endpoints. Cancellation restores stock once, preserves reservations, and reverses any Khata debit. |
| Record a repayment | Select the customer and enter a positive amount. The outstanding balance is opening balance plus billed sales minus settlements. |
| Check an invoice | Open the printable invoice from order history. The audit view compares invoice GST and totals against saved orders. |

For example, a product with four units in stock and three reserved has one sellable unit. Selling it leaves three in stock. Cancelling restores the fourth unit and keeps all three reservations.

## Run tests

```sh
node --test
node --test test/inventory.test.js
```

The first command runs all suites. The second runs just the inventory cases. Tests use Node’s built-in runner and in-memory fixtures. The `npm test` script is still a placeholder and exits with an error.

| Suite | Coverage |
| --- | --- |
| [Inventory](test/inventory.test.js) | Last-unit sales, repeated product lines, reservations, and cancellation |
| [Invoices](test/invoice.test.js) | Mixed GST slabs, coupon caps, and agreement with checkout |
| [Orders and Khata](test/orders-ledger.test.js) | Chronological sorting, inclusive date ranges, and settlement validation |

## Follow an order through the code

1. [The browser](public/js/app.js) requests a preview from `POST /api/pricing/preview` and submits the sale to `POST /api/orders`.
2. [server.js](server.js) dispatches the sale to [routes/orders.js](routes/orders.js). The route resolves product prices, checks availability, and validates the coupon.
3. [Pricing](lib/pricing.js) allocates the discount across items before applying each HSN tax rate. [Printable invoices](lib/invoice.js) use the same calculation.
4. [The ledger](lib/ledger.js) charges credit sales. [Inventory](lib/inventory.js) deducts stock, [orders](lib/orders.js) assigns an ID and date, and [the store](lib/store.js) saves the updated records and audit entry.

## Configuration and data

[config.js](config.js) defines shop details, GST slabs, coupon rules, and inventory defaults. Printed invoices recalculate from saved items using current rules, so changing those rules can affect historical invoices.

The store rewrites the whole JSON file synchronously. Avoid running multiple servers against one data file. Keep customer records and credentials out of commits.
