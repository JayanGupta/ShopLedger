# ShopLedger lifecycle evidence

## Provenance
The existing ticket-fix commits on this branch list Claude as a co-author on GitHub. This Codex session reviewed the fixes, identified duplicate-product overselling, implemented the combined-quantity check, and added a regression test. Earlier model variants and reasoning effort are unverified.

## Eight-stage project record
The workshop's complete official stage names were not provided. This is a working mapping.

| Stage | Evidence | Model and effort |
| --- | --- | --- |
| Understand | Reviewed the GST, order/Khata and inventory tickets against the modules. | Codex session; effort unavailable |
| Plan | Scoped the remaining duplicate-product issue to inventory validation and a test. | Same session; effort unavailable |
| Design | Sum quantities per product before comparing with sellable stock. | Same session; effort unavailable |
| Implement | See lib/inventory.js and the combined-quantity commit. | Same session; effort unavailable |
| Test | Added test/inventory.test.js coverage for overselling and valid duplicate lines. Local suite passed 9/9. | Same session; effort unavailable |
| Review | Compared invoice totals, date filters, settlement arithmetic and cancellation behavior. | Same session; effort unavailable |
| Release | Fork branch contains AGENTS.md, tests and the fixes. Run npm install and npm start with Node 22+. | Same session; effort unavailable |
| Automate | npm test runs the regression suite using temporary databases. | Same session; effort unavailable |

## Prompt and decision summary
The user requested a review of three billing tickets and then a fix for duplicate-product stock checks. The fix aggregates quantities by product ID while keeping valid repeated lines usable.

## Verification
The local submission copy passed 9 tests on Node 24.10.0. GST reconciliation reported 0 mismatches across 8 fixture orders. Invoice totals included #1002 963.90, #1004 2194.50, #1007 1407.00 and #1008 590.00 rupees. The GitHub branch has not independently run CI in this session.
