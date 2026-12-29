# D-05 Persistence Failure Safety Assessment

## Status and scope

Implemented for order creation, cancellation, and customer settlement. D-05 covers the gap between mutating a business snapshot and successfully persisting it. Business rules, authorization, and D-04 idempotency were not changed by this remediation.

## Current call paths and transaction boundaries

| Operation | Current mutations before persistence | Persistence call |
| --- | --- | --- |
| Order creation | For Khata orders, `ledger.chargeOrderToKhata` changes customer totals and balance; `inventory.reserve` changes product stock; `orders.add` increments `nextOrderId` and appends the order; `appendAudit` adds an audit row. | `businessTransaction.run` stages changes on a clone and calls `dataStore.write(candidate)` once. |
| Order cancellation | `inventory.restore` raises physical stock; `orders.cancel` changes status and cancellation metadata and may call `ledger.reverseOrderDebit`; `appendAudit` adds an audit row. | `businessTransaction.run` stages changes and persists one candidate. |
| Settlement | `ledger.recordSettlement` changes `totalSettled` and balance, increments `nextSettlementId`, and inserts a receipt; `appendAudit` adds an audit row. | `businessTransaction.run` stages changes and persists one candidate. |

Business validation failures return a non-commit outcome and do not call write. Exceptions before persistence discard the candidate. Write failures reach the existing Express error handler and return the generic HTTP 500 response. Response delivery happens after commit; a later response failure does not roll back persisted state.

## Failure behavior

`lib/store.read` parses a fresh object for each call. The in-memory harness returns a shared object, but the transaction helper clones the read snapshot before business mutation. A failed write therefore leaves that shared state unchanged as long as an adapter publishes only after successful write.

`lib/store.write` now ensures the candidate structure, serializes and parses it before filesystem mutation, creates a unique same-directory temp file with exclusive create, writes and fsyncs it, closes it, and renames it over the destination. On pre-rename failure it closes an open descriptor where possible, attempts temp cleanup, and rethrows. The original file is never deleted first. Replacement of an existing file passed on the current Windows workspace filesystem test; this does not prove behavior on every production filesystem.

`lib/businessTransaction.js` uses `structuredClone`, runs synchronous operations on a detached candidate, and writes only committed outcomes. A per-adapter `WeakSet` guard prevents re-entry during the synchronous read/mutate/write span. Rename protects disk from pre-commit partial writes under supported same-volume filesystem semantics; staging protects in-memory state. Neither provides multi-process isolation.

## Implemented transaction sequence

Each write operation now follows this sequence:

1. Read the current store snapshot and deep-clone it before applying business mutations.
2. Perform validation and every operation-specific mutation on the candidate only.
3. Append the audit record to the candidate.
4. Serialize and validate the complete candidate before touching the live file.
5. Persist the candidate to a uniquely named temporary file in the same directory, created exclusively. Write all bytes, flush the temporary file, and close it.
6. Rename the temporary file over the destination as the disk commit point. The temp and target must be on the same volume. Clean up the temp file on every pre-commit error.
7. Only after the store write succeeds, return the business result. On any pre-commit error, discard the candidate, preserve the previous store snapshot, and let the existing error handler return its safe generic 500 response.

The synchronous sequence fits the Express handlers and current Node engine. `structuredClone` detaches nested state. The store adapter contract is that a thrown write does not publish the candidate. The included test adapter follows this contract.

`lib/store.createStore({ filePath, fs })` exposes an injectable path/filesystem seam. The tests pass an explicit generated temporary-directory path and never instantiate the default production-path adapter for reads or writes.

## Temporary-file and error handling details

- Use a random, collision-resistant suffix and exclusive create (`wx`) so parallel attempts cannot share a temp name.
- Keep the temp in the destination directory to avoid cross-volume rename behavior.
- Serialize and parse the candidate before creating the temp file.
- On write, flush, close, or rename failure, close any open descriptor, attempt to unlink the temp, preserve the original error for internal diagnostics, and return only the existing generic error response to callers.
- Do not log candidate contents or customer data.
- Treat successful rename as commit. No operation that can throw follows rename. The implementation does not fsync the containing directory, so sudden power loss may still lose the directory-entry update on filesystems requiring that step. Test replacement semantics on each supported production filesystem; Windows replacement passed only on the current workspace filesystem.
- A backup can aid recovery from later media corruption, but it is a separate durability feature with retention and restore rules. It is not required for the initial failure-atomicity change.

## Process and instance limits

Staged mutation plus atomic replacement provides single-process safety and prevents a failed pre-rename write from changing the committed file. It does not provide multi-process isolation. Two processes can read the same old snapshot, independently form valid candidates, and atomically replace the file; the last rename can silently overwrite the other's update. Atomic rename prevents torn JSON, not lost updates or overselling across instances.

Until cross-process coordination is designed and tested, deployment must use a single writer process. Supporting multiple workers or instances requires a robust cross-process lock with crash/stale-lock recovery or migration to a transactional database. Idempotency (D-04) is separate from persistence atomicity. D-04 was implemented subsequently for order creation and customer settlement: matching-key retries replay the committed response. Its JSON-record storage remains limited by the single-process/single-writer deployment model.

## Test results

Existing characterization tests remain unchanged. Node HTTP tests use injected in-memory adapters; file-adapter tests use generated temporary directories only. `node --test test/businessTransactions.test.js test/storeAtomicWrite.test.js` passed 11/11. Full `npm test` passed 98/98. Browser tests were not claimed as passed.

| ID | Planned verification |
| --- | --- |
| `REG-TX-01` | **Passed:** Simulated order persistence failure leaves stock, orders, order ID, Khata totals, and audit state unchanged. |
| `REG-TX-02` | **Passed:** Simulated cancellation persistence failure leaves stock, status, Khata totals, cancellation fields, and audit unchanged. |
| `REG-TX-03` | **Passed:** Simulated settlement persistence failure leaves balance, settled total, receipt list, receipt ID, and audit unchanged. |
| `REG-TX-04` | **Passed:** Temp-file write failure leaves the old file byte-identical and removes the temp file. |
| `REG-TX-05` | **Passed:** Rename failure leaves the old file intact and removes the temp file. |
| `REG-TX-06` | **Passed:** Serialization failure occurs before temp creation and does not alter the current file. |
| `ACC-TX-01..03` | **Passed:** Successful order, cancellation, and settlement persist all related state together and retain response shapes. |
| `ACC-TX-04` | **Passed:** A newly opened adapter reads a complete valid snapshot after replacement. |
| `REG-TX-CONC-01` | **Passed:** Two same-process orders against limited stock serialize; one commits and the other rejects against the latest snapshot. |

Test doubles fail before publishing the candidate. An adapter that publishes and then throws violates the write contract; route code cannot generically undo such a commit, so adapter implementations must be reviewed against that contract.

## Implemented files

- `lib/businessTransaction.js`: synchronous candidate cloning and per-adapter re-entry guard.
- `routes/orders.js`: stage order creation and cancellation mutations on independent candidate snapshots.
- `routes/customers.js`: stage settlement mutations on an independent candidate snapshot.
- `lib/store.js`: same-directory temp persistence, fsync/close/rename, cleanup, and injectable path/filesystem seam.
- `test/businessTransactions.test.js`: HTTP-level injected-store failures/successes and same-process contention test.
- `test/storeAtomicWrite.test.js`: temp-directory replacement, failure, reopen, and cleanup tests.
- `docs/e2e-test-matrix.md`: D-05 coverage and test results.

`lib/lazyStore.js` can retain its current delegation if the public `read`/`write` contract remains unchanged. No schema migration is expected for this plan. No production data file is to be used by tests.
