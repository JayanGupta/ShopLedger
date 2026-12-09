# ShopLedger

ShopLedger is a Node.js and Express point of sale with inventory, Khata credit billing, and printable GST invoices. Use the existing checkout. Create a Git worktree only if requested.

## Development

- Run commands from the repository root. Cloud setup was verified with Node.js 24 and npm 11.
- To install dependencies when needed, use `npm install --no-package-lock`. The repository has no lockfile.
- Run `npm start` to start the app. It defaults to port 3000 and accepts a `PORT` override.
- `npm test` is a placeholder that exits with an error. For a startup smoke check, request `/`, `/api/products`, and `/api/reports/dashboard`. Check that the homepage identifies ShopLedger, the catalog contains seeded products, and the dashboard returns shop and summary objects.
- Order creation, cancellation, and settlements write to the tracked `data/db.json`. Use a disposable copy of the app and data for write-path checks to preserve the working checkout's data.

## Where to work

- `server.js` serves `public/`, mounts the four routers in `routes/` under `/api`, and handles `GET /orders/:id/invoice` directly.
- `public/js/app.js` handles the POS, order register, Khata, and audit UI. Follow the existing plain JavaScript and CommonJS patterns.
- `routes/orders.js` validates and saves checkout. `lib/pricing.js` is shared by checkout and pricing preview. `lib/tax.js` resolves GST rates and `lib/coupons.js` applies coupon rules from `config.js`.
- `lib/invoice.js` uses the checkout pricing helper to recompute GST and coupon discounts. For changes to either path, check the saved order, printable invoice, and GST reconciliation in `lib/reports.js`. Include older orders that lack per-line tax figures when checking invoice changes.
- `lib/store.js` persists products, orders, customer balances, settlements, and audit entries together in `data/db.json`.
- See [the architecture diagram](docs/architecture.svg) for the order flow.
