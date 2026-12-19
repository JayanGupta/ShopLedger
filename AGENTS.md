# ShopLedger project instructions

- This workshop contribution targets Ticket 2 (upstream issue #3): order chronology, date filters and Khata settlements.
- Use Node's built-in test runner and strict assertions; run `node --test`. Do not add dependencies or edit package.json.
- Read the code before editing. Keep fixes within `lib/orders.js` (list only), `lib/dates.js`, `lib/ledger.js` and `routes/customers.js`.
- Keep order dates stored/displayed as DD/MM/YYYY; use a chronological comparison key only for sorting and filtering. Preserve fiscal-year behavior.
- Test with synthetic in-memory records and isolated route mocks. Never read, reset or write `data/db.json`; leave any lockfile untouched.
- Capture failing regression tests before implementing fixes. Report actual results; do not fix invoice or stock tickets incidentally.
