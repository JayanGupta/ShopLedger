# ShopLedger

ShopLedger is a point-of-sale workshop app for a small wholesale and retail shop. It handles checkout, GST invoices, stock and wholesale reservations, order history, and Khata customer credit. Express serves a vanilla JavaScript frontend and uses a local JSON file for storage.

## Run locally

Install Node.js and npm, then run these commands from the repository root.

```sh
npm install
npm start
```

Open [ShopLedger at localhost:3000](http://localhost:3000). Set `PORT` to use a different port. Checkout, cancellation, and settlement actions write to `data/db.json`. Use a disposable copy of the project to try those actions while preserving the original seed data.

## Architecture

![ShopLedger architecture showing the browser, Express routes, business logic, JSON storage, and all three workshop fixes](docs/architecture.svg)

## Workshop issues and results

| Official issue | Fix | Verified before and after |
| --- | --- | --- |
| [#1 Invoice totals and GST](https://github.com/JayanGupta/ShopLedger/issues/1) | Reused checkout pricing for invoice figures. Eligible coupons reduce taxable value before the 5%, 12%, and 18% GST slabs are applied. | Seed invoice mismatches fell from **7 of 8 to 0 of 8**. Order `#1004` applies the ₹150 coupon cap and invoices the ledger amount of ₹2,194.50. |
| [#2 Sellable stock and cancellation](https://github.com/JayanGupta/ShopLedger/issues/2) | Checks combined cart quantities against physical stock minus reservations. Restores physical stock on cancellation while preserving wholesale holds. | `DRY-001` and `SPC-001` both rejected last-unit purchases before the fix. Both now sell their final unit. Cancelling `#1007` restores two ghee and two sunflower oil units. A repeat cancellation adds no stock. |
| [#3 Order history and Khata](https://github.com/JayanGupta/ShopLedger/issues/3) | Compares calendar date keys for sorting and inclusive filters. Validates settlement amounts and converts them to numbers before updating balances. | January's filter returned all eight seed orders before the fix. It now returns only `#1004`, `#1003`, and `#1002`, and the unfiltered history starts with `#1008`. Meera Joshi's ₹500 payment previously produced `"1200500"` in total settled. It now increases total settled from ₹1,200 to ₹1,700 and reduces her balance from ₹1,232.01 to ₹732.01. |

## Tests

```sh
node --test
```

All **28 tests passed** on Node.js 26.14.0. The suite uses Node's built-in test runner and isolated in-memory data for write flows. The final audit also passed an HTTP API smoke test against an isolated copy of the seed data. Browser smoke testing was blocked by local browser access.

## Known limitations

- Regenerated invoices use the current GST and coupon configuration. Later rule changes can make historical invoices diverge from saved totals.
- Earlier Khata balance corruption requires reconciliation against payment records.
- The JSON store has no cross-process write locking. Customer and order routes lack login checks, so the workshop app should run locally with sample data.

## Workshop contribution

This submission for the GeeksforGeeks × OpenAI Build with Codex workshop keeps one implementation commit per issue. Each fix was preceded by characterization tests and a demonstrated failing regression test. See [AGENTS.md](AGENTS.md) for the contributor rules.
