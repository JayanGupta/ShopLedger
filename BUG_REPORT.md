# ShopLedger bug audit

Audit date: 2026-11-29. Status reflects the pre-fix audit and is updated as work completes.

## Confirmed defects

### BUG-001 — Invoice differs from checkout
- **Location:** lib/invoice.js (computeInvoiceFigures); lib/pricing.js (computeTotals).
- **Reproduce:** Price an HSN 5% item with SAVE10 above its cap, then compare invoice figures with checkout figures.
- **Expected / actual:** The invoice must match the billed GST, discount, and total; it instead uses a default rate when no stored gstRate exists and discounts after tax without the cap.
- **Root cause:** Invoice pricing duplicates and diverges from checkout pricing.
- **Severity:** High. **Status:** Fixed.
- **Proposed fix:** Reuse checkout pricing figures when building invoice figures.

### BUG-002 — Order sorting and date filtering are not chronological
- **Location:** lib/orders.js (list); lib/dates.js (normalizeDateKey).
- **Reproduce:** Filter or sort orders spanning different months or years, such as 28/12/2021 and 05/01/2022.
- **Expected / actual:** Dates should be compared chronologically; DD/MM/YYYY strings are compared lexically, producing incorrect ordering and range results.
- **Root cause:** Normalization returns a display-format date, then string comparisons and sort are used.
- **Severity:** High. **Status:** Fixed.
- **Proposed fix:** Convert accepted date formats to a sortable YYYYMMDD key before filtering and sorting.

### BUG-003 — Khata settlement accepts non-numeric amounts and corrupts balances
- **Location:** routes/customers.js (settlement route); lib/ledger.js (recordSettlement).
- **Reproduce:** Submit a settlement amount as a string (as the browser does) or non-numeric text.
- **Expected / actual:** A positive numeric amount should update numeric totals; the string is concatenated into totalSettled, and invalid text can produce NaN balances.
- **Root cause:** The request amount is not converted and validated before ledger arithmetic.
- **Severity:** Critical. **Status:** Fixed.
- **Proposed fix:** Convert with Number, require a finite positive amount, and use that value everywhere.

### BUG-004 — The last sellable unit cannot be sold
- **Location:** lib/inventory.js (check).
- **Reproduce:** Set sellable stock to 1 and order quantity 1.
- **Expected / actual:** The unit should be sellable; the >= comparison rejects it.
- **Root cause:** The stock check treats equal quantity as insufficient.
- **Severity:** High. **Status:** Fixed.
- **Proposed fix:** Reject only quantities greater than sellable stock.

### BUG-005 — Cancelling an order does not restore physical stock
- **Location:** lib/orders.js (cancel); lib/inventory.js (release).
- **Reproduce:** Place and cancel an order, then inspect the product stock.
- **Expected / actual:** Physical stock should be restored; release looks for productId while stored order lines contain id, and it changes reserved rather than stock.
- **Root cause:** Order-line identifier and reversal operation do not match the reservation operation.
- **Severity:** High. **Status:** Fixed.
- **Proposed fix:** Find by stored id and add cancelled quantities back to physical stock.

### BUG-006 — Repeated order lines can oversell a product
- **Location:** routes/orders.js (order item construction); lib/inventory.js (check and reserve).
- **Reproduce:** Submit two lines for the same product with quantity 6 each when stock is 10.
- **Expected / actual:** The combined quantity should be rejected; each line passes independently and reservation leaves stock at -2.
- **Root cause:** Availability is checked per line rather than per product.
- **Severity:** Critical. **Status:** Fixed.
- **Proposed fix:** Aggregate requested quantities by product before validating availability.

## Confirmed findings requiring a product or security decision

### BUG-007 — Unescaped stored data is inserted into browser HTML
- **Location:** public/js/app.js (loadOrders and renderKhataTable).
- **Reproduce:** Submit markup in a custom customer name or settlement note, then view order history or settlements.
- **Expected / actual:** Text should render as text; it is interpolated into innerHTML.
- **Root cause:** No HTML escaping at these sinks.
- **Severity:** High. **Status:** Blocked — decide whether this internal app requires browser-side output encoding hardening in this change.

### BUG-008 — Admin export exposes all data behind a hard-coded query key
- **Location:** config.js (adminKey); routes/reports.js (GET /admin/export).
- **Reproduce:** Request the endpoint with the source-visible key.
- **Expected / actual:** Export access should require protected authorization; it uses a hard-coded URL parameter.
- **Root cause:** No authentication/authorization design exists.
- **Severity:** Critical. **Status:** Blocked — requires an authentication and secret-management decision.

### BUG-009 — HSN “prefix” configuration is exact-match only
- **Location:** config.js (tax.hsnSlabs); lib/tax.js (getRateForItem).
- **Reproduce:** Calculate tax for HSN 10063010; it falls back to 18% while 1006 maps to 5%.
- **Expected / actual:** Whether full HSN codes should inherit prefix slabs is not established by a business rule, despite the configuration comment.
- **Root cause:** Exact object-key lookup.
- **Severity:** Medium. **Status:** Blocked — requires GST/tax-policy confirmation.

### BUG-010 — Whole-file JSON writes can lose concurrent updates
- **Location:** lib/store.js (read and write).
- **Reproduce:** Concurrent requests can read the same JSON snapshot and overwrite each other's mutations.
- **Expected / actual:** Independent orders and settlements should persist; there is no lock, transaction, or atomic replacement.
- **Root cause:** Single shared JSON file with read-modify-write persistence.
- **Severity:** High. **Status:** Blocked — requires a persistence/concurrency design decision.

## Implementation results

### Fixed bugs

- **BUG-001:** Invoice figures now use the same pricing calculation as checkout.
- **BUG-002:** Date filtering and newest-first order sorting use a chronological sortable key.
- **BUG-003:** Settlement inputs are converted to finite positive numbers before ledger updates.
- **BUG-004:** Stock equal to the requested quantity is allowed.
- **BUG-005:** Cancellation restores physical stock using the stored order-line id.
- **BUG-006:** Inventory availability aggregates quantities for repeated product lines.

### Files changed

- BUG_REPORT.md
- lib/dates.js
- lib/inventory.js
- lib/invoice.js
- lib/ledger.js
- lib/orders.js
- test/bug-fixes.test.js

### Tests and verification

- node --test: 7 tests passed, 0 failed.
- npm run: no lint, build, or type-check script is defined; the package test script is a placeholder and was not used.
- git diff --check: passed with no whitespace errors.
