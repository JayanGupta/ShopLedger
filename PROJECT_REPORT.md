# ShopLedger 0.8.4 | Independent submission review

ShopLedger is a Node.js and Express point-of-sale application for retail and wholesale sales. Checkout calculates coupon discounts and GST, deducts stock and optionally charges a customer’s Khata account. The application persists orders, settlements and audit entries in `data/db.json`.

**Review outcome** — All three [workshop tickets](https://codex-workshop-jayan.radiantbuffalo1.chatgpt.site/) met their stated functional examples. All 33 tests passed. Two additional HTTP inputs exposed unresolved integrity defects. The workshop’s test organization and historical process requirements have qualifications below.

## Measured results

The baseline was the local ShopLedger-main.zip. Its database matched the working database byte for byte. Baseline figures came from executing the archived modules in isolation. The reviewed results include live HTTP requests against the completed application.

| Check | Archived project | Reviewed project |
|---|---|---|
| Current suite against each version | 12 passed, 21 failed | 33 passed, 0 failed |
| GST audit | 7 of 8 mismatched, ₹612.01 absolute difference | 8 matched, ₹0.00 difference |
| Invoice #1002 | ₹1,083.24 | ₹963.90 including ₹45.90 GST |
| Invoice #1004 | ₹2,378.88 | ₹2,194.50 after ₹150 discount |
| First result in history | #1004 | #1008 |
| January 2022 filter | All 8 orders | #1004, #1003, #1002 |
| ₹500 string payment on ₹1,232.01 due | −₹1,198,067.99 due | ₹732.01 due |
| Last sellable unit of DRY-001 and SPC-001 | Both rejected | Both sold |
| DRY-001 after cancelling #1007 | 1 physical unit | 3 physical units |

## Ticket 1 — Invoice and GST

`lib/invoice.js` calls the same pricing function as checkout. It maps gross amounts, HSN rates and line taxes into invoice rows. The shared calculation caps the coupon, allocates the discount proportionally, then taxes each discounted line.

The five invoice tests cover mixed rates, uncouponed 18% items, SAVE10, its cap and the CGST/SGST split. Their example IDs refer to synthetic carts. The HTTP review separately compared the actual eight printable invoices with stored subtotal, discount, GST and total. None showed a reconciliation warning.

A new mixed-rate cart with SAVE10 produced ₹2,180.00 gross, ₹150.00 discount, ₹118.44 GST and ₹2,148.44 payable. Preview, creation response, saved order and invoice agreed. The GST report checked nine orders with zero discrepancies and returned to eight after cancellation.

## Ticket 2 — Order history and Khata

`lib/dates.js` supplies year-first comparison keys. Only the listing function changed in `lib/orders.js`. It sorts a copy newest first and compares inclusive bounds while retaining Indian display dates. `routes/customers.js` passes the raw payment to `lib/ledger.js`, which validates and converts it before addition.

HTTP history returned #1008 through #1001 in descending order. January matched in both supported formats. January 30 through February 2 included #1005 and #1004. December 28 through January 5 included #1002 and #1001. Both one-sided ranges and combined status and coupon search returned the expected IDs.

Posting `"500"` produced a numeric receipt and reduced the balance to ₹732.01. A further numeric ₹0.50 left ₹731.51. Null, empty text, malformed text, zero, a negative amount, true and an array each returned HTTP 400. The copied database remained byte-identical across those rejections.

## Ticket 3 — Stock and cancellation

`lib/inventory.js` sums repeated product lines and rejects requests above physical stock less wholesale holds. Release adds units back to physical stock. The existing cancellation guard prevents a second release or debit reversal.

| SKU | Starting physical / held | After sale | After cancellation |
|---|---|---|---|
| DRY-001 | 1 / 0 | 0 / 0 | 1 / 0 |
| SPC-001 | 4 / 3 | 3 / 3 | 4 / 3 |

HTTP checkout rejected two units, duplicate one-unit lines and subsequent purchases after depletion with 409. Buying both last units together charged ₹750.40 to Khata. Cancellation restored the complete product and customer API lists. Cancelling pending #1007 restored two units of each item, preserved holds and reduced the balance by ₹1,407.00.

For the cash cart, the new Khata order and #1007, the first cancellation returned 200. Each repeat returned 400 and left the entire copied database byte-identical, including balances, stock and audit history.

## Remaining findings

1. **High — An order can start cancelled.** Posting a Khata order with `status: "cancelled"` returned 201, reduced stock from 18 to 17 and raised the balance from ₹731.51 to ₹1,403.51. Cancellation then returned 400. Reject this initial status before charging or reserving. The affected creation route lies outside the workshop’s permitted edit list.
2. **Medium — Receipt precision can exceed ledger precision.** A payment of `"0.001"` returned 201 and a receipt for that amount while the balance stayed ₹731.51. Reject fractional paise before recording a receipt.

Both findings were reproduced in the disposable copy. This review changed no application code.

## Tests, files and workshop compliance

Node.js v26.15.1 ran `node --test` twice in the working project. Both runs passed all 33 tests with no skips, cancellations or pending tests. The final run took 363 ms. HTTP checks were separate from this count.

| Area | Changed application files relative to the ZIP | Added tests and count |
|---|---|---|
| Invoice | `lib/invoice.js` | `test/invoice.test.js` (5) |
| History and Khata | `lib/orders.js`, `lib/dates.js`, `lib/ledger.js`, `routes/customers.js` | `test/orders.test.js` (9), `test/dates.test.js` (3), `test/ledger.test.js` (5) |
| Stock and cancellation | `lib/inventory.js` | `test/inventory.test.js` (7), `test/cancellation.test.js` (4) |

Other additions relative to the ZIP are `AGENTS.md`, `docs/architecture.svg` and this report. All six changed application files fall within the permitted scope. No dependency changes were needed.

Ticket 2 splits coverage across files instead of the requested `test/orders-ledger.test.js`. Ticket 3 lacks a committed zero-quantity characterization and a single pending reserve-to-cancel test. Separate in-memory checks confirmed that inventory.check accepts zero and that reserving then cancelling a pending order restored the original catalog. The creation route converts zero to one. Several characterization titles omit the requested colon. No Git history was available to establish the original test-first sequence or earlier characterization results. The archive comparison demonstrates regression coverage retrospectively.

## Isolation and data integrity

Dependencies were installed only in a disposable copy. The exported Express app listened on `127.0.0.1:61664` using an OS-assigned port. The server closed and the installed copy was removed. The original project had no node_modules directory or package-lock.json before or after review. SHA-256 values matched before and after testing.

| Original file | Unchanged SHA-256 |
|---|---|
| `data/db.json` | `5EB8A81A552CA87E4D0A1A5C78AE0312AF93E45CB70F490470A761460C141B09` |
| `package.json` | `81663F16594A25E6ABB2A1261442C55849FE282522378E1CA68D32D33AC095D7` |
| `config.js` | `49B4AF3B1D5187082410D4B60722B9607F061FC47B552BC5175991A27E36F17F` |

## Running ShopLedger

Use Node.js and npm. Run `node --test` from the directory containing package.json. The npm test script is still a placeholder. To try the application without affecting the submission, open PowerShell in that directory and run the following commands.

```powershell
$demo = Join-Path $env:TEMP ("ShopLedger-" + [guid]::NewGuid())
Copy-Item -LiteralPath $PWD.Path -Destination $demo -Recurse -ErrorAction Stop
Set-Location -LiteralPath $demo -ErrorAction Stop
npm.cmd install
$env:PORT = '3000'
npm.cmd start
```

Open [localhost on port 3000](http://localhost:3000). Choose another free port if necessary. Orders and settlements write to the copy’s database. Stop the server with Ctrl+C.
