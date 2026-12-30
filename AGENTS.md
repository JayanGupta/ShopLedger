# ShopLedger workshop guide

ShopLedger is a CommonJS Node app for checkout, inventory, Khata credit accounts and GST invoices. See [the architecture map](docs/architecture.svg).

## Run and test

- From `ShopLedger-main/`, run `node tests/workshop.test.js` on Node 18 for individual results. `node --test` also discovers the suite. The tests use built-in modules and call `lib/` directly. The package's `npm test` script is a placeholder.
- With Express and body-parser already available, `npm start` runs `node server.js` on `PORT` or 3000. The app writes live transactions to `data/db.json`. Do not submit transactions against the workshop fixture.
- Keep tests independent. Use a fresh `require('../lib/store').read()` for each mutable scenario. It parses a new in-memory object. Never call `store.write` in tests. Keep the original database, package manifest and lock files unchanged. No dependency installs.

## Conventions

- Follow the existing CommonJS exports, two-space indentation and synchronous library functions. Routes handle HTTP and persistence. Keep business rules in the library.
- Use `pricing.computeTotals` for checkout and invoice amounts. Order items carry an HSN code and product `id`. Preserve line-level rounding, coupon caps and the CGST/SGST split.
- Keep display dates in DD/MM/YYYY. Compare calendar dates using year-first keys and include both ends of a date range.
- Treat settlement form values as untrusted strings. Validate before mutating the ledger and store money as numbers rounded to paise.
- Sellable stock excludes wholesale reservations. Undo a sale by restoring physical stock exactly once, leaving reservations untouched.
- Reproduce a defect in memory, run a failing regression test, then make the smallest change and rerun the full suite.
