# ShopLedger

ShopLedger is a Node.js and Express point-of-sale app for retail and wholesale sales, inventory, customer Khata credit, and GST invoicing. The browser interface is served from `public/`; API routes are in `routes/`; business logic is in `lib/`; and local records are stored in `data/db.json`.

## Fixes in this change

### Invoice totals and GST

Printable invoice figures now use the same calculation as checkout. Invoice GST follows each item’s HSN slab, coupon discounts are applied before tax, and coupon caps are honored. This keeps invoice subtotal, tax, CGST/SGST, and total aligned with the amount billed.

### Order dates and Khata settlements

Stored `DD/MM/YYYY` order dates and date-picker `YYYY-MM-DD` filters are normalized to sortable dates. Order history is newest first and date ranges include the selected boundaries. Settlement amounts are converted to numbers, rounded to paise, and validated before updating balances, so a JSON string such as `"500"` is recorded as ₹500.

### Inventory checks and cancellation

Inventory checks allow a sale for exactly the remaining sellable quantity and reject quantities above it. Cancelling an order restores its physical stock once; repeated cancellation is rejected without changing stock again.

## Verification

Run the built-in Node.js test suite with:

```sh
node --test
```

The regression tests use in-memory data and do not read or write `data/db.json`.
