# Repository Guidelines

## Project layout

ShopLedger is a Node.js and Express point-of-sale app. `server.js` serves the browser assets in `public/`, mounts the four routers in `routes/` under `/api`, and renders printable invoices at `/orders/:id/invoice`. Business rules live in `lib/`. `config.js` defines the shop, current GST slabs, coupon rules and port. Trace a sale from the browser to disk in the [architecture diagram](docs/architecture.svg).

## Local development

Use a supported Node.js LTS release, version 22 or later. From the repository root, run `npm install --no-package-lock` to install Express and the existing middleware. Run `npm start` to serve the app on `http://localhost:3000`, or set `PORT` first. The browser assets are served directly. In Windows PowerShell, `npm.cmd` works when the execution policy blocks `npm.ps1`.

## Working with orders and money

- Resolve catalog items and validate positive whole quantities before changing stock or Khata. Sum repeated lines by product ID. Cancellation returns purchased units to physical stock once.
- Use `lib/pricing.js` for checkout. Save its line breakdown with the order so receipts retain the GST and discount charged at sale. Older orders have recorded totals and may lack line figures.
- Store dates as `DD/MM/YYYY` and compare normalized keys. Order IDs break same-day ties. Accumulate settlement amounts in integer paise.

## Style and verification

Use CommonJS modules, two-space indentation, single quotes and camelCase. Add focused `test/*.test.js` cases with `node:test` and strict assertions. Run `npm test` for the suite or `node --test test/inventory.test.js` for one area. Keep fixtures in memory. For manual HTTP checks, use a disposable checkout because `lib/store.js` rewrites `data/db.json`.

## Commits and pull requests

History uses short, plain-language subjects such as `support hsn gst slabs and coupon maxDiscount caps`. Link the relevant issue in the PR. Describe the failure, the user-visible result and the commands or examples that verified it.
