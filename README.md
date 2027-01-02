# ShopLedger

ShopLedger is Corner Shop's workshop point of sale for retail and wholesale orders. Staff can preview a bill, take cash or UPI, charge a customer’s Khata account, print a GST invoice, cancel an order and record payments. The dashboard shows stock, receivables and invoice reconciliation.

Built during the GeeksforGeeks × OpenAI **Build with Codex** workshop.

## Run locally

Use Node.js 22 or newer and npm. The suite was verified on Node.js 24.

```sh
npm install
npm test
npm start
```

Open [the POS](http://localhost:3000). Set `PORT` to change the port. Stop with Ctrl+C.

**Use a disposable project copy for interactive sales.** The server writes orders, settlements and cancellations to `data/db.json`. Tests use freshly parsed copies or in-memory fixtures. They require neither a running server nor a listening port.

This is a trusted local workshop app. The ordinary APIs have no login and the synchronous JSON store assumes a single process. Keep it off public networks. Full export at `GET /api/admin/export` is disabled unless you set `SHOPLEDGER_ADMIN_KEY` before startup. Send its value in the `X-Admin-Key` request header. The old source-code key and URL parameter are retired.

## Architecture and order lifecycle

1. `server.js` serves `public/`, mounts the Express routers under `/api` and renders `/orders/:id/invoice`. The browser code in `public/js/app.js` requests a live preview when quantities or coupons change.
2. `routes/reports.js` handles `POST /api/pricing/preview`. Both preview and `POST /api/orders` resolve product IDs through `lib/inventory.js`. The catalog supplies prices and GST rates. Preview accepts an empty cart and reports an invalid coupon with undiscounted totals. Checkout requires a nonempty cart, sufficient stock and a valid coupon if supplied.
3. `lib/pricing.js` calls `coupons.js` and `tax.js` using the shop rules in `config.js`. It rounds cumulative discount shares to paise so each line receives its share of the exact cart discount. GST is rounded per discounted line. CGST and SGST split the result, with CGST taking any odd paisa.
4. `routes/orders.js` checks Khata credit before deducting physical stock. Pending and completed orders both consume stock. `lib/orders.js` stores the lines and totals, and `lib/store.js` saves the updated database and audit entry. Cancellation restores stock and reverses any Khata debit once. Settlements remain in the account history.
5. `routes/customers.js` records payments through `lib/ledger.js`. Balance equals opening balance plus billed charges less settlements. The default credit limit is ₹5,000. An explicit zero limit is honored. Positive payments round to paise and any excess remains as customer credit.
6. `lib/reports.js` excludes cancelled orders from revenue and GST reconciliation. It compares recorded tax and total with figures from `lib/invoice.js`. New orders retain their resolved GST rates. Reprints still use current coupon rules, and older lines without a stored rate use current HSN slabs. Check reconciliation after rule changes.

## Workshop tickets

| Ticket | Root cause | Fix and verification |
| --- | --- | --- |
| #1 Invoice GST | The invoice had separate tax and discount logic that diverged from checkout. | Reuse checkout totals, apply coupon minimums and caps, then tax discounted lines by HSN. Tests check all sample bills and a ₹2,000 mixed-slab cart with ₹150 off, ₹185 GST and ₹2,035 due. |
| #2 Inventory | The stock comparison rejected equality. Release looked up `productId` instead of `id` and changed wholesale reservations. | Aggregate quantities per SKU and allow up to physical stock less reserved units. Restore physical stock by line ID. Tests cover duplicate lines, exact sell-through and repeated cancellation. |
| #3 History and Khata | Day-first strings sorted by day. Adding form strings concatenated payments. | Validate calendar dates and compare ISO keys with inclusive bounds. Convert stored amounts and submitted payments before adding. Tests cross years, check leap days and follow a credit order through payment and cancellation. |

## Verification with Codex

The workshop fixes introduced five sample regressions. The follow-up Codex review traced preview through checkout, printing, reporting and reversal. It added independent arithmetic examples, failure cases, Express requests with a mocked store and POS tests using simulated DOM and XHR objects.

Run `npm test` for the full suite. For a focused check, run `node --test test/api.test.js`. To inspect the sample without writing, open [invoice 1007](http://localhost:3000/orders/1007/invoice) and [GST reconciliation](http://localhost:3000/api/reports/gst-reconciliation). Expect ₹1,407 on the invoice and zero mismatches in the original fixture.
