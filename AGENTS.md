# Repository Guidelines

## Stack

ShopLedger is a Node.js point-of-sale app using CommonJS, Express, and body-parser. `server.js` serves the HTML, CSS, and JavaScript in `public/` and mounts the API routers at `/api`. The app stores its records in `data/db.json`.

## Module map

- `routes/customers.js` — Lists customer credit accounts and records payments against their balances.
- `routes/orders.js` — Validates checkout requests and handles order creation, lookup, listing, and cancellation.
- `routes/products.js` — Serves the searchable product catalog and active coupons.
- `routes/reports.js` — Serves dashboard and GST reconciliation reports, cart pricing previews, and the database export.
- `lib/coupons.js` — Normalizes coupon codes, checks eligibility, and calculates capped discounts.
- `lib/dates.js` — Formats dates, normalizes date keys, and derives fiscal years.
- `lib/inventory.js` — Checks sellable stock, deducts order quantities, handles releases, and summarizes inventory.
- `lib/invoice.js` — Calculates invoice figures and renders the printable HTML invoice.
- `lib/ledger.js` — Checks credit limits, posts and reverses order debits, and records settlements.
- `lib/orders.js` — Assigns order IDs, adds and retrieves orders, filters the register, and coordinates cancellation.
- `lib/pricing.js` — Allocates discounts across checkout lines and calculates taxable amounts, GST, and the billed total.
- `lib/reports.js` — Builds the dashboard summary and compares invoice figures with stored order figures.
- `lib/store.js` — Reads and writes the JSON database and appends audit entries.
- `lib/tax.js` — Resolves item GST rates and splits tax into CGST and SGST.

## Commands

- `npm start` — Starts the app via `node server.js`.
- `node --test` — Runs tests discovered by Node’s built-in test runner. The repository currently has no test files, and `npm test` is a failing placeholder.

## Rules

1. Write characterization tests for existing behaviour before changing it.
2. Change only the files and functions allowed for the ticket being worked on.
3. Use in-memory data for every test. Tests must never read or write `data/db.json`.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current tickets

### 1. Invoice total and GST breakdown

The printed invoice total and GST breakdown can differ from what the customer was billed. Checkout saves the subtotal, discount, tax, and total from `pricing.computeTotals()`. The invoice independently recalculates tax and discounts in `computeInvoiceFigures()`.

Keep the fix in `lib/invoice.js`. Change `lib/tax.js` only if the fix requires it.

### 2. Order history and khata settlements

Order history sorts and filters day-first date strings, so results can be wrong across months or years. The settlement form sends the amount as text, and `recordSettlement()` adds it directly to `totalSettled`, which can concatenate digits and corrupt the balance.

Limit changes to `lib/orders.js` (`list` only), `lib/dates.js`, `lib/ledger.js`, and `routes/customers.js`.

### 3. Last sellable unit and cancellation stock

`inventory.check()` rejects a quantity equal to sellable stock. Checkout deducts physical `stock` using `item.id`. On cancellation, `inventory.release()` looks up `item.productId` and reduces `reserved` on a match, so it never restores the deducted stock.

Limit changes to `lib/inventory.js` and `lib/orders.js` (`cancel` only).
