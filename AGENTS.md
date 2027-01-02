# ShopLedger

Legacy Node/Express billing, inventory, and Khata ledger app for Corner Shop.
Built during the GeeksforGeeks × OpenAI "Build with Codex" workshop.

## Run

```sh
npm install
npm start        # http://localhost:3000
npm test         # node --test regression suite
```

## Layout

- `server.js` — Express app entry, mounts API routes and invoice page
- `config.js` — shop details, HSN GST slabs, coupon definitions
- `lib/` — pricing, tax, coupons, inventory, orders, ledger, invoice, reports, dates, store
- `routes/` — products, orders, customers, reports API
- `public/` — POS / dashboard UI
- `data/db.json` — sample data (do not mutate in tests; copy it first)
- `test/` — regression tests for workshop tickets #1, #2, #3

## Conventions

- CommonJS, `var`, no new dependencies without a reason.
- Order dates in sample data are `DD/MM/YYYY`; parse before comparing.
- Invoice totals must reuse checkout pricing (HSN slabs + coupon caps) so
  printed invoices match the billed ledger.
- Money inputs from HTTP may arrive as strings; coerce before arithmetic.
