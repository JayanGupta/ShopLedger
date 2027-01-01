# ShopLedger workshop

ShopLedger is a Node.js and Express point-of-sale app with GST invoicing,
inventory, order history, and customer credit (Khata). See the
[architecture diagram](docs/architecture.svg) and [project instructions](AGENTS.md).

## Run the tests

Use Node.js 22 or newer. From the project directory, run `node --test`.
The tests use Node's built-in runner and independent in-memory fixtures.
The original `npm test` script is a placeholder.

## Reproduce in a disposable copy (macOS)

Run this from the repository root. Use the desired revision in place of
`HEAD` to replay a checkpoint. Each run starts with its own copy of the data.

```sh
(
  set -e
  demo=$(mktemp -d)
  git archive HEAD | tar -xf - -C "$demo"
  cd "$demo"
  node --test
  npm install --ignore-scripts --no-audit --no-fund
  PORT=3100 npm start
)
```

Use an available port and open the matching localhost URL. Check the GST audit
first, then apply the date filters and payment below. Sell one unit each of
DRY-001 and SPC-001. Compare stock just before and after cancelling #1007.
Stop the temporary server with Ctrl+C.

## Results

| Ticket | Defect | Fix and verified result |
| --- | --- | --- |
| Invoice and GST | A second calculation ignored the HSN tax rate and applied discounts after tax without enforcing the cap. | Invoices share checkout pricing. The sample audit went from 7 mismatches to 0 across 8 orders. Invoice #1002 shows ₹963.90 including ₹45.90 GST. |
| History and Khata | Day-first strings sorted incorrectly. Settlement input could concatenate with the previous amount. | Date comparison uses year-first keys. Payments convert numeric strings and reject invalid amounts. The Jan 30 to Feb 2 range shows #1005 then #1004. A ₹500 payment leaves Meera with ₹732.01 due. |
| Stock and cancellation | The final unit failed the stock check. Cancellation looked up the wrong field and attempted to change reservations. | Stock checks count all lines per product. Cancellation returns deducted units to physical stock while retaining wholesale reservations. Both last-unit scenarios and repeated cancellation of #1007 were checked. |

## Verification evidence

Run `node --test` at `9b03f2e` to replay all nine original cases. The final suite
includes regression and boundary tests. Each test name in the table starts
with `CURRENT BEHAVIOUR:`.

| Test name after prefix | What it pins before the fix | Looks wrong? |
| --- | --- | --- |
| invoice #1001 | Mixed 5% and 12% example charged ₹196.20 GST instead of ₹86 | Yes |
| invoice #1002 | SAVE10 invoice ₹1,083.24 vs ₹963.90 billed | Yes |
| invoice #1004 | Discount ₹264.32 exceeds ₹150 cap | Yes |
| invoice #1008 | Both totals ₹590 at 18% | No |
| date normalization and history | Day-first sorting puts January before March and drops the inclusive range | Yes |
| numeric and string settlements | Numeric 500 gives ₹732.01 due. String "500" produces "1200500" settled | Yes |
| invalid amounts | Zero and negative payments fail, but a nonnumeric string passes | Yes |
| stock and reservation boundaries | With one sellable unit, quantities 1 and 2 fail and 0 passes | Yes |
| order reserve and cancellation | Physical stock goes 4, 3, 3 while reserved stays at 3 | Yes |

The workshop uses a 5% and 12% example for #1001. The ZIP contains 18% and 5%.
The final tests keep both. They also check the actual #1004 HSN and its
₹2,194.50 total.

### Review and recheck

All 21 tests passed after review. Additional checks cover individual date bounds,
explicit GST rates, multi-item cancellation, and two defects found during review.
A negative quantity could offset a later line. A sub-paisa payment could create a
record without changing the balance. The affected modules now reject those inputs.

A private GitHub Actions run on Node 24 checked disposable copies of the
original and reviewed source on separate loopback ports. Chrome verified the
rendered invoice for #1002. Live HTTP checks exercised the other routes.
The public branch has the same application, test and data files as the verified
revision. The test suite uses in-memory fixtures.

| Check | Before | After |
| --- | --- | --- |
| GST audit and invoice #1002 | 7 mismatches, warning present | 0 of 8 mismatched, warning cleared |
| First order and Jan 30–Feb 2 inclusive | #1004, empty range | #1008, then #1005 and #1004 in range |
| ₹500 string settlement | −₹1,198,067.99 due | ₹732.01 due |
| Last-unit checkout for both SKUs | Both HTTP 409 | Both HTTP 201 |
| Cancel #1007 twice | HTTP 200 then 400, zero units restored | HTTP 200 then 400, two units restored per item |

Both servers stopped after verification. The original data file
matches the ZIP, with SHA-256
`5eb8a81a552ca87e4d0a1a5c78ae0312af93e45cb70f490470a761460c141b09`.
The original project has no lock file.

Invoice recalculation uses current tax and coupon rules. Historical rule changes
would require a separate design decision.
