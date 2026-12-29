# ShopLedger workshop fixes

This branch addresses [three ShopLedger workshop issues](https://github.com/JayanGupta/ShopLedger/pull/769) in the Express point-of-sale app. Start with the [before-and-after report](docs/verification/README.md) or try the same eight synthetic orders locally.

## Run the demo

Use Node.js 22.14 or later and npm. From the directory containing `package.json`, run the following commands. On Windows, use `npm.cmd` if PowerShell blocks `npm`.

```sh
npm install
npm test
npm run demo
```

Open [the demo](http://127.0.0.1:3000). Set `PORT` before starting if port 3000 is occupied. Stop with Ctrl+C and restart to reset stock, orders and payments. The demo binds to loopback and keeps changes in memory. The tests also use synthetic data in memory.

`npm start` runs the original file-backed server. Use it only in a disposable copy with synthetic records. Orders, cancellations and settlements rewrite `data/db.json`. Never commit local transactions. Express serves the browser assets directly, so there is no compilation step.

## Review by GitHub issue

| Issue | What to check | Original fix |
| --- | --- | --- |
| [#1 GST and coupons](https://github.com/JayanGupta/ShopLedger/issues/1) | Open GST Audit. All eight active invoices match. Order #1002 totals ₹963.90. Order #1004 caps SAVE10 at ₹150 and totals ₹2,194.50. | [7fc9000](https://github.com/YogeshvariS/ShopLedger/commit/7fc900088619ca7059116863f841893272182e97) |
| [#2 Inventory and cancellation](https://github.com/JayanGupta/ShopLedger/issues/2) | Sell one chilli packet with four physical and three reserved. Restart, cancel #1007 and confirm both products return to stock exactly once. | [6f437ab](https://github.com/YogeshvariS/ShopLedger/commit/6f437ab79cf06223466a52d52a053cd535f94f4e) |
| [#3 History and Khata](https://github.com/JayanGupta/ShopLedger/issues/3) | Filter January 2022 for #1004, #1003 and #1002 in that order. Pay ₹500 on Demo Buyer and verify ₹732.01 due. | [3e35064](https://github.com/YogeshvariS/ShopLedger/commit/3e3506410a97714f154ad8e8534c4e1449da967e) and [c2aff64](https://github.com/YogeshvariS/ShopLedger/commit/c2aff6494c4a6f9f064304c5acf725b2fac65284) |

The [regression tests](https://github.com/YogeshvariS/ShopLedger/commit/a30c287f9d4ee961046e9874522efaa3d5524071) cover all three issues. See [the order flow](docs/architecture.svg), [repository guidelines](AGENTS.md) and [the current verification report](docs/verification/README.md). The [earlier five-order comparison](docs/day2/index.html) is retained for the original PR discussion. Open that HTML file locally with its adjacent images.

## Admin export

`GET /api/admin/export` is disabled by default. If needed in a controlled local environment, set a fresh `SHOPLEDGER_ADMIN_KEY` in the server environment and supply it in the `X-Admin-Key` request header. Clients using the old query parameter must switch to the header. Never reuse the demo value from upstream history, expose the server publicly or commit a key or export.
