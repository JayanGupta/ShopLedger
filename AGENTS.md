# ShopLedger project instructions

## Working in this repository

- Use Node.js 22 or newer. ShopLedger uses Express, CommonJS, a plain JavaScript frontend, and a JSON data store.
- Match the style of the surrounding code. Keep each fix small and reuse existing business logic when it preserves the intended behavior.
- See [the architecture diagram](docs/architecture.svg) for the order flow. Treat the source as authoritative and distinguish verified behavior from assumptions.

## Ticket boundaries

| Ticket | Production files allowed | Test file |
| --- | --- | --- |
| Invoice and GST | `lib/invoice.js`, plus `lib/tax.js` only if necessary | `test/invoice.test.js` |
| Order History and Khata | `lib/orders.js` (`list()` only), `lib/dates.js`, `lib/ledger.js`, `routes/customers.js` | `test/orders-ledger.test.js` |
| Stock and cancellation | `lib/inventory.js`, `lib/orders.js` (`cancel()` only) | `test/inventory.test.js` |

Stay within the workshop prompt's read and edit scope for each checkpoint. Ask before editing another source file. Keep dependency declarations and shared configuration intact.

## Testing and verification

1. Start with characterization tests in the designated test file. Use `node:test`, `node:assert/strict`, and fresh in-memory fixtures. Automated tests must never read or write `data/db.json` or call the persistence layer.
2. Prefix these test names with `CURRENT BEHAVIOUR:`. Capture the existing behavior, including defects. Run `node --test` and report the results with a table showing the test name, what it pins, and whether it looks wrong. At this checkpoint, create only the designated test file.
3. Before live reproduction, record the checksum of the original `data/db.json` and of `package-lock.json`, or record that the lock file is absent. Make a temporary project copy without `node_modules`. Install existing dependencies and run the copy on an available port. Keep live writes and generated install files inside that copy.
4. Reproduce the defect in the temporary app. Add and run a regression test for the intended outcome. Confirm it fails for the expected reason before editing production code.
5. Apply the smallest fix. Update only the characterization expectations that captured the old defect and explain each update.
6. Run the full suite with `node --test`. Review the diff, verify the corrected behavior in the temporary app, compare the original database and lock-file state with the recorded baseline, and stop the temporary server.
7. Record observed results and any verification gaps. Keep generated files, temporary data, and credentials out of commits. Stop at the agreed milestone for review.
