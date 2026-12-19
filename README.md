<div align="center">

<h1>ShopLedger</h1>

<p><strong>Point of sale, GST invoicing and Khata credit for kirana and wholesale shops</strong></p>

<p>
  <a href="package.json"><img alt="ShopLedger version 0.8.4" src="https://img.shields.io/badge/ShopLedger-v0.8.4-0F766E?style=for-the-badge&amp;labelColor=132E48"></a>
  <a href="#run-the-tests"><img alt="36 tests passed in the last local run" src="https://img.shields.io/badge/local_tests-36_passed-15803D?style=for-the-badge&amp;labelColor=132E48"></a>
  <a href="#run-the-tests"><img alt="Tested with Node.js 26.15.1" src="https://img.shields.io/badge/Node.js-26.15.1-357A38?style=for-the-badge&amp;logo=nodedotjs&amp;logoColor=white&amp;labelColor=132E48"></a>
</p>

<p>
  <a href="#run-the-tests">Tests</a> &nbsp; · &nbsp;
  <a href="#start-a-disposable-demo-on-windows">Quick start</a> &nbsp; · &nbsp;
  <a href="#demonstrate-the-inventory-fix">Stock demo</a> &nbsp; · &nbsp;
  <a href="#verify-the-other-fixes">Billing &amp; Khata</a> &nbsp; · &nbsp;
  <a href="#where-to-look-in-the-code">Architecture</a>
</p>

</div>

Cashiers can sell from the catalogue, print a GST invoice or charge a sale to a customer’s Khata account. The order register tracks cancellations, and the credit ledger shows how much each customer still owes.

## What changed

| Workflow | Before | Verified result |
| :--- | :--- | :--- |
| **Order quantity** | Invalid input silently became one unit | **HTTP 400** for the whole cart, with no stock, order or Khata changes |
| **Stock** · 18 units, 2 reserved | Checkout rejected a sale of 16 | **16 sold**, 2 reserved units untouched |
| **Cancellation** · starting stock of 18 | Stock stayed at 3 after cancellation | **18 in stock** after cancellation, even if retried |
| **GST** · invoice #1004 | Printed ₹2,378.88 | **₹2,194.50**, matching checkout |
| **History** · 30 Jan – 15 Mar 2022 | Date filter returned no orders | **5 orders**, newest first |
| **Khata** · ₹500 repayment | String addition corrupted the balance | **₹732.01 due**, down from ₹1,232.01 |

> [!TIP]
> **Check the fixes locally.** After installing dependencies, run `node --test` from the project root. The tests use in-memory fixtures and require no running server. The badges above are a snapshot of the local run.

## Run the tests

Use the built-in Node.js test runner. The HTTP tests use the existing Express and body-parser dependencies. Install them once in a working copy with npm install.

```powershell
node --test
```

Expected result for this revision: **36 passed, 0 failed**. Use `node --test` directly because the `npm test` script still exits with an error.

| Focus | Run just this suite | What it checks |
| --- | --- | --- |
| Order quantities | `node --test test/quantity.test.js` | Reject invalid lines before stock, Khata or order changes |
| Inventory | `node --test test/inventory.test.js` | Last unit, duplicate lines, reservations and cancellation exactly once |
| Billing | `node --test test/invoice.test.js` | GST slabs, coupon caps and agreement between checkout and print |
| History and Khata | `node --test test/orders-ledger.test.js` | Date ranges, fiscal years, numeric payments and invalid amounts |

The tests use synthetic records. The examples below use the bundled data in a fresh copy. Tests labelled `CURRENT BEHAVIOUR:` originally captured the old results. Their assertions now reflect the corrected behaviour.

## Start a disposable demo on Windows

> [!WARNING]
> **Run the demos on a disposable copy.** Sales, cancellations and repayments rewrite `data/db.json`. The app has no sign-in, and the copy contains customer records. Use a trusted machine and network.

Open PowerShell in the project root. These commands copy the application and its data to a temporary folder, then install Express and body-parser there.

```powershell
$ErrorActionPreference = 'Stop'
$demo = Join-Path $env:TEMP ("ShopLedger-demo-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $demo | Out-Null
Copy-Item -Path config.js,server.js,package.json,lib,routes,public,data -Destination $demo -Recurse
Set-Location -LiteralPath $demo
npm.cmd install
if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed' }
$env:PORT = '3000'
npm.cmd start
```

Open [http://localhost:3000](http://localhost:3000). Leave this terminal running. If port 3000 is busy, choose a free port and use it in both the browser and the commands below. Press **Ctrl+C** when finished. Start from a fresh copy to reset the demo.

## Demonstrate the inventory fix

Product 1 starts with 18 physical units and 2 reserved for wholesale. The cashier can sell all 16 available units. Previously checkout rejected the exact quantity, and cancellation left sold units deducted.

In a **second PowerShell terminal**, point the following commands at the disposable server only. Run the sequence once, before changing product 1 in the browser.

<details>
<summary><strong>Show PowerShell demo</strong> · Sell 16 units, cancel and retry</summary>

```powershell
$api = 'http://localhost:3000/api'
function Show-ShopLedgerStock {
    Invoke-RestMethod "$api/products" | ForEach-Object { $_ } |
        Where-Object { $_.id -eq 1 } | Select-Object id,stock,reserved,sellable
}
Show-ShopLedgerStock
$body = @{ status = 'pending'; paymentMode = 'cash'; items = @(@{ id = 1; qty = 16 }) } |
    ConvertTo-Json -Depth 4
$order = Invoke-RestMethod "$api/orders" -Method Post -ContentType 'application/json' -Body $body
Show-ShopLedgerStock
$cancel = "$api/orders/$($order.id)/cancel"
Invoke-RestMethod $cancel -Method Post -ContentType 'application/json' -Body '{}' | Select-Object id,status
Show-ShopLedgerStock
try {
    Invoke-RestMethod $cancel -Method Post -ContentType 'application/json' -Body '{}'
    throw 'Second cancellation unexpectedly succeeded'
} catch {
    if ([int]$_.Exception.Response.StatusCode -ne 400) { throw }
    'Repeat cancellation rejected (HTTP 400)'
}
Show-ShopLedgerStock
```

</details>

| Checkpoint | Physical stock | Reserved | Sellable |
| --- | ---: | ---: | ---: |
| Before the order | 18 | 2 | 16 |
| After selling 16 | 2 | 2 | 0 |
| After cancellation | 18 | 2 | 16 |
| After a second cancellation attempt | 18 | 2 | 16 |

**Why it works.** [Inventory validation](lib/inventory.js) totals quantities for each product across all lines and rejects a total above `max(0, stock - reserved)`. Two lines requesting 15 and 2 units therefore return HTTP 409. Both deduction and restoration use the saved line's `id` and change physical `stock`. [Order cancellation](lib/orders.js) rejects an already cancelled order before stock or Khata balances can change again.

## Verify the other fixes

| Demo | Action | Expected result |
| --- | --- | --- |
| GST invoice | Open [order 1004](http://localhost:3000/orders/1004/invoice). | ₹2,240 gross less the ₹150 SAVE10 cap gives ₹2,090 taxable. GST at 5% is ₹104.50. The printed total equals the billed ₹2,194.50. Previously it printed ₹2,378.88. |
| Order history | Open [30 January through 15 March 2022](http://localhost:3000/api/orders?from=2022-01-30&to=2022-03-15). | Five orders, newest first, including both endpoints. The old day-first comparison returned none. |
| Khata | In the browser's Khata tab, select Meera and record a ₹500 repayment once. | The balance falls from ₹1,232.01 to ₹732.01. Total settled rises from ₹1,200 to ₹1,700. The browser's string amount is converted before addition. |

## Where to look in the code

<details>
<summary><strong>View the architecture diagram</strong> · Browser, Express, business logic and JSON storage</summary>

The amber annotations in this [architecture diagram](docs/architecture.svg) show the original inventory defects. The [stock demo](#demonstrate-the-inventory-fix) shows the corrected behaviour.

![ShopLedger request flow from the browser to the JSON store, with the original inventory and cancellation paths highlighted](docs/architecture.svg)

</details>

| Entry point | Responsibility |
| --- | --- |
| [public/](public/) and [server.js](server.js) | Browser UI, static files, four API routers and the printable invoice endpoint |
| [routes/products.js](routes/products.js) and [routes/orders.js](routes/orders.js) | Catalogue, checkout, order history and cancellation |
| [lib/inventory.js](lib/inventory.js), [lib/orders.js](lib/orders.js) and [lib/dates.js](lib/dates.js) | Physical stock, order lifecycle and sortable date keys for stored DD/MM/YYYY dates |
| [routes/customers.js](routes/customers.js) and [lib/ledger.js](lib/ledger.js) | Customer accounts, credit limits, debits, reversals and settlements |
| [lib/pricing.js](lib/pricing.js), [lib/coupons.js](lib/coupons.js), [lib/tax.js](lib/tax.js) and [lib/invoice.js](lib/invoice.js) | Shared checkout and invoice calculations using [config.js](config.js) |
| [routes/reports.js](routes/reports.js) and [lib/reports.js](lib/reports.js) | Dashboard, GST reconciliation, cart preview and export |
| [lib/store.js](lib/store.js) | Synchronous JSON persistence, ID counters and the latest 100 audit entries |

## Remaining limitations

- The JSON store has no multi-process transaction protection. Keep the demo isolated and avoid concurrent writers.
- Historical invoices use current pricing configuration. The fixes do not repair previously corrupted stock or customer balances.
