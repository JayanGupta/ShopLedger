# ShopLedger project instructions

ShopLedger is the supplied Node.js and Express practice app. The local stable build covers all three workshop tickets. Read `docs/SOW.md` for scope and `docs/SOP.md` for the workflow. Respond in English. Use @Browser for browser tasks and its keep-open control for newly opened tabs. Keep project artifacts and test copies inside this workspace.

## Ticket boundaries

- Invoice and GST use the same per-line pricing, HSN slabs, coupon caps, and rounding as checkout. Make invoice changes in `lib/invoice.js`. Preserve the invoice figure fields the audit uses and the actual stored order figures the audit compares.
- Order history uses sortable date keys for both calendar formats while preserving the fiscal-year helper. Make list changes in `lib/orders.js` and date conversion changes in `lib/dates.js`. Validate and add Khata settlement amounts numerically with the existing settlement API and data model.
- Inventory availability is physical stock minus wholesale reserves. Checkout deducts physical stock. Cancellation restores once using saved order line IDs and keeps wholesale reserves in place.

## Verification

- Use in-memory fixtures with `node:test` and `node:assert/strict`. Exercise the existing public functions and supported data shapes. Save a failing regression run before changes when fixing a ticket, and rerun the complete suite after integration.
- Keep the source ZIP and its `data/db.json` unchanged. Use a disposable copy inside this workspace for runs that write data. Use the existing dependencies and bind the server to loopback. Keep dependencies and temporary test data out of the release ZIP.
- Save reproducible instructions and sanitized results in `docs/` and `Workshop evidence/`. Account activation is complete. The separate HMS Medico bug bounty is outside this project.
