# ShopLedger verification

Run `npm test` with Node 22 or later. The tests use the built-in Node test runner and fresh in-memory copies of the original data. No server or database reset is required.

| Reproduction | Original | Fixed |
| --- | --- | --- |
| Open GST Audit | 7 mismatches, ₹612.01 absolute difference | All 8 reconcile |
| Print #1002 | ₹1,083.24 including ₹183.60 GST | ₹963.90 including ₹45.90 GST |
| Print #1004 | Coupon cap ignored | ₹150 discount, ₹2,194.50 total |
| Filter history to January 2022 | All 8 orders | #1004, #1003, #1002 |
| Settle ₹500 for Meera as form text | Balance −₹1,198,067.99 | ₹732.01 due |
| Buy the last sellable DRY-001 or SPC-001 | Rejected | Allowed, wholesale holds preserved |
| Cancel #1007 | Stock unchanged | Both SKUs gain two units, debit reversed once |

## Implementation

The invoice maps the checkout calculator's line breakdown into the existing print format. It still recalculates independently of stored totals, so the audit can flag discrepancies. Historical prices and HSN come from the order. Changes to coupon definitions or tax rules could still affect future reprints.

History compares year-first keys without changing display dates. Payments are validated before any ledger mutation. Inventory checks sum duplicate lines by product and cancellation reverses the physical deduction.

## Recorded test runs

Node v24.24.0. The first commit adds tests to unchanged production code. The second applies the fixes. These are terminal transcripts, not screenshots.

### Before

```text

> shopledger@0.8.4 test
> node --test

✖ GST audit reconciles all eight original orders (2.702422ms)
✖ printed #1002 applies SAVE10 before GST (1.354079ms)
✖ #1004 respects coupon cap (0.323765ms)
✖ history sorts across years without reordering storage (0.414116ms)
✖ January range is inclusive and accepts both date formats (0.432488ms)
✖ Khata adds a form payment numerically and preserves paise (0.960226ms)
✖ invalid payments leave the ledger untouched (0.285253ms)
✖ sell the last unit but preserve reserved units (5.420403ms)
✖ duplicate cart rows cannot oversell (0.313079ms)
✖ cancel #1007 restores physical stock once and reverses Khata (1.333785ms)
ℹ tests 10
ℹ suites 0
ℹ pass 0
ℹ fail 10
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 136.247659

```

### After

```text

> shopledger@0.8.4 test
> node --test

✔ GST audit reconciles all eight original orders (3.335635ms)
✔ printed #1002 applies SAVE10 before GST (1.532156ms)
✔ #1004 respects coupon cap (0.364739ms)
✔ history sorts across years without reordering storage (8.899391ms)
✔ January range is inclusive and accepts both date formats (0.761987ms)
✔ Khata adds a form payment numerically and preserves paise (2.684112ms)
✔ invalid payments leave the ledger untouched (1.548332ms)
✔ sell the last unit but preserve reserved units (0.806097ms)
✔ duplicate cart rows cannot oversell (0.292687ms)
✔ cancel #1007 restores physical stock once and reverses Khata (1.929177ms)
ℹ tests 10
ℹ suites 0
ℹ pass 10
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 186.70099
```
