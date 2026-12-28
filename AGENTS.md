# AGENTS.md

ShopLedger is a billing app for one shop: point of sale, stock, Khata (customer credit) and GST invoices. It is a Node/Express server with a plain-JavaScript browser UI and a JSON file as the database.

## Commands

```bash
npm install                  # install dependencies
npm start                    # run at http://localhost:3000
PORT=4000 npm start          # run on another port
npm test                     # run the tests (Node 22 or newer)
```

- There is no build step or linter.
- Tests run on a temporary copy with `test/fixtures/db.json`, so they never touch `data/db.json`.
- Restart the server after changing server-side code. Files in `public/` only need a browser refresh.

## Layout

| Path | Purpose |
|---|---|
| `server.js` | Starts Express, mounts routers at `/api`, serves `GET /orders/:id/invoice` |
| `config.js` | Port, admin key, shop details, GST slabs by HSN, coupons |
| `routes/` | HTTP handlers: `products`, `orders`, `customers`, `reports` |
| `lib/pricing.js` | Checkout totals (`computeTotals`) |
| `lib/tax.js` | GST rate lookup and CGST/SGST split |
| `lib/coupons.js` | Coupon validation and discount |
| `lib/invoice.js` | Printable invoice figures and HTML |
| `lib/inventory.js` | Stock checks, deduction and release |
| `lib/ledger.js` | Khata charges, reversals and settlements |
| `lib/orders.js` | Add, get, list and cancel orders |
| `lib/reports.js` | Dashboard and GST reconciliation |
| `lib/dates.js` | DD/MM/YYYY helpers |
| `lib/store.js` | The only module that reads or writes `data/db.json` |
| `public/` | Browser UI (`index.html`, `js/app.js`, `css/style.css`) |
| `test/` | API tests, a helper that starts a temporary copy, and sample data |
| `docs/architecture.svg` | Architecture diagram and order flow |

## Data safety

- `data/db.json` holds the shop's records, including customer names and phone numbers. Do not hand-edit, reset or reformat it.
- Placing or cancelling an order and recording a settlement all rewrite that file. `GET` requests and `POST /api/pricing/preview` do not.
- To test anything that writes, copy the project to a temporary folder and run it there on another port. The database path is fixed in `lib/store.js`.
- Do not put customer data or the value of `adminKey` in logs, docs or commits.

## Billing rules

- Checkout is calculated in `pricing.computeTotals`: subtotal, then coupon discount spread across the lines, then GST per line on the discounted amount.
- GST rates come from `tax.getRateForItem`, which matches the full HSN code exactly. Unknown codes fall back to `config.tax.defaultRate`.
- Percent coupons are capped by `maxDiscount`. Use `lib/coupons.js`; do not re-implement discount logic.
- Money is in rupees, rounded to 2 decimals with the existing `round2` approach.
- Saved orders hold `subtotal`, `discount`, `tax` and `total`, but not the GST rate per line.
- `reports.getGstReconciliation` compares invoice figures with saved totals. Keep the invoice figures calculated, not copied from the saved totals, or this check stops detecting errors.
- Do not change GST rates or coupon terms in `config.js` unless the task asks for it.

## Code style

- Match the existing code: CommonJS `require`, `var`, `function` expressions, 2-space indent, single quotes, semicolons.
- Keep handlers in `routes/` thin and put business logic in `lib/`.
- `lib/` functions take `db` or plain data as arguments. Routes call `store.read()` and `store.write()`.
- Validate request input on the server. Convert amounts and quantities to numbers, because the UI may send strings.
- Escape user-supplied text before putting it in HTML.
- Do not add dependencies without asking.

## Working on a change

- Stay within the files the task names. Report other bugs you find instead of fixing them.
- Run `npm test`, and add a test for each bug you fix.
- For pricing, tax, coupon or invoice changes, also check:
  1. `GET /api/reports/gst-reconciliation`: compare `mismatchCount` before and after.
  2. `/orders/1002/invoice` (percent coupon) and `/orders/1004/invoice` (coupon cap).
  3. `/orders/1007/invoice` (mixed GST rates, no coupon) and `/orders/1008/invoice` (18% items only).
- Say what you checked and what you could not check.
