# ShopLedger

ShopLedger is a point-of-sale and Khata credit ledger for a kirana and wholesale shop. A cashier can price a cart, apply a coupon, bill a customer, and print a GST invoice. The same sale updates stock, the order register, the customer's credit balance for Khata payments, and the audit log.

## Run locally

Use Node.js 22 or newer with npm. From the project directory, run

```sh
npm install
npm test
npm start
```

Open [the local shop](http://localhost:3000). Express serves the browser UI and API from one process. The supplied `data/db.json` contains a ready-to-use catalog, customer accounts and sample orders. Sales, settlements and cancellations rewrite that file. Use one server process per database file.

To try transactions in a disposable copy, run the following in PowerShell **before starting the server**.

```powershell
$env:SHOPLEDGER_DB_FILE = [IO.Path]::GetTempFileName()
Copy-Item -LiteralPath ./data/db.json -Destination $env:SHOPLEDGER_DB_FILE
npm start
```

## Configuration

Set environment variables in the shell that starts Node. Restart the server after changing them.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | HTTP listener port. Set `$env:PORT = '3100'` in PowerShell to use port 3100. |
| `SHOPLEDGER_DB_FILE` | Project's `data/db.json` | Path to an existing, writable JSON store. An absolute path works from any launch directory. |
| `SHOPLEDGER_ADMIN_KEY` | Unset | Enables `GET /api/admin/export` when set to a private key. Supply its value in the `X-Admin-Key` request header. Without a configured key, export returns HTTP 403. |

Shop details, HSN tax slabs, coupon terms and inventory defaults live in `config.js`. The export key protects the full-database export only. The billing UI and transaction routes assume a trusted local environment.

## Try a sale

1. In the billing tab, select two **Cold-Pressed Groundnut Oil 5L** units and apply `SAVE10`. With the supplied catalog, the ₹2,240.00 subtotal qualifies for the ₹150.00 discount cap. GST is 5% of ₹2,090.00, or ₹104.50. The total is **₹2,194.50**.
2. Choose cash, UPI, or a registered customer with sufficient Khata credit. Place the order and open **Invoice** from the order register. The register supports customer, order ID and coupon searches, status filters, and inclusive date ranges. The supplied [invoice for order #1004](http://localhost:3000/orders/1004/invoice) shows the same bill.
3. For a Khata sale, record a payment under the Khata tab and check the customer's remaining balance. Cancelling the sale restores its stock and reverses its debit once. Recorded settlements stay on the account.
4. Open **Inventory & GST Audit** to see sellable stock after reservations and compare invoice discount, GST and total with the saved order. Cancelled orders are excluded from revenue and reconciliation.

## API examples

With the server running on the default port, use PowerShell to preview the sample cart and inspect its saved counterpart. These requests are read-only.

```powershell
$base = 'http://localhost:3000'
$cart = @{ items = @(@{ id = 5; qty = 2 }); coupon = 'SAVE10' } | ConvertTo-Json -Depth 4
$preview = Invoke-RestMethod "$base/api/pricing/preview" -Method Post -ContentType 'application/json' -Body $cart
$preview.totals | Select-Object subtotal, discount, tax, total
Invoke-RestMethod "$base/api/orders/1004" | Select-Object subtotal, discount, tax, total
```

To create a cash sale and cancel it, run these against the disposable copy. Use the returned ID so the cancellation applies to the sale you just created.

```powershell
$order = Invoke-RestMethod "$base/api/orders" -Method Post -ContentType 'application/json' -Body $cart
Invoke-RestMethod "$base/api/orders/$($order.id)/cancel" -Method Post -ContentType 'application/json' -Body '{}'
```

## Tests and implementation

`npm test` runs the built-in Node test runner. Unit tests cover HSN rates, coupon caps, reservations, date filters, fiscal years and settlement arithmetic. HTTP tests start Express on an ephemeral loopback port with a temporary database and check preview, persistence, printing, credit limits, cancellation, audit entries and export permissions. Rejected transactions are checked against the database contents before the request.

The browser in `public/` calls Express routers in `routes/`. Checkout resolves catalog items through `lib/inventory.js`, applies coupons and GST through `lib/pricing.js`, checks credit through `lib/ledger.js`, and persists through `lib/store.js`. Printing and reconciliation reuse the pricing calculation with saved line items and configured coupon terms. See the [order flow diagram](docs/architecture.svg).
