# Ticket 3 - Stock and Cancellation

## Scope and root causes

Allow orders to consume the last sellable unit, reject quantities exceeding sellable stock, and restore physical stock on cancellation while preserving reserved stock. Cancellation must reverse Khata billing once and reject a repeat cancellation.

- `inventory.check` used `>=`, rejecting a quantity equal to sellable stock. It also checked repeated product lines independently.
- `inventory.release` looked for `productId` while order items use `id`, and reduced reserved stock instead of restoring physical stock.
- `orders.cancel` already guards against duplicate cancellation and calls the existing Khata reversal. Neither required modification.

## Before and after

| Check | Before | After |
|---|---|---|
| Last DRY-001 unit | Rejected | Accepted |
| Last SPC-001 unit | Rejected | Accepted |
| Quantity above sellable stock | Rejected | Rejected |
| Repeated lines exceeding sellable stock | Independent checks; could oversell | Combined quantity rejected |
| Cancel pending #1007 | Physical stock not restored | Physical stock restored; reservations unchanged |
| Duplicate cancellation and Khata reversal | Existing guard and reversal | Verified once |

## Verification

Before the fix, the focused test run had 3 passes and 4 failures. After the fix, `node --test` reported **33 passed, 0 failed**, including all 26 existing Ticket 1 and Ticket 2 tests and seven Ticket 3 tests.

The actual order API was exercised on an ephemeral loopback port with a temporary database copied from the original ZIP seed. The temporary server and database were removed after verification.

| API check | Result |
|---|---|
| DRY-001, quantity 1 | HTTP 201; stock 1 to 0, reserved 0 unchanged |
| SPC-001, quantity 1 | HTTP 201; stock 4 to 3, reserved 3 unchanged |
| Further order after last sellable unit | HTTP 409; database unchanged |
| Two SPC-001 lines of quantity 1 | HTTP 409; database unchanged |
| Cancel #1007 | HTTP 200; product 6 stock 1 to 3, reserved 0 unchanged; product 4 stock 22 to 24, reserved 4 unchanged |
| #1007 Khata | Billed 1407 to 0, balance 1607 to 200 |
| Cancel #1007 again | HTTP 400; database unchanged |

The original database checksums were unchanged during verification. The test suite uses the existing synthetic Ticket 2 seed fixture.

## Changed files

- `lib/inventory.js` checks combined quantities and restores physical stock by item ID.
- `test/stock-cancellation.test.js` contains seven focused regression tests.
- `docs/ticket-3-stock-cancellation.md` records this review.

## Limitations

The API verification used a temporary storage adapter pointing at the isolated database. No persistent API test was added. Existing behavior for unknown products during release is unchanged. Ticket 2's documented extreme monetary precision limitation remains outside this ticket.
