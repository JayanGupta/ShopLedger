# Ticket 2 - Order History and Khata

## Scope and requirements

Correct order-history sorting and inclusive date filtering for DD/MM/YYYY and YYYY-MM-DD. Preserve search, status and fiscal-year behavior. Accept numeric and numeric-string Khata payments, reject invalid amounts without writes, and keep monetary totals consistent to paise. Preserve Ticket 1 GST behavior, credit-limit policies, revenue calculations and the original database.

The work starts from Ticket 1 commit `dd4d77f` on `fix/ticket-2-order-history-khata`.

## Bugs and root causes

- Order dates were compared as DD/MM/YYYY strings. The day took precedence over the month and year.
- Date-picker bounds were converted to DD/MM/YYYY before lexical comparisons, so ranges included unrelated orders or omitted valid ones.
- Khata settlement added a string payment directly to the numeric total, causing concatenation. Validation also admitted some nonnumeric and non-finite values.
- Floating-point accumulation could retain fractions such as 200.29999999999998.
- Large payments and accumulated totals could overflow monetary rounding and serialize as null. Unsafe settlement sequences also needed validation.

## Order history

`lib/dates.js` now builds a validated YYYYMMDD comparison key. Invalid dates sort last and are excluded from date-filtered results. Invalid bounds yield an empty result. `lib/orders.js` sorts newest first, preserves input order for equal dates, and applies inclusive bounds alongside the existing search and status filters. Fiscal-year calculation remains unchanged.

| Original eight-order example | Before | After |
|---|---|---|
| Newest-first IDs | 1004, 1001, 1006, 1008, 1003, 1002, 1007, 1005 | 1008, 1007, 1006, 1005, 1004, 1003, 1002, 1001 |
| February 2022 | 6 orders, including other months | 1005 and 1006 |
| 02/02/2022 through 18/02/2022 | 1002, 1003, 1005, 1006, 1007, 1008 | 1005 and 1006 |
| January 2020 | 8 orders | No orders |

Additional checks cover ISO and local formats, leap days, equal dates, one-sided and reversed ranges, combined search/status, and the March/April fiscal-year boundary.

## Khata calculations

For seed customer 1, opening balance 450.00 plus billed 1982.01 minus settled 1200.00 gives 1232.01. A payment of "100" now records 100.00, total settled 1300.00 and balance 1132.01. Previously the settled value became the string "1200100" and the balance became -1197667.99.

The ledger converts accepted payments to integer paise before addition and subtraction, then checks that resulting values can be represented safely as monetary numbers. For customer 2, payments 0.1 and "0.2" now produce 200.30 settled and 119.70 outstanding. JSON numbers may display 200.3.

Payment, customer totals, calculated balance, settlement sequence and record collection are validated before mutation. Unsafe values return a validation error without allocating an ID or recording a payment. Payments are rounded to two decimals using the existing rounding rule; amounts that round to zero are rejected. See [Ticket 2 review notes](ticket-2-review.md) for input and rounding limitations.

## Test data and privacy

`test/fixtures/ticket-2-seed.json` retains the eight original order IDs, dates, statuses, item values, monetary totals and customer relationships. Customer names, phone numbers and GSTINs use synthetic placeholders, including references in orders, settlements and audit text. Tests clone the fixture in memory. A comparison against the original seed verified the business fields and relationships and checked that original customer identity values were absent.

The original database is never used as a writable test fixture.

## Verification

- Initial characterization run: 14 passed, 7 failed out of 21. Failures covered sorting, date ranges, string settlements and invalid amounts.
- After the first fix: 21 passed. A subsequent decimal accumulation regression failed before the precision correction and passed afterward, bringing the suite to 22.
- Four overflow and sequence regressions failed before the safety fix and passed afterward.
- Latest `node --test`: **26 passed, 0 failed**. This includes the five Ticket 1 GST tests and 21 Ticket 2 tests.
- Latest isolated API run: **28 checks passed, 0 failed**. The runner also counts the parent test, reporting 29 passes. The API used an in-memory storage adapter and an ephemeral loopback port. It exercised nine date/filter/fiscal checks, three payment checks, ten invalid-input checks, numeric settlement records, four safety checks, and Ticket 1 GST reconciliation across all eight seed orders.
- Rejected API requests left the in-memory database unchanged and did not invoke the storage write adapter.

The clone database and original ZIP seed SHA256 values were unchanged during verification:

- Clone: `D256B6C66CE909F02477464B85281E4224DAE570584DDE306A4ADC77780C873C`
- ZIP seed: `5EB8A81A552CA87E4D0A1A5C78AE0312AF93E45CB70F490470A761460C141B09`

## Focused safety review

The previous non-finite overflow path is rejected before mutation, and the new regressions pass. **A high-impact precision edge case remains for very large accepted values.** In an in-memory probe, the decimal string "45035996273704.02" was accepted and recorded as 45035996273704.03. Conversion to a JavaScript Number and rounding can lose a paise near the upper range before the safe-integer checks. The existing tests do not cover this boundary.

A clean high-risk sign-off cannot be given yet. Review a tighter representable range or exact decimal-string parsing and add boundary regressions before approving the safety fix. No source change was made as part of this documentation review.

Other limitations include JavaScript numeric syntax such as hexadecimal strings, legacy fiscal-year handling of malformed dates, and rounding sub-paise payments. Credit-limit and revenue policies remain unchanged. Pending orders still contribute to the existing dashboard revenue calculation; the team has not confirmed a policy change.

## Files and Git comparison

Relative to `dd4d77f`, tracked Ticket 2 source changes were

```text
lib/dates.js  | 29 insertions
lib/ledger.js | 57 insertions, 7 deletions
lib/orders.js | 10 insertions, 12 deletions
3 files changed, 96 insertions, 19 deletions
```

Git's full tracked diff also includes the pre-existing `data/db.json` change (40 insertions, 4 deletions). Untracked files do not appear in `git diff --stat`.

Files eligible by scope for a future Ticket 2 staging review

- `lib/dates.js`
- `lib/orders.js`
- `lib/ledger.js`
- `test/order-history-khata.test.js`
- `test/fixtures/ticket-2-seed.json`
- `docs/ticket-2-review.md`
- `docs/ticket-2-order-history-khata.md`

Keep `data/db.json`, `.idea/` and `package-lock.json` excluded. No files were staged, committed or pushed during this review.
