# ShopLedger

ShopLedger is a small Node.js and Express point-of-sale app for retail and wholesale billing. It includes product inventory, coupon pricing, HSN-based GST calculations, customer Khata credit and settlements, order history, reports, and printable invoices.

## Run locally

Install the locked dependencies and start the server:

```sh
npm ci
npm start
```

Open `http://localhost:3000`. The application stores orders, inventory, customers, settlements, and audit entries in `data/db.json`; these changes persist when the server restarts.

Run the automated tests with:

```sh
node --test
```

## Project map

- `server.js` configures Express and mounts API routes.
- `routes/` contains product, order, customer, and report endpoints.
- `lib/` contains inventory, order, pricing, tax, coupon, ledger, report, storage, and invoice logic.
- `public/` contains the browser UI.
- `config.js` contains shop, GST, inventory, and coupon settings.
- `data/db.json` is the local persistent data file.
- `docs/architecture.svg` diagrams the application and order flow.

## Recent fixes

- **Invoice GST and totals:** Printable invoice figures now use the checkout pricing calculation, including per-line HSN slabs and capped coupon discounts applied before tax.
- **Order history and Khata:** Order sorting and date filters compare real dates. Settlement amounts are converted and validated before updating customer balances.
- **Inventory and cancellation:** Checkout permits the exact remaining sellable quantity and rejects overselling. Cancelling an order restores its physical stock once.

## Notes for contributors

Keep checkout and invoice calculations aligned. Use in-memory fixtures for unit tests and avoid mutating `data/db.json` during test runs. See [AGENTS.md](AGENTS.md) for repository-specific contribution guidance.
