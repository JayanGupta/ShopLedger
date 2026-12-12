# Ticket 3 — Inventory at checkout and cancellation

Checkout rejected quantities that equalled the sellable count. `lib/inventory.js` now rejects an order only when its total requested quantity for a product exceeds physical stock minus wholesale reservations. Repeated lines for the same product count toward that total.

Cancelling an order now adds its quantities back to physical stock using the product IDs on its line items. Wholesale reservations are preserved. The existing cancellation guard prevents a second cancellation from adding stock again.

## Verification

- Placing an order for one unit each of DRY-001 and SPC-001 succeeded. DRY-001 reached zero physical stock and SPC-001 reached three physical units, all reserved. Requests exceeding sellable stock returned HTTP 409.
- Cancelling pending order #1007 restored two units of each item. DRY-001 increased from 1 to 3 physical and sellable units. OIL-001 increased from 22 to 24 physical units and from 18 to 20 sellable units, with four wholesale reservations. The associated Khata debit was reversed.
- Repeating the cancellation returned HTTP 400 with the same stock counts. The checkout and cancellation tests ran against an isolated ledger copy. The saved order remains pending.
