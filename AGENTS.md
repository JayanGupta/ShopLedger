# ShopLedger

Legacy Node/Express billing, inventory, and Khata ledger app for Corner Shop.
Built during the GeeksforGeeks × OpenAI "Build with Codex" workshop.

## Run

```sh
npm install
npm start        # http://localhost:3000
npm test         # node --test regression suite
```

## Layout

- `server.js` — Express app entry, mounts API routes and invoice page
- `config.js` — shop details, HSN GST slabs, coupon definitions
- `lib/` — pricing, tax, coupons, inventory, orders, ledger, invoice, reports, dates, store
- `routes/` — products, orders, customers, reports API
- `public/` — POS / dashboard UI
- `data/db.json` — sample data (do not mutate in tests; copy it first)
- `test/` — regression tests for workshop tickets #1, #2, #3

## Conventions

- CommonJS, `var`, no new dependencies without a reason.
- Order dates in sample data are `DD/MM/YYYY`; parse before comparing.
- Invoice totals must reuse checkout pricing (HSN slabs + coupon caps) so
  printed invoices match the billed ledger.
- Money inputs from HTTP may arrive as strings; coerce before arithmetic.

## Codex workflow

- Use Node.js 22+ and the built-in test runner. Check the working tree before editing. Preserve unrelated changes.
- Trace the affected route through its domain helper, stored fields and consumers. Add a regression with independently calculated expectations. For rejected requests verify that no stock, ledger, audit or counter changes persist.
- Keep tests isolated. Each `store.read()` parses a fresh copy. Mock both store methods before exercising write routes as in `test/api.test.js`. Never write to the tracked sample, even temporarily.
- Run the focused test file, then `npm test` and `git diff --check`. Verify `git status --short -- data/db.json` is empty. Report behavior changes, test results and remaining limitations.
- See README.md for setup, ticket root causes, API behavior and read-only smoke checks.

## Regression checklist

- **#1** Resolve preview and checkout lines from the catalog. Keep coupon caps, proportional discounts and post-discount GST in `pricing.computeTotals`. Check line sums, odd paise, printed totals and reconciliation together.
- **#2** Validate positive whole quantities before stock mutation. Sum duplicate IDs before comparing with sellable stock. Cancellation reverses physical stock and Khata once while preserving wholesale reservations.
- **#3** Compare validated date keys, include both endpoints and test across years. Use `lib/money.js` for payment parsing and rounding. Check stored numeric strings, credit limits and changes to both payment history and balance.
- Render submitted text with `textContent` or HTML escaping. Keep credentials out of source, URLs and test fixtures that use live data.
