# ShopLedger architecture plan

## Decision

Keep a single Express deployment and a same-origin browser client. Split code by business operation. Start with SQLite on local disk for one shop with a single application host. Choose PostgreSQL before migration if deployment needs multiple application hosts, managed failover or sustained concurrent writes. Confirm topology, peak checkout concurrency, backup objectives and offline requirements with the team first.

**Implementation status.** The [version 2 schema](../lib/schema.sql) and [database diagram](database.svg) supersede the interim JSON-row adapter. See [SL-16](issues.md) for deployment and recovery checks. The schema implements the business tables below plus counters and a derived account_balances view. Ledger and audit relationships use explicit order and settlement foreign keys instead of polymorphic source IDs. Historical invoice snapshots use individual columns. Only the immutable operation replay payload is serialized. Credentials still come from the environment. Application services and repositories are implemented in SL-17. SL-18 integrates provider-neutral OpenID Connect. See [tenant setup](authentication.md).

The [original diagram](architecture.svg) records the pre-review design. Checkout now calls inventory.resolveCart before pricing and stores invoiceTotals. The order service coordinates the operation. The JSON file is now an import source only.

## Frontend

1. Extract the HTTP client, cart state, product catalog, order register, Khata and reports into browser modules. Keep current paths, CSS and keyboard workflow. Use textContent for data and delegated DOM events for actions.
2. Keep only product IDs and integer quantities as editable cart data. Treat prices, availability, credit and totals from the server as authoritative. Display field errors inline, preserve the cart after rejection and tell staff when a timeout leaves the outcome unknown.
3. Generate one operation ID per checkout or settlement. Keep it through retries until a definitive response arrives. Reset it when starting another operation. Enable automatic retries only after the server persists those IDs.
4. Add browser tests against disposable fixtures for cash, UPI, pending dispatch, Khata limit rejection, settlements, cancelled invoices, duplicate clicks and delayed previews. Verify print layout and focus order.

## Backend

| Layer | Entry points | Responsibility |
|---|---|---|
| HTTP | server.js, routes/*.js, routes/http.js | Mount middleware, check permissions, parse filters, collect request metadata and translate domain errors to the existing HTTP contract |
| Application | services/orders.js, customers.js, catalog.js, reports.js, access.js | Coordinate checkout, cancellation, settlement, reads, quote calculation, user lookup and invoice rendering |
| Operation | services/operation.js | Validate retry keys, preserve request fingerprints, replay prior results, associate audit events with actors and persist each successful command |
| Domain | lib/inventory.js, ledger.js, orders.js, pricing.js, coupons.js, tax.js, money.js, dates.js | Calculate and validate business rules in memory |
| Persistence | repositories/connection.js, operations.js, shop.js, orders.js, users.js, records.js | Manage SQLite, acquire the write lock, load scoped data, bind statements, save normalized records, commit or roll back |

For POST /api/orders, routes/http.js passes plain command metadata to placeOrder. The operation service starts a synchronous transaction through the repository. After the retry check, placeOrder resolves the cart and verifies customer credit. Domain functions update a working copy. The repository persists the sale and invoice, stock movements, ledger entries, audit and retry response on one connection. The router sends the result after commit. Cancellation and settlement use the same transaction wrapper.

The dashboard cache stays in services/reports.js and invalidates on the repository's local change counter or external data version. Existing maintenance scripts can still use lib/database.js, lib/store.js and lib/records.js for data access. The old internal Express-style atomic wrapper was retired.

Run `node --test` for the isolated suite and `node browser/checkout.js` for Chrome. The migration, service and HTTP tests use separate temporary directories. Avoid making network calls inside a synchronous SQLite transaction.

Keep existing /api endpoints and GET /orders/:id/invoice. Routers validate input, authorize the actor and map domain errors to JSON. Application services own placeOrder, cancelOrder and recordSettlement. Domain functions handle pricing, tax, stock and ledger rules without HTTP or file access. Repositories accept a transaction context. Keep rendering and reporting read-only.

- Production sign-in uses services/oidc.js and routes/auth.js. The server validates signed ID tokens and maps a configured issuer and subject to a stable operator. services/sessions.js holds short-lived, revocable sessions for a single process. Only the CSRF token and operator details reach the UI. Managers can cancel, cashiers and managers can sell and settle, and accountants and managers can export with a separate key. See [production deployment gates](authentication.md).
- Require positive integer IDs, bounded line counts and integer quantities. Store money in integer paise and GST in basis points. Define rounding with the accountant and allocate residual paise deterministically in line order. Keep the existing rupee API format during migration.
- Record instants in UTC and derive the business date in Asia/Kolkata. Keep historical dates without inventing times. Validate date filters and index the business date.
- Log request ID, actor, outcome and duration without customer data or keys. Monitor failed writes, stock conflicts, rejected credit charges, reconciliation mismatches and backup age.

## Relational model

All primary keys are stable. Enforce foreign keys and prohibit deletion of referenced financial records. Retain historical product and shop details on invoices.

| Table | Keys and important columns | Invariant |
|---|---|---|
| users | id, unique identity subject, role, active | Disabled operators cannot transact |
| products | id, unique sku, name, unit, category, hsn, price_paise, stock, reserved, reorder_level | 0 ≤ reserved ≤ stock |
| customers | id, name, phone, gstin, credit_limit_paise | Zero is distinct from missing |
| orders | id, customer_id nullable, customer_name, payment_mode, status, business_date, created_at, subtotal_paise, discount_paise, tax_paise, total_paise | Khata requires customer, total equals subtotal less discount plus tax |
| order_lines | order_id + line_no, product_id, sku, name, hsn, qty, price_paise, discount_paise, rate_bps, tax_paise | Positive quantity, immutable sale values |
| invoices | unique order_id, unique invoice_number, shop_snapshot, coupon_snapshot, cgst_paise, sgst_paise, provenance | Preserve original figures and distinguish reconstructed records |
| cancellations | unique order_id, actor_id, reason, cancelled_at | One reversal per order |
| stock_movements | id, product_id, order_id, kind, signed_qty | Unique order, product and kind for aggregated sale or reversal |
| settlements | id, customer_id, amount_paise, mode, note, created_at | Positive amount |
| ledger_entries | id, customer_id, kind, source_id, signed_paise, created_at | Unique kind and source, balance is sum of signed entries |
| operations | actor_id + operation_id, request_digest, resource_id, response_status | Same key and payload return the original result, changed payload conflicts |
| audit_events | id, actor_id, action, entity_id, created_at, request_id | Append only, separate retention from dashboard display |

Index orders by (business_date, id), (status, business_date, id) and (customer_id, id). Index movements by (product_id, id) and ledger entries by (customer_id, id). Add versioned coupon and tax tables when staff need editable rules. Preserve applied values independently of future edits.

## Transaction boundaries

1. Begin a write transaction. For SQLite acquire the writer before checking availability. For PostgreSQL lock affected products in ID order and lock the customer before calculating credit. Claim the operation key.
2. Resolve catalog lines, aggregate demand per product and reprice. Deduct only where stock minus reserved covers demand. Require one affected row per product. Check the projected Khata balance within the same transaction.
3. Insert order, lines, invoice snapshot, stock movements, optional debit, audit event and operation result. Roll back every change on failure. Respond only after commit.
4. For cancellation, conditionally transition an eligible order once. Validate every reference, restore physical units, append reversing movements and credit, preserve settlements, record reason and commit together. Keep pending dispatch behavior until a new policy is approved.
5. For settlements, lock the account, validate the amount and insert the payment, credit entry, audit and operation result together. Test retries after an uncertain response.

## Rollout and rollback

1. **Contain exposure.** Complete SL-10 and SL-11 before shared deployment. Verify a backup by restoring it on an isolated machine. Establish CI with a clean install, Node tests and browser smoke tests.
2. **Separate boundaries.** Move checkout orchestration behind a service and repository interface. Run the existing tests with the JSON adapter. Pin rounding and date expectations before converting values.
3. **Rehearse import.** Load a copy into staging. Preserve IDs, advance sequences past imported maxima, parse both accepted date formats and flag unresolved references. Import current stock as the cutover balance without deducting past orders again. Import opening credit, historical charges, reversals and settlements once. Flag differences against stored balances for review. Never silently adjust them.
4. **Prove parity.** Compare product stock and reservations, each customer balance, order counts by status, invoice tax and totals, settlements and next IDs. Test competing checkouts for the last unit, rollback mid-sale, repeated cancellation and retry after commit. Block release on unexplained differences.
5. **Cut over.** Pause writes, take a final backup, repeat the validated import and run read-only checks. Switch one deployment and resume traffic after approval. Before new writes, rollback can restore the old adapter and snapshot. After new writes, freeze traffic and reconcile or replay every new transaction before switching back.
6. **Measure.** Record checkout latency, dashboard latency, lock waits and restore time. Set targets from observed shop traffic. Implement cursor pagination and scheduled reconciliation before considering additional services.
