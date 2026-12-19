# ShopLedger

ShopLedger is a browser-based point of sale for a retail and wholesale shop. It tracks stock, records sales and cancellations, manages Khata customer credit and repayments, and generates printable GST invoices. The dashboard includes inventory and GST reconciliation reports.

## GeeksforGeeks × OpenAI Codex workshop

The workshop work focused on three bugs in the same sales workflow. Each ticket was reproduced, covered by characterization and regression tests, fixed in an independent branch, and verified through the running API. The three fixes were then tested together and merged into `main` through [integration PR #4](https://github.com/mohith0704/ShopLedger/pull/4).

| Ticket | Root cause | Implementation |
| --- | --- | --- |
| [#1 · Invoice and GST mismatch](https://github.com/mohith0704/ShopLedger/pull/1) | The printable invoice calculated GST and coupons independently. It ignored HSN slabs on new order lines, taxed the gross price before discounts, and bypassed percentage coupon caps. | [Invoice rendering](lib/invoice.js) uses [checkout pricing](lib/pricing.js) for HSN rates and fallback, coupon caps, discount allocation, and per-line tax rounding. Reconciliation compares the recomputed figures with the saved order. |
| [#2 · Order history and Khata](https://github.com/mohith0704/ShopLedger/pull/2) | Day-first date strings sorted and filtered incorrectly across months and years. Adding a browser-supplied payment string to a numeric balance concatenated the values. | [Date utilities](lib/dates.js) validate calendar dates and produce chronological comparison keys. [Order history](lib/orders.js) applies inclusive bounds and sorts newest first, breaking same-day ties by descending order ID. The [ledger](lib/ledger.js) validates payments and calculates in integer paise before writing. |
| [#3 · Stock and cancellation](https://github.com/mohith0704/ShopLedger/pull/3) | Stock checks rejected the exact sellable quantity and evaluated duplicate lines independently. Cancellation looked up the wrong line identifier and adjusted reserved stock instead of restoring physical stock. | [Inventory](lib/inventory.js) validates the full stock change before applying it and counts duplicate lines against one available quantity. Cancellation restores physical stock for either `id` or `productId`, preserves reservations, and prevents a second restoration. |

## Architecture

![ShopLedger architecture diagram showing the browser, Express routers, business logic, JSON store, and order placement flow](docs/architecture.svg)

`server.js` serves the UI from `public/`, mounts the routers under `/api`, and serves printable invoices at `GET /orders/:id/invoice`. Business rules live in `lib/`, and `lib/store.js` reads and writes the seeded `data/db.json` file.

## Technology stack

- **Runtime and server** — Node.js, CommonJS, Express 4, and `body-parser`
- **Frontend** — HTML, CSS, and plain browser JavaScript
- **Persistence** — A local JSON file containing products, orders, customers, settlements, and audit records
- **Tests** — Node.js built-in `node:test` and `node:assert/strict`

## Local setup

Node.js 24 and npm 11 were used for verification. The application uses the included JSON data and requires no external database or credentials for local setup.

```bash
git clone https://github.com/mohith0704/ShopLedger.git
cd ShopLedger
npm install --no-package-lock
npm start
```

Open <http://localhost:3000>. Set `PORT` if port 3000 is occupied. For example, run `PORT=3001 npm start` in a POSIX shell.

`npm start` runs `node server.js` as declared in [package.json](package.json). The repository has no lockfile, so npm resolves dependency versions within the declared ranges. Write operations update the tracked seed database. Use a disposable copy for checkout, cancellation, or settlement experiments when you want to preserve that data.

## Tests

```bash
node --test
```

The five test files in [test/](test/) use in-memory fixtures. The checks exercise invoice totals and historical discrepancies, chronological history and fiscal years, Khata validation and rounding, and stock deduction and restoration. The `npm test` script is a placeholder that exits with an error.

**Verified on merged `main` at `b694798` — 61 passed, 0 failed.**

## Live API verification

The integration was verified with a running server in a disposable copy of the project. Write scenarios used independent database fixtures where needed.

| Scenario | Verified result |
| --- | --- |
| Printable invoices | Orders #1001, #1002, and #1003 matched saved checkout totals of ₹676.90, ₹963.90, and ₹399.35. GST was ₹66.90, ₹45.90, and ₹49.35, respectively. `SAVE10` on #1002 deducted ₹102 and `FLAT50` on #1003 deducted ₹50. |
| Order history | The newest-first order included #1008 before #1004 before #1001. The 30 Jan–2 Feb 2022 range returned #1005 and #1004. The 28 Dec 2021–5 Jan 2022 range returned #1002 and #1001. |
| Khata | Meera Joshi’s browser-equivalent string payment of `"500"` raised Total Settled from ₹1,200 to ₹1,700 and reduced Balance Due from ₹1,232.01 to ₹732.01. |
| Inventory and cancellation | Buying the last sellable DRY-001 and SPC-001 units returned HTTP 201. Overselling, including through duplicate lines, returned HTTP 409. Cancelling #1007 restored two physical units each to DRY-001 and OIL-001 and preserved reservations. A repeat returned HTTP 400 without restoring stock again. |
| Combined workflow | A mixed-slab `FLAT50` order deducted stock and appeared first in history. Its invoice matched the saved ₹399.35 total, including ₹49.35 GST and a ₹50 discount. Cancellation restored stock and moved the order into cancelled history. |

## Known limitations

- Historical invoices are recomputed using current tax and coupon rules. Rule changes can produce differences from historical checkout amounts, which remain visible in reconciliation.
- The Khata fix prevents new settlement corruption. Previously corrupted balances require separate repair.
- Malformed or reversed date ranges return an empty list. Orders with missing or invalid dates appear last in unfiltered history and are excluded from date ranges.
- The order API still parses and coerces raw quantities before direct inventory validation.
- The JSON store is suitable for the local workshop workflow. It writes the entire file synchronously and does not coordinate writers across app processes.
