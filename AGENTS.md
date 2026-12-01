# ShopLedger

ShopLedger is a Node.js and Express point of sale, Khata credit ledger, and GST invoicing app. The browser UI uses HTML, CSS, and JavaScript.

- `server.js` serves `public/`, mounts `routes/` under `/api`, and serves printable invoices.
- `lib/` contains inventory, pricing, GST, coupons, orders, Khata, reporting, dates, invoices, and JSON storage.
- `config.js` contains shop settings and pricing rules. `data/db.json` stores the application records.

Run `node --test` for the test suite. For the workshop's live reproduction, use a temporary copy of the app and run `npm install` and `npm start` there with `PORT` set to `3100`.

## Workshop rules

1. Write characterization tests before changing behavior.
2. Change only the modules allowed by the ticket.
3. Use in-memory fixtures. Tests must never read or write `data/db.json`.
4. Add no dependencies.
5. Make the smallest fix that works and review it before opening the PR.

## Current ticket

Issue #1 covers invoice totals and GST differing from what checkout billed. The allowed implementation file is `lib/invoice.js`. Change `lib/tax.js` only if needed. The ticket's test file is `test/invoice.test.js`.
