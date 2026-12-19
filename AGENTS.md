# ShopLedger · Ticket 1

- Scope: fix invoice GST and coupon parity in lib/invoice.js; avoid changes to shared checkout, inventory, or ledger unless indispensable.
- Reuse existing pricing, coupon and tax behavior; keep reconciliation meaningful and never substitute stored totals for recomputed amounts.
- Use dependency-free node:test and strict assertions with in-memory synthetic orders.
- Run `node --test` before and after changes; preserve actual red/green evidence.
- Never read, modify, reset or seed data/db.json. Do not change package.json, config, or dependency lockfiles.
- Retain invoice rendering and validate true mismatches, GST rounding, coupon boundaries, and mixed slabs.
