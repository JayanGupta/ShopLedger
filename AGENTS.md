# ShopLedger

## Stack

- Node.js with CommonJS modules
- Express 4 and `body-parser` for the HTTP API
- Static browser UI: HTML, CSS, and vanilla JavaScript in `public/`
- JSON-file persistence in `data/db.json`

## Module map

- `server.js` wires Express, static files, API routers, and the invoice page.
- `routes/` contains HTTP handlers for products, orders, customers, and reports.
- `lib/` contains domain logic for store access, inventory, orders, pricing, tax, coupons, customer ledger, reports, invoices, and dates.
- `config.js` holds shop, tax, inventory, coupon, and port configuration.
- `data/db.json` holds products, customers, orders, settlements, audit entries, and ID counters.

## Commands

- `npm start` runs `node server.js`.
- `npm test` currently exits with an error; there is no configured test runner or test suite.

## Change rules

1. Write characterization tests before changing behavior.
2. Change only the module the ticket is about.
3. Tests must never read, write, replace, or otherwise touch `data/db.json`.
4. Add no dependencies.
