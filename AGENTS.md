# ShopLedger repository guide

ShopLedger is a CommonJS Node.js and Express app for point-of-sale checkout, inventory, Khata credit and settlements, and printable GST invoices.

## Repository map

- `server.js` serves `public/`, mounts the API routers at `/api`, and handles `GET /orders/:id/invoice`.
- `routes/` contains product, order, customer, and report HTTP handlers. Business logic lives in `lib/`.
- `lib/pricing.js` computes checkout totals with `lib/tax.js` and `lib/coupons.js`. `lib/invoice.js` uses the same calculation for printable invoices. `lib/reports.js` compares invoice figures with saved order totals.
- `lib/orders.js` handles order records and history. `lib/dates.js` handles stored `DD/MM/YYYY` dates and date-picker input. `lib/ledger.js` handles Khata billing and settlements.
- `lib/store.js` reads and writes `data/db.json`. `config.js` holds shop, GST, coupon, and inventory settings.
- `test/` contains Node regression tests. `docs/architecture.svg` shows the app layout and order flow.

## Test and run

- Run `node --test` to run the suite. `npm test` runs the same command.
- Run one suite with `node --test test/invoice.test.js` or `node --test test/orders-ledger.test.js`.
- With the locked dependencies installed via `npm ci`, run `npm start`. The app uses `PORT` when set and defaults to `http://localhost:3000`.

## GitHub Actions CI

- [ShopLedger CI](.github/workflows/ci.yml) runs on pull requests targeting `main`, including docs-only PRs. It also runs on pushes to `main` unless all changed files match `**.md` or `docs/**`. New runs cancel older runs for the same branch or PR.
- The **Node.js 24 tests** job runs on Ubuntu. It installs from the lockfile with `npm ci --prefer-offline --no-audit`, then runs `npm test`. Include `package-lock.json` when committing dependency changes.
- On GitHub, open **Actions → ShopLedger CI** and select a run. Open **Node.js 24 tests** to view the install and test logs. On a pull request, open **Checks** to see the result for that PR. Use **Run workflow** from the Actions page to start a manual run.

## Verify order history and Khata in the browser

Use a temporary copy with the original bundled data for these checks. The expected order IDs and balances assume the copy has no extra orders or settlements.

1. Open **Order History** and click **Reset**. Verify that **#1008** (15 Mar 2022) is first and **#1001** (28 Dec 2021) is last.
2. Set **From Date** to 30 Jan 2022 and **To Date** to 15 Mar 2022, then click **Apply Filter**. Verify that the results show **#1008, #1007, #1006, #1005, #1004** in that order, including both endpoints.
3. Open **Customer Khata (Credit)**. Select **Meera Joshi** and confirm her starting balance is **₹1,232.01**. Enter **₹500.00** and click **Record Payment Settlement**. Verify that the receipt appears and the balance remains **₹732.01** after refreshing.

Run `node --test test/orders-ledger.test.js` to check string amounts such as `"500"` and rejection of invalid amounts without changing stored data.

## Verify checkout stock and cancellation in the browser

Run the app from a temporary copy on an available port. Placing and cancelling an order both write to that copy's `data/db.json`.

1. Open **New Order (POS)**. Choose a product with positive **Sellable Stock**, ideally one with reserved units. Record its starting physical stock, reserved hold, and sellable quantity. The **Inventory & GST Audit** tab shows the stock breakdown.
2. Enter exactly the sellable quantity for that product, select **Pending Dispatch**, and click **Place Order & Commit Stock**. Record the order number. Verify that sellable stock drops to zero and the reserved hold stays the same.
3. Open **Order History**, find the new order, and click **Cancel**. Confirm the cancellation and verify that the order shows **Cancelled**.
4. Refresh **Inventory & GST Audit**. Verify that physical and sellable stock have returned to their starting values and the reserved hold is unchanged. For example, 4 physical units with 3 reserved should go from 1 sellable to 0 after checkout and back to 1 after cancellation.

Run `node --test test/inventory.test.js` to verify that a second cancellation cannot restore stock again and that repeated product lines cannot exceed sellable stock.

## Working on tickets

- Follow the ticket's file scope. When a ticket requests characterization first, pin current results in tests named `CURRENT BEHAVIOUR: …` and run them before changing the implementation. For a fix, add a regression case that exposes the bug and update the expectations that the fix supersedes.
- Use `node:test`, `node:assert/strict`, and in-memory fixtures for business-logic tests. Call the relevant library functions directly so the tests do not read or write the workshop database.
- Use a temporary copy without `node_modules` for HTTP verification that changes data. Confirm the working directory before installing dependencies or starting the copy, use an available port, and stop the server when finished. When a ticket calls for checksum verification, record the original SHA-256 hashes of `data/db.json` and `package-lock.json` before the run and compare them afterward. Record a missing file as absent.
