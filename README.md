# ShopLedger

ShopLedger is a Node.js and Express point-of-sale application for a retail and wholesale shop. Cashiers can bill a cart, apply coupons, print GST invoices, and record credit sales and repayments in a customer’s Khata account.

## Run the workshop demo

Extract the submission into a disposable demo folder. Checkout, cancellation, and settlement requests write to that folder’s `data/db.json`. Keep the submission ZIP as the original snapshot.

From the extracted folder containing `package.json`, run:

```sh
npm install
npm start
```

Open [ShopLedger on localhost](http://localhost:3000). The default port is 3000 and can be overridden with the `PORT` environment variable. Stop the server with Ctrl+C. The UI is served directly by Express and requires no build step.

## Architecture

![ShopLedger architecture and order flow](docs/architecture.svg)

| Location | Responsibility |
| --- | --- |
| `public/` | HTML, CSS, and JavaScript for checkout, order history, customer accounts, and reports. |
| `server.js` | Serves the UI, mounts the four API routers, and renders the printable invoice at `/orders/:id/invoice`. |
| `routes/` | Product, order, customer, and report handlers translate requests into calls to the business logic. |
| `lib/` | Pricing, coupons, tax, invoices, dates, inventory, orders, the credit ledger, reports, and JSON storage. |
| `config.js` | Shop details, port, coupon rules, inventory defaults, and GST rates by product classification. |
| `data/db.json` | Products, orders, customers, settlements, audit entries, and ID counters. |

At checkout, the order router looks up product prices, checks sellable quantities, validates the coupon, and computes the bill. A Khata sale also checks the customer’s credit limit. The router then deducts physical stock, creates the order and audit entry, and saves the database.

## Completed workshop tickets

### 1. Invoice and GST reconciliation

Seven of eight saved invoices differed from checkout. The invoice had its own pricing calculation. It missed HSN-based product rates, taxed lines before discounts, and calculated percentage discounts on a tax-inclusive amount without applying the checkout cap. The printed bill also combined the two GST components.

`lib/invoice.js` now uses the same `pricing.computeTotals` calculation as checkout for line taxes, coupon allocation, discount caps, and grand totals. The invoice prints CGST and SGST separately, including the rounding remainder. All eight saved orders reconcile. For order #1004, the corrected ₹150 discount gives a total of ₹2,194.50.

### 2. Order history and Khata settlements

Order history sorted and filtered day-first strings alphabetically, placing January 30 ahead of March 15. `lib/dates.js` now supplies a year-first comparison key. `lib/orders.js` uses it for newest-first sorting and inclusive date-picker bounds while preserving the stored day-first dates.

A settlement submitted as JSON text could concatenate with the customer's total paid. Adding `"500"` to 1200 produced `"1200500"`. Non-numeric text could also corrupt the balance. `lib/ledger.js` converts numeric input and verifies that it is finite and positive before updating the account. A ₹500 payment now reduces Meera’s ₹1,232.01 balance to ₹732.01.

### 3. Stock and cancellation

Checkout rejected a sale equal to the available stock. Repeated lines for one product were checked independently and could collectively oversell it. Cancellation looked for a different product identifier and reduced reservations even though checkout had deducted physical stock.

`lib/inventory.js` now checks the combined quantity per product against physical stock minus wholesale reservations. Cancellation restores the sold quantity to physical stock and supports both `id` and `productId` line items. The existing cancellation guard prevents a second restoration. The tests trace stock from seven units to four and back to seven, with two units reserved throughout.

## Test results

From the project root, run `node --test`. The equivalent package command is `npm test`. Checkout and preview require positive whole quantities. Khata settlements require whole paise, with ₹0.01 as the minimum. Tests use Node’s built-in test runner and assertion library. The invoice suite reads saved orders. The order, ledger, and inventory tests use in-memory fixtures.

Workshop verification results:

```text
✔ sale of all five sellable units (1.615ms)
✔ duplicate lines requesting six sellable units (0.2432ms)
✔ cancelling a sale with repeated lines restores stock only once (4.4715ms)
✔ release of a productId line preserves wholesale holds (0.4115ms)
✔ inventory accepts only positive whole quantities (0.4718ms)
✔ invoice agrees with billed order #1001 (3.7123ms)
✔ invoice agrees with billed order #1002 (0.5435ms)
✔ invoice agrees with billed order #1003 (0.4783ms)
✔ invoice agrees with billed order #1004 (0.3436ms)
✔ invoice agrees with billed order #1005 (1.0634ms)
✔ invoice agrees with billed order #1006 (0.4196ms)
✔ invoice agrees with billed order #1007 (0.2455ms)
✔ invoice agrees with billed order #1008 (0.5318ms)
✔ printable invoice shows both GST components, including the rounding remainder (1.3295ms)
✔ CURRENT BEHAVIOUR: default history sorts newest date first (27.35ms)
✔ CURRENT BEHAVIOUR: January boundaries exclude other months (0.3446ms)
✔ CURRENT BEHAVIOUR: normalizeDateKey preserves day-first format (0.2101ms)
✔ CURRENT BEHAVIOUR: numeric settlement reduces the balance (0.6322ms)
✔ CURRENT BEHAVIOUR: string settlement reduces the balance (0.2274ms)
✔ CURRENT BEHAVIOUR: rejects settlement amount 0 (0.2584ms)
✔ CURRENT BEHAVIOUR: rejects settlement amount -10 (0.1615ms)
✔ CURRENT BEHAVIOUR: rejects non-numeric settlement text (0.1921ms)
✔ order history and Khata settlements use calendar dates and numeric amounts (1.0935ms)
✔ settlements require whole paise and accept one paisa (0.4728ms)
ℹ tests 24
ℹ suites 0
ℹ pass 24
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 286.3406
```
