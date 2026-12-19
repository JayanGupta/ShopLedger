# ShopLedger operating procedure

Use the [README](../README.md) to run the stable build and the [acceptance matrix](SOW.md) for expected behavior. All commands assume Node.js 22 or newer.

## 1. Reproduce safely

1. Use the organizer’s unchanged ZIP as the baseline. Record the seed checksum with `shasum -a 256 data/db.json`.
2. Keep the working test app in a disposable extraction. Run runtime checks against that copy only. An order, cancellation, or credit payment writes to the JSON data file next to that app.
3. Run `npm ci` in a release copy with the new lockfile. A fresh starter ZIP has no lockfile and can install its declared dependencies using `npm install --no-package-lock`.
4. Run `npm test` in the stable release or `node --test` directly. Unit tests use in-memory fixtures. When changing a ticket, record current behavior, add the intended regression, run it against the affected baseline, and rerun the full suite after the repair.

## 2. Verify through the normal UI

1. **Invoice and GST.** Open **Inventory & GST Audit**. Confirm all eight active invoices balance on a fresh extraction. Open invoice #1002 and compare tax, discount, and total. Verify the coupon cap on #1004.
2. **History and Khata.** Open **Order History** and compare the newest-to-oldest order with the matrix. Apply Jan 30 through Mar 15, 2022 and verify both bounds. In **Customer Khata**, enter 500 for Meera and confirm the new balance. The browser sends the amount as text.
3. **Stock and cancellation.** In **New Order (POS)**, buy one each of DRY-001 and SPC-001. Confirm both show zero sellable and another buy is rejected. Cancel the new order and then pending #1007. Confirm the resulting physical and reserved quantities in the inventory view.
4. Confirm the same values through the HTTP endpoints and copied data file. Check invalid settlement amounts, overstock, duplicate product lines, and repeated cancellation for both status and absence of writes.
5. Stop the loopback server with Ctrl+C. Verify the original fixture still matches its checksum.

## 3. Verify the release ZIP

Extract it into a new directory, install using `npm ci`, run `npm test`, and confirm the startup route responds. The ZIP includes the application, fixture, lockfile, tests, documentation, and sanitized evidence. Temporary server data and installed dependencies stay outside the ZIP.

[Release results](WORKSHOP-RESULTS.md) · [Architecture](architecture.svg)
