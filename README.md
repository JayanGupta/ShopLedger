# ShopLedger Challenge: POS, Khata, GST, and Inventory Fixes

## About the app

ShopLedger is a small Node.js and Express point-of-sale app for a neighborhood shop. It supports checkout and order history, customer credit balances (Khata), GST invoices, coupons, and stock reservations. The project is a legacy codebase backed by a JSON data file.

## Original challenge

The task was to investigate and fix three customer-facing problems while keeping the changes narrow, adding tests, and preserving the existing data and dependency files:

1. **Invoice totals and GST did not match checkout.** The printable invoice could calculate tax and coupon discounts differently from the order ledger, making the amount and tax breakdown on the customer’s invoice disagree with what checkout billed.
2. **Order history and Khata settlements were unreliable.** Orders stored dates as `DD/MM/YYYY`, while date-picker filters supplied `YYYY-MM-DD`; sorting and filtering needed to compare real dates. Settlement values from JSON requests could be strings and needed safe numeric handling and validation.
3. **Stock checks and cancellation were incorrect.** The stock check rejected buying exactly the remaining sellable quantity, and cancelling a pending order did not restore its physical stock.

## Fixes in this PR

- **Invoice parity:** The invoice now uses the checkout pricing calculation for line tax, GST slabs, coupon discounts and caps, subtotal, GST, and total. This keeps the printable invoice aligned with the billed order.
- **Order history and Khata:** Orders are sorted newest first by actual date, and inclusive date filters correctly handle the stored date format. Settlement amounts are converted and validated as finite positive numbers before balances are updated.
- **Inventory:** A sale may consume exactly the available sellable stock but cannot exceed it. Cancelling a pending order restores its items to physical stock exactly once.

## Tests

The changes include focused `node:test` coverage for invoice calculations, order and settlement behavior, and inventory checks and cancellation. The full suite passed with:

```sh
node --test
```

**Recorded result:** 24 tests passed (5 invoice, 12 orders and ledger, 7 inventory).

Tests use in-memory data and do not require a new dependency.

## Scope

This challenge keeps implementation changes focused on the relevant library modules and adds three test files. It does not change the seeded `data/db.json` or `package-lock.json`.
