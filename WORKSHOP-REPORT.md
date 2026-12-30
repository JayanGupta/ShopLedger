# ShopLedger workshop report

**All 12 regression tests passed on Node v18.19.1.** The GST audit now reconciles all eight orders. The database and package manifest retained their original SHA-256 checksums.

## Architecture and verification method

[Architecture diagram](docs/architecture.svg) · [Run instructions and conventions](AGENTS.md)

`server.js` serves the static POS in `public/`, mounts four Express routers under `/api` and renders printable invoices at `/orders/:id/invoice`. The products, orders, customers and reports handlers read data through `lib/store.js`. Business functions operate on the resulting objects. Successful changes go through the store's audit and write functions to the single file `data/db.json`.

I read the code and reproduced the three problems with direct library calls on freshly parsed, in-memory data before changing application code. Each ticket's regression tests then failed before its fix. I reran the cumulative suite after each fix and repeated the original probes against the same fixture. All amounts below are rupees. The before and after columns are observed results.

| Stage | Before fix | After fix |
| --- | --- | --- |
| 1. Invoice and GST | 0 passed, 3 failed | 3 passed |
| 2. History and Khata | 3 passed, 6 failed | 9 passed |
| 3. Stock and cancellation | 9 passed, 3 failed | 12 passed |

## 1. Invoice and GST

**Root cause.** Checkout stores HSN codes on each line. The invoice looked only for an explicit GST rate, so every fixture line fell back to 18%. It calculated GST on the gross value, then calculated percentage discounts on the tax-inclusive amount and skipped coupon caps.

**Change in `lib/invoice.js`.** The invoice now uses checkout's `pricing.computeTotals` and maps its line breakdown to the existing printable rows. That function applies coupon rules through `coupons.js`, apportions the discount, and uses `tax.js` to resolve each line's rate and split GST. No changes to tax or checkout logic were needed.

**Verified results.** The GST audit went from **7 of 8 mismatches and ₹612.01 in absolute total differences** to **0 of 8 and ₹0.00**. Every corrected discount, tax and total below matches the stored order.

| Order | Discount before → after | GST before → after | Invoice before → after | Correct GST rates in line order |
| --- | ---: | ---: | ---: | --- |
| #1001 | 0.00 → 0.00 | 109.80 → 66.90 | 719.80 → 676.90 | 18%, 5% |
| #1002 | 120.36 → 102.00 | 183.60 → 45.90 | 1,083.24 → 963.90 | 5%, 5% |
| #1003 | 50.00 → 50.00 | 72.00 → 49.35 | 422.00 → 399.35 | 12%, 18% |
| #1004 | 264.32 → 150.00 | 403.20 → 104.50 | 2,378.88 → 2,194.50 | 5% |
| #1005 | 50.00 → 50.00 | 180.00 → 91.96 | 1,130.00 → 1,041.96 | 5%, 18% |
| #1006 | 71.39 → 60.50 | 217.80 → 155.61 | 1,356.41 → 1,305.11 | 12%, 18% |
| #1007 | 0.00 → 0.00 | 230.40 → 127.00 | 1,510.40 → 1,407.00 | 12%, 5% |
| #1008 | 0.00 → 0.00 | 90.00 → 90.00 | 590.00 → 590.00 | 18%, 18% |

## 2. Order history and Khata

**Root causes.** Sorting compared raw day-first strings and never returned equality. Filtering converted date-picker values to the same day-first representation. Both paths compared the day before the year and month. The browser submits the settlement input as a string. The ledger used `+` before converting the payment to a number, and its positivity check admitted nonnumeric text.

**Changes.** `lib/dates.js` produces zero-padded year-first comparison keys and reads fiscal years from that representation. `lib/orders.js` changed only in `list`. The descending comparator uses those same keys and preserves input order for ties. Existing inclusive filters now compare chronologically. `lib/ledger.js` converts numbers and numeric strings, rounds to paise, rejects nonfinite or nonpositive payments before mutation and adds to a numeric settled total. `routes/customers.js` uses the recorded amount for the audit message.

| Verified case | Before | After |
| --- | --- | --- |
| Newest first | 1004, 1001, 1006, 1008, 1003, 1002, 1007, 1005 | 1008, 1007, 1006, 1005, 1004, 1003, 1002, 1001 |
| 2022-01-30 through 2022-02-02 | Empty | 1005, 1004 |
| 28/12/2021 through 05/01/2022 | Empty | 1002, 1001 |
| From 2022-03-01 | All eight | 1008, 1007 |
| Through 2022-01-05 | 1002, 1007, 1005 | 1002, 1001 |
| Meera's settled total after input `"500"` | String `"1200500"` | Number 1,700.00 |
| Meera's balance after payment | −1,198,067.99 | 732.01 |

Meera started with ₹1,200.00 settled and ₹1,232.01 due. A separate in-memory check ran the customers handler with a stub router and store writer. Invalid input returned 400 with no save. Input `"500.00"` returned 201, triggered one simulated save and produced the audit text “Meera Joshi settled ₹500 via UPI”.

## 3. Stock and cancellation

**Root causes.** The stock check rejected quantities equal to available units. Checkout deducts physical stock by item `id`, but release looked for `productId` and attempted to decrease wholesale reservations.

**Change in `lib/inventory.js`.** The check sums requested quantities per product and rejects only quantities above sellable stock, so duplicate lines cannot claim the same last unit. Release adds each quantity back to physical stock using `id`. The existing guard in `orders.cancel` already rejects a second cancellation before any mutation, so it required no edit.

| Verified case | Before | After |
| --- | --- | --- |
| DRY-001, 1 physical and 0 reserved | Qty 1 rejected | Qty 1 accepted, qty 2 rejected |
| SPC-001, 4 physical and 3 reserved | Qty 1 rejected | Qty 1 accepted, qty 2 rejected |
| Cancel pending #1007 | Status changed, DRY-001 stayed at 1 and OIL-001 at 22 | Status changed, DRY-001 rose to 3 and OIL-001 to 24 |
| Repeat cancellation | Already cancelled, stocks still 1 and 22 | Already cancelled, stocks still 3 and 24 |

Reservations stayed at 0 and 4. The existing Khata reversal reduced the customer's balance from ₹1,607 to ₹200. A second cancellation left the entire in-memory database unchanged.

## Scope, assumptions and limitations

- Invoices recalculate from order items and current coupon and HSN configuration. Historical rule changes could affect reprints because orders do not snapshot all rules.
- Date comparisons assume valid calendar dates in DD/MM/YYYY or YYYY-MM-DD. The fixture has no time of day, so equal dates keep their input order. The change adds no calendar validation or time-based ordering.
- The settlement fix prevents new concatenation errors. It does not reconstruct previously corrupted balances. The supplied database needed no repair.
- Testing covered library calls, rendered invoice HTML and a simulated customer handler. No live HTTP server, browser checkout or disk write was exercised. No dependencies were installed.
- Added `tests/workshop.test.js`, `docs/architecture.svg`, `AGENTS.md` and this report. The SVG was parsed and visually checked. No temporary copies or lock files were created.

### File integrity

These SHA-256 values matched before and after the work.

```text
5eb8a81a552ca87e4d0a1a5c78ae0312af93e45cb70f490470a761460c141b09  data/db.json
81663f16594a25e6abb2a1261442c55849fe282522378e1ca68d32d33ac095d7  package.json
```

## Full test results

Run from `ShopLedger-main/` with Node 18. No third-party modules are required.

```sh
node tests/workshop.test.js
```

The alternate command `node --test` also passed. On this machine it reported one test file. The direct run below shows every individual result. `node --check` also passed for all six changed application files and the test file.

```text
TAP version 13
# Subtest: GST audit reconciles all eight stored orders
ok 1 - GST audit reconciles all eight stored orders
  ---
  duration_ms: 3.590978
  ...
# Subtest: SAVE10 discounts the taxable base and respects the ₹150 cap
ok 2 - SAVE10 discounts the taxable base and respects the ₹150 cap
  ---
  duration_ms: 2.57468
  ...
# Subtest: mixed HSN slabs and flat coupon retain per-line GST and the paise split
ok 3 - mixed HSN slabs and flat coupon retain per-line GST and the paise split
  ---
  duration_ms: 0.82634
  ...
# Subtest: history is newest first without reordering stored orders
ok 4 - history is newest first without reordering stored orders
  ---
  duration_ms: 10.87015
  ...
# Subtest: inclusive ranges cross months and years in both input formats
ok 5 - inclusive ranges cross months and years in both input formats
  ---
  duration_ms: 0.92138
  ...
# Subtest: equivalent dates compare equally and fiscal years still turn in April
ok 6 - equivalent dates compare equally and fiscal years still turn in April
  ---
  duration_ms: 0.282763
  ...
# Subtest: a form payment of "500" leaves Meera owing ₹732.01
ok 7 - a form payment of "500" leaves Meera owing ₹732.01
  ---
  duration_ms: 1.082042
  ...
# Subtest: numeric payments add to a string total and round to paise
ok 8 - numeric payments add to a string total and round to paise
  ---
  duration_ms: 0.400286
  ...
# Subtest: invalid payments leave balances, entries and IDs untouched
ok 9 - invalid payments leave balances, entries and IDs untouched
  ---
  duration_ms: 2.940601
  ...
# Subtest: DRY-001 allows exactly one sellable unit and protects reservations
ok 10 - DRY-001 allows exactly one sellable unit and protects reservations
  ---
  duration_ms: 0.652392
  ...
# Subtest: SPC-001 allows exactly one sellable unit and protects reservations
ok 11 - SPC-001 allows exactly one sellable unit and protects reservations
  ---
  duration_ms: 0.294335
  ...
# Subtest: cancelling \#1007 restores both products and reverses Khata exactly once
ok 12 - cancelling \#1007 restores both products and reverses Khata exactly once
  ---
  duration_ms: 1.082142
  ...
1..12
# tests 12
# suites 0
# pass 12
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 52.006522
```
