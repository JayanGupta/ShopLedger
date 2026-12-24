# Issue report

| ID | Title | Source | Files changed | Status |
|---|---|---|---|---|
| A1 | Reject invalid order quantities | GitHub issue (number not supplied) | `routes/orders.js`, `public/js/app.js`, `test/shopledger.test.js` | Fixed |
| A2 | Compare order dates and settle khata correctly | GitHub issue (number not supplied) | `lib/dates.js`, `lib/orders.js`, `lib/ledger.js`, `test/shopledger.test.js` | Fixed |
| A3 | Sell the last unit and restore cancelled stock | GitHub issue (number not supplied) | `lib/inventory.js`, `test/shopledger.test.js` | Fixed |
| A4 | Make invoices match the ledger | GitHub issue (number not supplied) | `lib/invoice.js`, `lib/pricing.js`, `test/shopledger.test.js` | Fixed |
| B1 | Check duplicate product lines together | Additional issue found | `lib/inventory.js`, `test/shopledger.test.js` | Fixed |
| B2 | Reject invalid settlement amounts | Additional issue found | `lib/ledger.js`, `test/shopledger.test.js` | Fixed |
| B3 | Validate new order fields | Additional issue found | `routes/orders.js`, `test/shopledger.test.js` | Fixed |
| B4 | Escape text inserted into browser HTML | Additional issue found | `public/js/app.js`, `test/shopledger.test.js` | Fixed |
| B5 | Remove the hardcoded admin key | Additional issue found | `config.js`, `routes/reports.js`, `test/shopledger.test.js` | Fixed |
| B6 | Save the database using atomic replacement | Additional issue found | `lib/store.js`, `test/shopledger.test.js` | Fixed |
| B7 | Make line discounts sum to the order discount | Additional issue found | `lib/pricing.js`, `test/shopledger.test.js` | Fixed |

## 1. Issues reported on GitHub

### A1. Reject invalid order quantities

- **Problem:** The order route used `parseInt`, so `1.5` became `1`; zero, negative, and invalid values also became quantity `1`. The browser did the same truncation.
- **Example:** `{ "items": [{ "id": 2, "qty": 1.5 }] }` must return 400. A valid quantity of 3 must deduct exactly 3 from stock.
- **Root cause:** Both client and server parsed quantities as integers instead of checking the original JSON type and value.
- **Fix:** The route accepts only positive whole JSON numbers and rejects invalid values before any write. The browser displays an error and keeps the previous quantity.
- **Files changed:** `routes/orders.js`, `public/js/app.js`, `test/shopledger.test.js`.
- **Test:** `orders reject non-positive, fractional, and non-number quantities without changing data` checks invalid payloads leave the temporary database unchanged and valid quantities deduct the exact amount.

### A2. Compare order dates and settle khata correctly

- **Problem:** Date filters compared `DD/MM/YYYY` strings, which do not sort as calendar dates. Equal dates had no ID tie break. String settlement values concatenated with the settled total.
- **Example:** Filtering 2022-01-01 through 2022-01-31 returns orders 1002, 1003, and 1004; Meera's 500 payment makes settled total 1700 and balance 732.01.
- **Root cause:** The date helper converted ISO dates into day-first display strings for comparison, and settlement arithmetic used the incoming string directly.
- **Fix:** Both date formats normalize to sortable `YYYY-MM-DD` comparison keys while stored dates stay `DD/MM/YYYY`; order sorting uses descending date then descending ID. Settlement amount is converted and rounded before arithmetic.
- **Files changed:** `lib/dates.js`, `lib/orders.js`, `lib/ledger.js`, `test/shopledger.test.js`.
- **Test:** `orders filter and sort calendar dates newest first with id tie break` and `settlement string amounts add numerically and invalid amounts do not save`.

### A3. Sell the last unit and restore cancelled stock

- **Problem:** Stock checks rejected an order equal to the sellable quantity. Cancellation searched `productId` even though order lines use `id`, and changed `reserved` instead of physical `stock`.
- **Example:** Ghee and chilli powder can each sell their last available unit. Cancelling order 1007 restores ghee stock to 3 and sunflower oil stock to 24 while reserved oil remains 4.
- **Root cause:** The stock comparison used `>=`, and release logic used a mismatched field and the wholesale reservation counter.
- **Fix:** The check rejects only amounts above sellable stock. Cancellation finds products by item ID and adds quantity to physical stock. The existing cancelled status prevents restoring twice.
- **Files changed:** `lib/inventory.js`, `lib/orders.js`, `test/shopledger.test.js`.
- **Test:** `inventory permits exact sellable quantity, rejects combined oversell, and cancellation restores physical stock once`.

### A4. Make invoices match the ledger

- **Problem:** The invoice had separate tax and coupon calculations, applied percentage discounts to the tax-inclusive amount, and ignored coupon caps.
- **Example:** All eight saved orders must have the same invoice and ledger totals, with zero GST audit mismatches.
- **Root cause:** `lib/invoice.js` duplicated business rules already implemented by `pricing.computeTotals()`.
- **Fix:** Invoice calculations now use `pricing.computeTotals()`. The printed totals show the discount before taxable amount and GST.
- **Files changed:** `lib/invoice.js`, `lib/pricing.js`, `lib/reports.js`, `test/shopledger.test.js`.
- **Test:** `invoices reuse pricing totals and reconcile all saved orders` checks all eight saved orders and a zero mismatch count.

## 2. Additional issues we found

### B1. Check duplicate product lines together

- **Problem:** Two lines for the same product could each pass against the full stock amount.
- **Example:** Rice lines of 12 and 5 exceed its 16 sellable units and return 409 without changing stock.
- **Root cause:** The stock check compared each line independently.
- **Fix:** Sum requested quantity by product before comparing with sellable stock.
- **Files changed:** `lib/inventory.js`, `test/shopledger.test.js`.
- **Test:** `inventory permits exact sellable quantity, rejects combined oversell, and cancellation restores physical stock once`.

### B2. Reject invalid settlement amounts

- **Problem:** Non-numeric values could enter settlement arithmetic and corrupt balances.
- **Example:** `"abc"`, `"Infinity"`, zero, and negative amounts return 400 without saving. Overpayments remain allowed.
- **Root cause:** The ledger checked only whether an amount compared as positive and did not convert it first.
- **Fix:** Convert the amount to a number and require a finite value greater than zero before changing the customer or settlement list.
- **Files changed:** `lib/ledger.js`, `routes/customers.js`, `test/shopledger.test.js`.
- **Test:** `settlement string amounts add numerically and invalid amounts do not save`.

### B3. Validate new order fields

- **Problem:** Unknown payment modes, statuses, wrong types, and unknown customer IDs were accepted or silently defaulted.
- **Example:** A `card` mode, `cancelled` status, string customer ID, or unknown numeric customer ID returns 400 and does not save.
- **Root cause:** The route normalized payment mode but did not validate the allowed values or input types.
- **Fix:** Validate item array, payment mode, status, customer name, coupon, and customer ID before stock or ledger changes. Only cash, upi, khata and completed, pending are accepted.
- **Files changed:** `routes/orders.js`, `test/shopledger.test.js`.
- **Test:** `order field validation rejects invalid modes, statuses, types, and unknown customers`.

### B4. Escape text inserted into browser HTML

- **Problem:** Database text was concatenated into HTML tables and option lists, allowing markup and script injection.
- **Example:** A product name containing `<img src=x onerror=...>` is rendered as text rather than an element.
- **Root cause:** Dynamic values were written to `innerHTML` without HTML escaping; error messages were also inserted as HTML.
- **Fix:** Add `escHtml()` and apply it to dynamic database text used in HTML. Error messages use `textContent`; numeric IDs used in action URLs are converted to numbers.
- **Files changed:** `public/js/app.js`, `test/shopledger.test.js`.
- **Test:** `browser rendering escapes dynamic text before inserting HTML` checks the escaping helper and representative product, order, and settlement rendering sites.

### B5. Remove the hardcoded admin key

- **Problem:** The admin export endpoint used a key stored in source code.
- **Example:** With no `ADMIN_KEY`, both an unkeyed request and a request using the old hardcoded value return 403.
- **Root cause:** `config.js` included a fixed admin key.
- **Fix:** Read the key from `ADMIN_KEY`; deny export whenever it is unset or does not match.
- **Files changed:** `config.js`, `routes/reports.js`, `test/shopledger.test.js`.
- **Test:** `admin export is disabled when ADMIN_KEY is unset`.

### B6. Save the database using atomic replacement

- **Problem:** A process interruption during a direct database write could leave a partial JSON file.
- **Example:** A successful write leaves the new JSON at `DB_FILE` and no temporary file in the folder.
- **Root cause:** `store.write()` wrote directly over the database file.
- **Fix:** Write JSON to a temporary sibling file, then rename it over the configured database path. `DB_FILE` overrides the default path.
- **Files changed:** `lib/store.js`, `test/shopledger.test.js`.
- **Test:** `store reads DB_FILE and writes via same-folder temporary replacement`.

### B7. Make line discounts sum to the order discount

- **Problem:** Rounding each proportional line discount independently could make the line discounts differ from the coupon discount by a cent.
- **Example:** Three 100.00 lines with a 50.00 flat discount must have line discounts that sum to exactly 50.00.
- **Root cause:** Every line was rounded independently with no final remainder adjustment.
- **Fix:** Round each proportional allocation and assign the remaining discount to the final line. The cart-level discount and totals stay on the existing calculation path.
- **Files changed:** `lib/pricing.js`, `test/shopledger.test.js`.
- **Test:** `line discounts add up exactly to the cart discount`; invoice reconciliation also checks all saved order totals.

## 3. Known limitations

- The app has no user login.
- Anil Kulkarni has 200 settled but no matching settlement record. That historical data was not changed and no settlement was invented.
