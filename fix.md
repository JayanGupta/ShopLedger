# Fix Summary

This file records the fixes made for ShopLedger tickets 1-3 and why each change was made in its chosen module.

## Ticket 1: Invoice and GST mismatch

**Issue:** Printed invoices recalculated GST and discounts differently from the order ledger. Invoices could use an 18% fallback instead of the product HSN slab, ignore coupon limits and discount allocation, and show totals that did not match reconciliation.

**Fix:** `lib/invoice.js` now uses `lib/pricing.js` to compute invoice totals and per-line GST, keeping the invoice calculation aligned with the order ledger. Its warning now flags a GST difference even if the invoice total happens to match.

**Why this path:** `lib/pricing.js` is the calculation used when orders are created and already uses the shared HSN resolver in `lib/tax.js`. Reusing it in the invoice avoids maintaining a second, divergent calculation. No change to `lib/tax.js` was needed.

## Ticket 2: Order history and Khata

**Issue:** Comparing dates in `DD/MM/YYYY` string form produced incorrect newest-first order history and date-range results. The customer route passed settlement amounts as strings, so adding the string amount 500 to 1200 produced 1200500.

**Fix:** `lib/dates.js` adds a chronological sortable date key while preserving the existing `normalizeDateKey()` output. The `list` function in `lib/orders.js` uses the sortable key for date filters and ordering. `lib/ledger.js` converts and validates settlement input before updating the numeric totals.

**Why this path:** The ordering and range errors came from date comparison inside the order list, so the fix belongs in its date helper and the `list` function. Amount normalization belongs in the ledger, where totals are updated; `routes/customers.js` can keep passing the request value unchanged.

## Ticket 3: Stock and cancellation

**Issue:** `lib/inventory.js` rejected quantities equal to available stock, preventing the final sellable unit from being sold. Cancellation marked orders cancelled but did not restore physical stock: it called a reserved-stock release function with order lines that use `id`, and that function does not add to physical stock.

**Fix:** Inventory checks now reject only quantities greater than sellable stock. A new `inventory.restore()` helper adds cancelled order quantities back to physical stock by product ID. `orders.cancel()` calls this helper; its existing cancelled-status guard prevents a second restoration.

**Why this path:** The boundary check is in inventory validation, and physical stock arithmetic belongs in `lib/inventory.js`. The call to restore belongs in the cancellation function in `lib/orders.js`. The existing `inventory.release()` reserved-stock behavior remains unchanged.

## Verification

Focused tests use Node built-in test runner and run with `npm test`. Regression cases were run against the faulty behavior before fixes, then rerun after implementation. Local HTTP checks for the order, cancellation, invoice, and reconciliation flows used disposable copies of `data/db.json`; the original data remained unchanged. The project has no Git metadata or lockfile in this checkout.
