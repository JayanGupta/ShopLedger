# ShopLedger statement of work

The scope is the organizer-provided ShopLedger v0.8.4 project, with all three workshop tickets integrated in one local release. Preserve the starter fixture and the existing checkout, audit, customer, and inventory interfaces. Use the existing Node.js and Express dependencies. Account activation is complete. The separate bug bounty is outside the project. [Workshop deck](https://codex-workshop.aridwave8.chatgpt.site/)

## Deliverables

- Shared checkout and invoice calculations for HSN GST, coupon eligibility and caps, discount before tax, and rounding.
- Calendar-based order history, inclusive date filtering, and numeric Khata settlement with validation before persistence.
- Exact sellable-quantity checkout and one-time physical restocking when an order is cancelled.
- Updated project guidance, automated regressions, browser and HTTP evidence, and a local release ZIP with locked dependencies and a runnable test command.

## Workflow

```mermaid
flowchart TD
    A["Cashier enters cart and payment"] --> B{"Combined quantities fit sellable stock?"}
    B -->|No| C["Show stock error"]
    B -->|Yes| D["Calculate checkout pricing and save order"]
    D --> E["Order History sorts and filters by calendar date"]
    E --> F["Print invoice using checkout pricing"]
    E --> G["Cancel order and restore physical units once"]
    D --> H["Record eligible Khata charge"]
    H --> I["Validate settlement and update balance"]
```

The [architecture diagram](architecture.svg) traces the original placement flow and highlights stock and cancellation, the first workshop checkpoint completed in this workspace.

## Acceptance matrix

| Ticket | Scenario | Acceptance |
| --- | --- | --- |
| 1 | #1002 with SAVE10 | ₹102.00 discount, ₹45.90 GST and ₹963.90 total match saved checkout figures. |
| 1 | #1004 and mixed-slab orders | Respect the ₹150 coupon cap and compute GST at each line’s applicable rate. Every seed invoice matches the order ledger. |
| 2 | History across December, January and March | #1008 precedes #1004 and #1001. Jan 30 through Mar 15 includes both bounds and returns #1008, #1007, #1006, #1005, #1004. |
| 2 | Register a ₹500 payment on Meera’s account | Amount is stored as a number, total settled is ₹1,700.00 and due is ₹732.01. Invalid amounts are rejected before writing. |
| 3 | Buy the last unit of DRY-001 and SPC-001 | Checkout succeeds, sellable stock becomes zero, and another buy or combined excess is rejected. |
| 3 | Cancel seeded #1007 | Return two physical units each to DRY-001 and OIL-001. Preserve reserves and apply the Khata reversal once. Reject a repeated cancellation without writing. |

[Observed results](WORKSHOP-RESULTS.md) · [Operating procedure](SOP.md)
