# ShopLedger

## Stack

Node.js with CommonJS modules, Express 4 and body-parser. The server serves static HTML, CSS and JavaScript from `public/`. Application data is stored in `data/db.json`.

## Module map

- `routes/customers.js` lists Khata accounts and recent settlements and records repayments.
- `routes/orders.js` lists, fetches, places and cancels orders.
- `routes/products.js` lists and filters products and lists active coupons.
- `routes/reports.js` serves dashboard and GST reports, previews cart pricing and handles the admin export.
- `lib/coupons.js` normalizes and validates coupon codes, lists active coupons and calculates discounts.
- `lib/dates.js` formats dates, normalizes date filters and derives fiscal years.
- `lib/inventory.js` finds products, checks sellable quantities, deducts physical stock and implements release and stock summaries.
- `lib/invoice.js` calculates invoice figures and renders printable HTML.
- `lib/ledger.js` calculates Khata balances, charges and reverses order debits, and records settlements.
- `lib/orders.js` creates, retrieves, filters and cancels orders.
- `lib/pricing.js` calculates subtotals, apportions discounts and computes line taxes and order totals.
- `lib/reports.js` builds dashboard summaries and compares stored order totals with invoice figures.
- `lib/store.js` reads and writes the JSON database and appends audit entries.
- `lib/tax.js` resolves GST rates and splits tax into CGST and SGST.

## Commands

- `npm start` starts the app by running `node server.js`.
- `node --test` runs Node's built-in test runner. The current `npm test` script is a placeholder that exits with status 1.

## Rules

1. Write characterization tests before changing behaviour.
2. Change only the modules covered by the ticket.
3. Use in-memory data for tests. Tests must never read or write `data/db.json`.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket

- The last sellable unit cannot be sold. `inventory.check()` rejects `qty >= sellable`, where sellable stock is `max(0, stock - reserved)`.
- Cancelling an order never restores physical stock. Checkout deducts `item.qty` from `product.stock`. On cancellation, `orders.cancel()` calls `inventory.release()`, which looks for `item.productId` on lines saved with `item.id`. Even on a match, it only reduces `product.reserved`.
- Allowed files for the fix are `lib/inventory.js` and `lib/orders.js` (only the `cancel()` function).
