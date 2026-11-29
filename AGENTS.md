# ShopLedger

ShopLedger is an Express point-of-sale app with inventory, Khata customer credit, and printable GST invoices. The browser UI is in `public/`, API handlers are in `routes/`, and business logic is in `lib/`. See [the architecture diagram](docs/architecture.svg) for the checkout flow.

## Development

- Run `node --test` for the test suite. The `npm test` script is a placeholder.
- Run `npm start` to serve the app locally. The default port is 3000 and can be set with `PORT`.
- The app persists orders, inventory, and customer balances in `data/db.json`. Use in-memory fixtures for unit tests and a temporary project copy for manual tests that place orders or otherwise write data.
- Checkout and invoice calculations share `lib/pricing.js`. For pricing changes, check both the aggregate totals and the GST on each line.
