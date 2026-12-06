# ShopLedger stable workshop build

ShopLedger is the organizer-provided practice app for wholesale and retail checkout, inventory, GST invoices, and Khata customer credit. This local build resolves all three workshop tickets and uses the original bundled synthetic data.

| Ticket | Result |
| --- | --- |
| 1 · Invoice & GST mismatch | The printable invoice uses checkout pricing, including HSN tax rates and coupon caps. The seed audit reconciles all eight orders. |
| 2 · Order history & Khata | Order History sorts by calendar date and filters inclusively. Positive numeric payments and numeric strings use currency arithmetic, and invalid amounts leave the ledger unchanged. |
| 3 · Stock & cancellation | Checkout allows all sellable units and checks the combined quantity for repeated lines. Cancellation restores physical stock once while preserving reserves. |

## Run locally

Use Node.js 22 or newer. Extract the ZIP and run these commands from its `ShopLedger-Stable` directory.

```sh
npm ci
npm test
node -e 'require("./server").listen(3000, "127.0.0.1", () => console.log("http://127.0.0.1:3000"));'
```

Open [ShopLedger on loopback](http://127.0.0.1:3000/) after it starts. Stop the server with Ctrl+C. Checkout, settlement, and cancellation change the bundled `data/db.json` in the extraction being used. Use a fresh extraction to reset the demo.

## Verification

See the [release results](docs/WORKSHOP-RESULTS.md), [scope and acceptance matrix](docs/SOW.md), [operating procedure](docs/SOP.md), and [architecture diagram](docs/architecture.svg). [Workshop deck](https://codex-workshop.aridwave8.chatgpt.site/)
