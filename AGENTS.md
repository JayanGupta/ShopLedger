# ShopLedger · Ticket 3

- Scope: inventory validation/reservation/restoration in lib/inventory.js and cancellation only in lib/orders.js.
- Physical stock minus wholesale reservations is sellable. Do not consume or release unrelated wholesale holds.
- Aggregate repeated product lines; validate the whole batch before changing stock and preserve one-time Khata reversal.
- Test with node:test and strict assertions against in-memory fixtures. Run `node --test`.
- Never read, change, reset or seed data/db.json. Do not add dependencies or modify package.json, config, or lockfiles.
- Keep checkout pricing, invoice calculations, order listing, and customer payment logic out of scope.
