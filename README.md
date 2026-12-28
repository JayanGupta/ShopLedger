# ShopLedger

ShopLedger is a small Node.js/Express POS application for products, inventory, orders, GST invoices, coupons, and customer Khata credit accounts. The browser UI is served from `public/`, API routers are in `routes/`, business logic is in `lib/`, and local data is stored in `data/db.json`.

## Recent fixes

- Invoice totals now reuse checkout pricing. HSN GST slabs, coupon discounts, coupon caps, subtotal, tax, CGST/SGST, and invoice total stay consistent with what the customer was billed.
- Order history now sorts by real dates and correctly applies inclusive `from`/`to` filters to stored `DD/MM/YYYY` dates.
- Khata settlement amounts are converted to numbers. Zero, negative, and non-numeric amounts are rejected, preventing customer balance corruption.
- Inventory now permits selling exactly the remaining sellable quantity, while still rejecting overselling.
- Cancelling an order restores its items to stock exactly once. Repeated cancellation is rejected without changing stock again.

## Development

Install dependencies and start the local server:

```powershell
npm install
npm start
```

The application listens on `PORT` when set, or `http://localhost:3000` by default. Tests use Node’s built-in test runner:

```powershell
node --test --experimental-test-isolation=none
```

Tests use in-memory data and do not require `data/db.json` to be modified.
