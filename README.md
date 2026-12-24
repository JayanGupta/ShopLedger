# ShopLedger

ShopLedger is a Node.js and Express point-of-sale app for retail and wholesale billing. It manages inventory, GST invoices, coupon discounts, and customer credit accounts (Khata).

## Getting Started

Use Node.js 24 and npm. From the repository root, install the locked dependencies and start the server.

```bash
npm ci
npm start
```

Open [http://localhost:3000](http://localhost:3000). To use another port on macOS or Linux, run `PORT=3001 npm start`.

Orders, cancellations, and settlements write to `data/db.json`. Use a disposable copy of the project for development and back up any data you need to retain.

## Using the App

- **POS** — Select products, enter quantities, optionally apply a coupon, and choose a payment mode. Select a registered customer for Khata billing.
- **Order History** — Search or filter orders by date and status. Open a printable invoice or cancel an order.
- **Khata** — Review customer balances and record settlements.
- **Reports** — View dashboard totals and GST reconciliation results.

## Project Layout

| Path | Purpose |
| --- | --- |
| `server.js` | Express entry point, static assets and printable invoice route |
| `config.js` | Shop details, GST slabs, coupons and inventory settings |
| `routes/` | API endpoints for products, orders, customers and reports |
| `lib/` | Pricing, tax, inventory, ledger, invoice and storage logic |
| `public/` | Browser HTML, CSS and JavaScript |
| `data/db.json` | Local JSON data store |
| `test/` | Node.js built-in test suite |

See the [architecture diagram](docs/architecture.svg) and [contributor guidelines](AGENTS.md).

## Testing

```bash
node --test
```

The tests cover invoice calculations, order sorting and filtering, settlements, and stock restoration. The `npm test` script is currently a placeholder and exits with an error.

## Resolved Tickets

### 1. Invoice totals and GST mismatch

Printable invoices used a default GST rate and calculated discounts differently from checkout. This caused mixed-slab orders and capped coupons such as SAVE10 to show incorrect totals.

`lib/invoice.js` now uses `pricing.computeTotals()` for item-specific GST, capped discounts before tax, and the CGST/SGST split. All eight saved orders matched their checkout totals and GST in HTTP verification.

### 2. Order history and Khata settlements

Order sorting and date filters compared DD/MM/YYYY strings directly. Settlement amounts received as strings were concatenated with the existing total.

`lib/dates.js` and `lib/orders.js` now use chronological date keys. `lib/ledger.js` validates and adds numeric payments. A ₹500 settlement for Meera changed Total Settled from ₹1,200 to ₹1,700 and Balance Due from ₹1,232.01 to ₹732.01 in the isolated test copy.

### 3. Last-unit sales and cancellation

Stock checks rejected quantities equal to the sellable stock, and cancellation did not restore the physical stock deducted at checkout.

`lib/inventory.js` now allows the last sellable unit, checks combined quantities for duplicate items, and restores physical stock on cancellation. Wholesale reservations remain unchanged, and repeated cancellation cannot restore stock twice.

All 13 automated tests passed. HTTP checks also passed for invoice reconciliation, date filtering, settlements, last-unit sales and cancellation. These checks used an isolated copy of the data. Existing incorrect records are not automatically repaired.

## Configuration and Safety

Edit `config.js` to change shop details, GST rates and coupon rules. Invoice figures use the current pricing configuration, so changes can affect recalculation of historical invoices.

The app rewrites its local JSON store on changes. It also contains a hardcoded admin export key. Review authentication, secret handling and storage before exposing the server to a network or using real customer data.
