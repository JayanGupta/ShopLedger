# ShopLedger project notes

## Structure

- `server.js` creates the Express app, serves `public/`, mounts API routes, and renders invoice HTML.
- `routes/` handles HTTP inputs and responses. Business rules live in `lib/`.
- `lib/store.js` reads and writes the JSON database at `data/db.json`.
- `lib/pricing.js` is the source of truth for checkout totals. It applies coupon limits, allocates the discount, and uses HSN GST slabs from `lib/tax.js`.
- Dates in the database use `DD/MM/YYYY`; date picker inputs use `YYYY-MM-DD`.
- Inventory `stock` is physical quantity and `reserved` is held quantity. Sellable quantity is `stock - reserved`. A completed sale reduces physical stock; a cancellation restores it once.

## Working rules

- Keep changes inside the ticket's named modules and avoid unrelated refactors.
- Use Node's built-in test runner with `node --test`. Tests should use in-memory fixtures and must not read or mutate `data/db.json`.
- Do not install ShopLedger dependencies or start the app until the user asks.
- Review changes and run the focused tests before committing.
