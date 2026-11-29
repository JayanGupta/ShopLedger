# AGENTS.md — ShopLedger

Guidance for any AI agent (or new engineer) working in this repository.
Read this before changing code.

## What this is

ShopLedger is the internal billing, inventory and khata (customer credit
ledger) app for Corner Shop Kirana & Wholesale, Pune. Node.js + Express 4,
no build step, no framework on the frontend. Data lives in `data/db.json`.
Runtime dependencies are only `express` and `body-parser`.

## Run it

```bash
npm install
npm start          # node server.js, port from config.js (default 3000)
npm test           # node --test test/invoice.test.js
```

## Layout

- `server.js` — Express entry point; mounts routes, serves the printable
  invoice at `GET /orders/:id/invoice`
- `routes/` — HTTP layer only: `orders.js` (checkout, order history),
  `products.js`, `customers.js`, `reports.js` (GST Audit, pricing preview)
- `lib/` — all business logic (see rules below)
- `public/` — static single-page UI (vanilla JS)
- `config.js` — shop identity/GSTIN, GST HSN slab table, coupon definitions
- `data/db.json` — products, customers, orders, ledger (seeded orders
  #1001–#1008 are the reconciliation fixtures)

## The billing rules (do not break these)

1. **`lib/pricing.js` → `computeTotals(items, coupon)` is the ONLY place
   money is computed.** Checkout, the GST Audit tab and the printable
   invoice all use it. Never recompute totals anywhere else — Ticket #1
   happened because `lib/invoice.js` kept its own divergent math.
2. GST rates come from `lib/tax.js`: explicit `gstRate` on the item, else
   the HSN slab in `config.tax.hsnSlabs` (5% / 12% / 18%), else the 18%
   default. Never hard-code a rate.
3. GST is charged on the **post-discount taxable value**. The cart-level
   coupon discount is apportioned across line items in proportion to
   their gross before tax is computed.
4. Coupons are validated only in `lib/coupons.js` — percent/flat,
   minimum order, **maximum-discount cap** (e.g. SAVE10 caps at ₹150),
   and the active flag. A coupon percentage always applies to the
   pre-tax subtotal, never to a tax-inclusive amount.
5. Round per line with `round2` (see `lib/tax.js` / `lib/pricing.js`);
   totals are the sum of rounded lines. Intra-state GST splits evenly
   into CGST + SGST via `tax.splitCgstSgst`.

## Working agreements

- Write a failing test before fixing a billing bug; the seeded orders in
  `data/db.json` plus the recorded ledger totals are the ground truth.
- `test/invoice.test.js` asserts the invoice equals checkout and the
  ledger for every seeded order. Keep it green.
- Keep changes small and in the layer that owns the concern: routes stay
  thin, money logic stays in `lib/pricing.js`, tax in `lib/tax.js`,
  coupons in `lib/coupons.js`.
- Open tickets: #1 invoice/checkout parity (fixed), #2 last-unit sale +
  stock restore on cancellation, #3 order-history sorting/date filter +
  khata settlement balances.
