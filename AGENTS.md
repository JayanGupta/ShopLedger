# ShopLedger agent guidance

## Communication

Be direct and candid. Challenge unsupported assumptions, explain weaknesses and risks plainly, and avoid agreeing merely to be agreeable.

## Repository map

- `server.js` configures Express, serves `public/`, mounts the routers under `/api`, and handles the printable invoice route.
- `routes/` contains products, orders, customers and reports endpoints. Business logic lives in CommonJS modules under `lib/`.
- `config.js` contains shop settings, HSN tax rates, coupons and an admin key.
- `lib/store.js` reads and rewrites `data/db.json`, which contains mutable products, orders, customer accounts, settlements and audit data.

## Working safely

- Treat `data/db.json` as business data. Do not exercise endpoints that write to it without isolating or protecting the data first.
- For checkout changes, trace `routes/orders.js` through `lib/pricing.js`, `lib/tax.js` and `lib/coupons.js`. The invoice in `lib/invoice.js` recalculates figures separately, and `lib/reports.js` compares them; check the impact on all relevant paths and historical orders.
- Be careful with stock and Khata updates on order placement and cancellation. Existing behavior may contain defects; do not assume it is the intended business rule.
- Follow the existing CommonJS and JavaScript style unless the task calls for a broader change.

## Commands and verification

- `npm start` runs `node server.js` and serves the app on the configured port (default 3000).
- `npm test` is a placeholder that exits with an error; there is no declared test suite, build script or lint script. Choose focused verification appropriate to the change and report its limits.
- Avoid installing dependencies or starting the server unless needed for the task; preserve existing untracked files and local changes.
