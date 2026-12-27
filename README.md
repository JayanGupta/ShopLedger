# ShopLedger workshop fixes

This branch addresses three issues in the [original ShopLedger exercise](https://github.com/JayanGupta/ShopLedger). The database is a local JSON file. Run the app in a disposable copy with synthetic records. Orders, cancellations and payments overwrite that file.

## Run locally

Use Node.js 22 or newer. Run these commands from the project root. Use npm.cmd in Windows PowerShell if needed.

```sh
npm test
npm install
npm start
```

The automated tests use built-in Node modules and in-memory data. Open [the local app](http://localhost:3000) after starting the server. Use PORT to choose a different port. See the [order flow diagram](docs/architecture.svg).

## Review the fixes

| Ticket | Reproduction | Expected result |
| --- | --- | --- |
| Invoice and GST | Apply SAVE10 to ₹1,020 of goods taxed at 5%. Compare preview, order, invoice and audit. | ₹102 discount, ₹45.90 GST and ₹963.90 payable. The audit shows zero variance. |
| History and Khata | Filter 30 January through 15 March 2022. Record a ₹500 payment on ₹1,232.01 due. | Include both dates and sort newest first. The balance drops to ₹732.01. |
| Inventory and cancellation | Start with four physical units and three reserved. Sell one, then cancel the order. | The sale uses the last available unit. Cancellation restores four physical units and leaves three reserved. Repeating cancellation has no effect. |

## Browser evidence

Download the repository and open [the comparison report](docs/day2/index.html) locally with its adjacent PNG files. The nine pairs compare upstream `68c85a9` against `a30c287` in Chrome using five synthetic orders. These examples are independent of the bundled database.

The subsequent review added automated coverage for same-day ordering and settlement input validation. The screenshots predate these refinements.
