# ShopLedger contributor guidance

- Keep the existing CommonJS style and avoid adding dependencies for ticket fixes.
- Use in-memory fixtures for unit tests; do not read or write `data/db.json` from tests.
- Run the complete test suite with `node --test` before submitting changes.
- Keep ticket fixes focused on the modules named by the ticket and preserve existing route and response shapes.
- When changing order totals, use `lib/pricing.js` as the checkout calculation source of truth.
