# ShopLedger repository guide

ShopLedger is a CommonJS Node.js and Express app for point-of-sale checkout, inventory, Khata credit and settlements, and printable GST invoices.

## Repository map

- `server.js` serves `public/`, mounts the API routers at `/api`, and handles `GET /orders/:id/invoice`.
- `routes/` contains product, order, customer, and report HTTP handlers. Business logic lives in `lib/`.
- `lib/pricing.js` computes checkout totals with `lib/tax.js` and `lib/coupons.js`. `lib/invoice.js` uses the same calculation for printable invoices. `lib/reports.js` compares invoice figures with saved order totals.
- `lib/orders.js` handles order records and history. `lib/dates.js` handles stored `DD/MM/YYYY` dates and date-picker input. `lib/ledger.js` handles Khata billing and settlements.
- `lib/store.js` reads and writes `data/db.json`. `config.js` holds shop, GST, coupon, and inventory settings.
- `test/` contains Node regression tests. `docs/architecture.svg` shows the app layout and order flow.

## Test and run

- Run `node --test` to run the suite. `npm test` runs the same command.
- Run one suite with `node --test test/invoice.test.js` or `node --test test/orders-ledger.test.js`.
- With the locked dependencies installed via `npm ci`, run `npm start`. The app uses `PORT` when set and defaults to `http://localhost:3000`.

## Working on tickets

- Follow the ticket's file scope. When a ticket requests characterization first, pin current results in tests named `CURRENT BEHAVIOUR: …` and run them before changing the implementation. For a fix, add a regression case that exposes the bug and update the expectations that the fix supersedes.
- Use `node:test`, `node:assert/strict`, and in-memory fixtures for business-logic tests. Call the relevant library functions directly so the tests do not read or write the workshop database.
- Use a temporary copy without `node_modules` for HTTP verification that changes data. Confirm the working directory before installing dependencies or starting the copy, use an available port, and stop the server when finished. When a ticket calls for checksum verification, record the original SHA-256 hashes of `data/db.json` and `package-lock.json` before the run and compare them afterward. Record a missing file as absent.
