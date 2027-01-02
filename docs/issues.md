# ShopLedger engineering backlog

- **SL-47 · Implemented** Benchmark checkout with concurrent reports using `node scripts/benchmark-reports.js 10000` on a disposable database. A local run measured service checkout p95 of 6.66 ms alone and 8.48 ms with four report jobs and an open stream (50 sales per phase). Verified snapshot consistency, worker capacity, replay, stock and final totals. Hardware dependent, excludes network and rendering.

- **SL-46 · Implemented** Retry receipt verification without reloading. Preserve confirmed state across network failures and require acknowledgement before a new transaction.

- **SL-45 · Implemented** Recover legacy sale and settlement keys with operator ownership. Upgrade older opaque entries only when their operator and route match, before replay.

- **SL-44 · Implemented** Move cold HTTP dashboard and paginated GST reads to read-only workers. Reuse up to 16 period summaries until writes invalidate them. Stream legacy reports in 100-order batches. Excess demand beyond four cold jobs or two full streams returns HTTP 503 for retry.

- **SL-43 · Implemented** Distinguish creation, completion, cancellation and settlement receipts using the original saved result. No historical records are rewritten.

- **SL-42 · Implemented** Show individual receipt acknowledgements and dismissible unresolved notices. Block conflicting submissions during receipt checks.

- **SL-41 · Implemented** Retire recovered payment and sale keys only after acknowledgement. Preserve uncertain retries and protect newer attempts from stale acknowledgements.

## SL-34 through SL-40 · verification

The register now stacks dispatch controls on desktop and wraps them in compact layouts. Chrome exercised completion after checking nine widths, including 1280px where CI caught overflow. Desktop, tablet and mobile with simulated OIDC passed locally.

A single in-memory SQLite run with synthetic one-line orders took 143 ms at 10,000 orders, 862 ms at 50,000 and 1,213 ms at 100,000 for an uncached dashboard read. All three reported zero discrepancies. Results depend on hardware and load. Reconciliation still scans the selected period. Large stores should measure write-to-dashboard refresh latency before deployment.

- **SL-40 · Implemented** Distinguish register filter, connectivity, permission and server failures. Retry retains the selected page and filters.

- **SL-39 · Implemented** Recover pending receipts after session expiry in the same tab. Scope lookup to the authenticated operator and retain opaque retry keys until confirmation, sign-out or revocation.

- **SL-38 · Implemented** Page GST details with inclusive date ranges and independent period totals. Use April to March or monthly dates. Unfiltered legacy API calls still return the full report.

- **SL-37 · Implemented** Aggregate dashboard financials in SQLite and fetch only twelve audit events. Verify reconciliation parity and synthetic order totals.

- **SL-36 · Implemented** Allow managers to complete pending orders once. Existing v2 databases refresh the transition guard transactionally. Completion records an audit event without repeating stock or Khata entries.

- **SL-35 · Implemented** Reset customer, coupon, payment and fulfillment after checkout or explicit clearing. Failed requests retain the draft.

- **SL-34 · Implemented** Verify frozen GST rates against discounted lines using checkout rounding. Report rate discrepancies separately without rewriting invoices.

Baseline d7751fe • six tests passed directly with Node 22.22.0. The four recent commits cover invoice parity, date and settlement handling, stock restoration and negative quantities. Keep those behaviors under test. Track work here locally.

## PR #773 review fixes

| Issue | Change and regression coverage | State |
|---|---|---|
| SL-28 | Retain the settlement account on refresh, reject empty selection and clear drafts on intentional changes. Chrome checks a payment after tab navigation. | Implemented |
| SL-29 | Compare frozen invoice lines and GST splits with ledger amounts. Include missing invoices. Dashboard, report and maintenance share checks. | Implemented |
| SL-30 | Explicit JSON import with verified source backup, isolated validation and overwrite refusal. Demo startup uses separate storage. | Implemented |
| SL-31 | Remove payloads and raw identifiers from browser retry storage. Test migration of older pending keys, retry and session cleanup. | Implemented |
| SL-32 | Require production operation keys for financial commands. Verify rejection, replay, conflict and preview compatibility. | Implemented |
| SL-33 | Ignore private runtime artifacts and check indexed files in the test suite. Prior revisions contain customer contact fields and an export credential. | Owner action required |
| SL-33A | Git and the index checker exclude `backup/` and `backups/` at any depth and `legacy-*.json` even after relocation. Regression tests cover custom shop directories and unrelated filenames. Keep production data outside the checkout. | Implemented |

SL-33 remains a release blocker. The owner must establish whether historic records are synthetic, rotate any reused credentials, assess who received copies and coordinate history cleanup across upstream and forks where appropriate. The index check covers selected paths, demo records and credential patterns. It cannot remove prior disclosures or guarantee secret detection.

## Production review · single-host deployment

| Issue | Priority | Finding | State |
|---|---|---|---|
| SL-21 | P0 | Missing SQLite file can silently reimport stale JSON | Tested locally |
| SL-22 | P1 | Unbounded cart lines, incomplete ID and filter validation | Tested locally |
| SL-23 | P1 | Retry state and stale totals after uncertain writes | Tested locally |
| SL-24 | P1 | Missing request correlation, latency and lock visibility | Tested locally |
| SL-25 | P1 | No recurring reconciliation, backup freshness or restore drill | Tested locally |
| SL-26 | P1 | Clean-install CI and browser regression gate missing | Tested locally |
| SL-27 | Release | Real tenant, infrastructure and operational sign-off | Local rehearsal passed, release blocked |

### SL-27 · Local release rehearsal after eff423f

The [hosted CI run](https://github.com/shivendra-somr/ShopLedger/actions/runs/52092523319/job/161074417080) passed for eff423f. The following changes have been tested locally since that commit.

- [x] Run offline preflight against simulated configuration and negative fixtures. Verify wrong proxy host and forwarded protocol are rejected. The development workstation correctly fails the production check.
- [x] Require the expected SQLite tables, balance view, counter record and named financial triggers at production startup and during recovery. Test a missing stock movement trigger.
- [x] Restore a disposable checkout and payment into a separate directory. Replay both commands without duplicates, compare the invoice, cancel twice, reconcile stock and credit, and verify the source was unchanged.
- [x] Test local monitoring summaries, p95 timings and failure exit codes. Document scheduler commands in the [operations guide](operations.md).
- [x] Pass 37 Node tests, desktop and simulated OIDC mobile Chrome flows, and all four views at nine widths. Verify the same data checksum across 13 live tables and zero reconciliation discrepancies.
- [ ] Validate TLS, MFA, actual operator mappings and secret rotation on the target host. Resolve historical data exposure and credential handling with the repository owner.
- [ ] Obtain approval for retention, recovery targets, expected load and the 250-line limit. Enable scheduled jobs and alert delivery, rehearse encrypted off-host recovery, and verify devices and printers before release.

### Verification for dev_1.0 at d1db92a

- SL-21 and SL-22 require a prepared v2 database in production and reject inconsistent import balances. Strict record IDs, typed product filters, valid register cursors and a provisional 250-line limit apply. Confirm the line limit with the shop.
- SL-23 tested a lost checkout reply after commit. The same key replayed one sale. SL-24 correlates request IDs with audit events and reports lock acquisition time, stock conflicts and credit rejections.
- SL-25 restored a local snapshot into an isolated directory and found zero stock, invoice, order, payment or counter discrepancies. A stale snapshot and a deliberately mismatched stock fixture failed as expected. All 13 live table contents matched the original checksum after restart.
- SL-26 passed a clean npm ci --ignore-scripts installation from a Git archive, 33 Node tests, desktop and tablet Chrome, simulated OIDC mobile Chrome and a production dependency audit with zero reported vulnerabilities. Hosted GitHub Actions remains unverified.
- SL-27 remains a release blocker. Follow [operations](operations.md) and [authentication](authentication.md). Activate recurring jobs and alerts on the deployment host, verify off-host recovery, approve capacity and recovery targets, test the real tenant and proxy, and review historical shop data and credential exposure before release. No remote settings were changed.

## SL-20 · Responsive workspace and invoices · implemented and tested locally

- Redesigned the dashboard, navigation, forms, product catalog and current bill with shared styles, inline SVG icons, visible focus and selected-row feedback. Added accessible quantity labels and keyboard-operable promos.
- Desktop keeps billing beside the catalog. Tablets and phones get a bill shortcut showing the current total and a return link. Phones can expand the shop overview. Narrow tables group values by record with labels from the column headings.
- Added a mobile viewport and screen-only invoice styles. Invoice calculations, print rules, backend contracts and database schema are unchanged.
- All 30 Node tests passed. Chrome ran checkout at 320px with simulated OIDC and at 768px and 1440px locally. Disposable fixtures covered keyboard checkout, delayed previews, cash, UPI, Khata, settlement, cancellation and invoices. The local runs also covered credit rejection.
- `browser/responsive.js` checks all four tabs for overflow at 320, 375, 414, 680, 768, 1024, 1101, 1280 and 1440px. It checks mobile navigation, cart retention, settlement focus, invoice widths, print media and PDF generation together with `browser/checkout.js`. Set `TEST_WIDTH` to choose a checkout width. Physical devices and printers remain unverified.
- After the local restart, SQLite integrity passed and the data checksum across all 13 tables matched the pre-change value.

## SL-19 · Modular frontend · implemented and tested locally

- Replaced eight ordered scripts with a native module entry point in `public/js/app.js`. It wires navigation, session startup and refreshes after sales, cancellations and settlements. No build step or CSS changes required.
- `cart.js` stores product IDs and integer quantities. `products.js` supplies catalog data to the catalog, preview and audit views. Checkout and preview send only IDs and quantities for each item. The server calculates totals and validates stock and credit.
- Checkout, order register, Khata, customer selectors, dashboard and audit own their rendering. Shared DOM helpers insert text without parsing user data as HTML. Session and HTTP modules encapsulate operator access, CSRF and retry keys.
- 30 Node tests passed, including stale preview and duplicate checkout protection. Chrome passed with local and simulated OIDC sessions on disposable databases. Coverage includes keyboard focus, cash, pending UPI, Khata, settlement, PDF generation, cancelled invoices and audit tables. Local Chrome also verified cart retention on a credit-limit rejection.
- SQLite integrity passed and the checksum over all 13 tables matched before and after testing. No schema change. Browser tests check PDF generation only, visual print layout still needs manual review.

## SL-18 · Production authentication · implemented and tested locally

[Deployment and tenant setup](authentication.md) · [OIDC client](../services/oidc.js) · [Session store](../services/sessions.js) · [HTTP middleware](../routes/auth.js)

- [x] Production requires full OpenID Connect configuration. Use discovery, code flow, S256 PKCE, one-use state and nonce, provider signatures and an explicit operator allowlist. Reject unknown subjects, invalid claims and disabled users. Existing names preserve audit attribution.
- [x] Enforce secure server-side sessions, idle and absolute timeouts, CSRF and origin checks, logout, protected invoice links and role permissions. Replaced inline handlers so scripts can be restricted to the application origin.
- [x] All 29 Node tests passed, including real signed ID token validation with an isolated provider, role enforcement, callback replay rejection, session expiry, CSRF rejection and revocation. Both Chrome flows passed with disposable records, including signed sign-in, sale, invoice, settlement, cancellation and logout. Production npm audit reported zero known vulnerabilities.
- [x] Verified the backup and matched all 13 business tables. No schema change. Keep the workstation on loopback in explicit development mode until the tenant is configured.
- [ ] Deployment gate — register the actual tenant, inject client credentials and operator mappings, configure a trusted TLS proxy and test the provider's MFA and revocation policy in staging. No real tenant credentials were available here. In-memory sessions are scoped to one process and sign-out is local to ShopLedger.

## SL-17 · Backend services and repositories · implemented and verified

- [x] Moved application workflows into services/orders.js, services/customers.js and services/catalog.js. Checkout and preview use the same quote calculation. An invalid coupon still produces an undiscounted preview and blocks checkout.
- [x] Separated user lookup, order pagination, record mapping, scoped reads and writes, and SQLite transaction handling under repositories/. Routes handle input, authentication context, status codes and serialization. Services and repositories have no Express dependency.
- [x] Removed the adapter that simulated Express responses inside a transaction. Each command now passes its own actor, connection and request ID through services/operation.js and repositories/operations.js. The fingerprint still uses the original URL and body for pre-refactor retries.
- [x] Verified all 22 baseline tests after the repository split, read changes and write changes. Added three regression tests in test/services.test.js, including an injected audit failure after sale insertion. It rolled back the sale, lines, stock, debit, counters and operation key. Retrying the same key committed exactly once.
- [x] Final verification passed 25 Node tests and the disposable Chrome flow for delayed preview, keyboard checkout, PDF invoice, settlement and cancellation. Eleven local GET responses matched before and after restart, including filters, order detail, printed invoice, dashboard and reconciliation.
- [x] No schema change or migration. Compared all rows in all 13 tables to the pre-refactor SQLite backup. Integrity and foreign-key checks passed. Runtime data and backups stay outside Git.

See [backend boundaries](architecture-plan.md#backend) for the call path and test commands.

## SL-16 · Normalized SQLite migration · implemented and verified

[Database diagram](database.svg) · [Schema](../lib/schema.sql) · [Integrity triggers](../lib/guards.sql) · [Migration](../lib/migrate.js)

- [x] Replace entity JSON with 13 strict tables plus account_balances. Retain opaque HTTP responses only for exact operation replay. Store money in integer paise and applied GST in basis points. Use stable IDs, protected invoice lines and append-only audit, payment, stock and ledger history.
- [x] Rehearse migration from a verified online backup. Compare all 12 products, five customers, eight orders, 15 lines, four payments, five audit entries and both next IDs. Check operation history, foreign keys, SQLite integrity, stock and invoice sums. The source had no saved operations. A separate fixture verified replay of a pre-migration response.
- [x] Preserve ₹7,171.72 gross revenue and ₹3,746.51 receivable. Seven active orders reconcile with zero GST mismatches. Customer 2 had ₹200 in settled totals with no corresponding payment. A legacy_credit ledger entry preserves it separately. Review this with the shop before relying on historical payment detail.
- [x] Use physical stock at cutover as each SKU's opening movement. Subsequent sales and releases apply once per SKU and order. Historical charge and reversal entries do not deduct old stock again.
- [x] Mark eight historic invoice calculations as reconstructed. Shop and promo details were taken from the available configuration. Missing operator and precise timestamp information remains unknown. Original transaction days and cancellation details are retained.
- [x] Verify migration rollback on a balance mismatch, repeated startup, preserved operation keys, cancellation of an imported order, immutable records, SQL constraints and pagination. 22 Node tests and a real Chrome demo flow passed. Live dashboard and invoice 1001 returned successfully on port 3100.

**Cutover incident.** A workflow test reached the default database through the transaction wrapper and triggered schema migration while the previous server was running. The old dashboard returned an error until restart. The pre-migration snapshot was available and every original record was compared successfully. Removed the unreferenced test-created system identity. Workflow tests now use a temporary directory. The adapter blocks the default runtime directory under the Node test runner. A rerun left the live database file hash unchanged.

**Repeatable deployment.** Stop old writers first. Run `node scripts/backup.js` before launching the new version. Rehearse against a copy in a private SHOPLEDGER_DIR as shop.sqlite. The adapter upgrades version 0 in one immediate transaction on open. Version 2 reopens without reseeding. Before accepting writes run `node scripts/verify-migration.js <old-snapshot-path>` against the upgraded database. Run `node scripts/database-diagram.js` to refresh the diagram from the DDL.

For rollback before new writes, use the old code and an isolated directory containing the verified pre-migration snapshot as shop.sqlite. Do not mix SQLite WAL files between versions. After new writes, reconcile every subsequent transaction before reverting. See runtime/backups for this workstation's private snapshots. The original JSON is unchanged.

## Implemented in the working tree

| ID | Priority | Observed problem | Task and acceptance check |
|---|---|---|---|
| SL-01 | P0 | The test script always fails and installs lack a root lock | Run the Node suite and lock the installed dependency tree |
| SL-02 | P0 | Later malformed quantities inherit q, repeated IDs oversell, preview accepts different carts | Use one resolver, check combined demand, reject invalid requests before any mutation |
| SL-03 | P0 | Arbitrary status, payment and customer inputs can create inconsistent sales | Restrict to UI modes and valid accounts, test rejected writes |
| SL-04 | P0 | Cancellation can silently skip missing inventory or credit records | Preflight all reversals and verify exactly one full restoration |
| SL-05 | P1 | Settlement coercion accepts booleans and fractional paise, zero credit limit is ignored | Validate monetary input and enforce explicit limits |
| SL-06 | P1 | Reprints recalculate taxes and coupons with changing rules | Persist checkout figures for new orders and support legacy records |
| SL-07 | P0 | Export uses a committed URL key and the server listens on all interfaces | Remove secret, disable export by default, restrict listener and protect production access |
| SL-08 | P0 | Order names and settlement notes reach HTML, preview responses race, duplicate clicks submit twice | Escape user text, suppress stale responses and guard in-flight writes |
| SL-09 | P1 | Direct overwrite can truncate the only database | Flush a private sibling file and rename, verify failure leaves original intact |

## Verification and release notes

- [x] Run `node --test` on Node 22.22.0. All 29 tests passed in the latest suite. See `test/workflows.test.js` for route, ledger, invoice, access and replacement tests. See `test/ui.test.js` for simulated DOM and request tests.
- [x] Check the original JSON without writing to it. Eight orders, one cancelled, seven checked, zero GST mismatches. This compares the application's calculations only.
- [x] Compare 68 locked package versions to the local installation. The root lock was built from the installed npm metadata. No dependency upgrade was attempted.
- [ ] In a clean checkout verify a clean install from the lock and review dependency advisories. The isolated Chrome flow passed with a generated PDF. Check a physical printer before rollout.

**Deployment.** Use Node 22.22 or newer. Run npm run dev for local loopback or configure OpenID Connect before npm start in production. Follow [authentication setup](authentication.md). The SL-11 production Basic configuration is superseded by SL-18.

**Export change.** Rotate any reused copies of the former committed secret. Export is disabled unless SHOPLEDGER_ADMIN_KEY is set. Send it in X-Admin-Key alongside an authenticated manager or accountant session. Remove old URL keys from scripts and logs. Never commit replacement secrets.

**Business rules to confirm.** A missing credit limit now uses the same ₹5,000 fallback displayed by the UI. Zero means no further positive balance. Pending dispatch still consumes stock and counts toward revenue. Overpayments still create customer credit. A cancellation with missing references now requires data repair. Legacy invoices retain recalculation because historical rules cannot be recovered reliably from the file.

## SL-10 through SL-15 · local implementation and acceptance criteria

| Issue | Priority | Task | Done when |
|---|---|---|---|
| SL-10 | P0 before deployment | Determine whether tracked shop data is synthetic, separate real runtime data from fixtures and rotate exposed credentials | Clean setup uses anonymized fixtures and an authorized restore drill succeeds |
| SL-11 | P0 before shared access | Replace shared login with individual identities, permission checks and durable operator audit | Cashier, manager and accountant permission tests pass for APIs and printable invoices |
| SL-12 | P1 | Replace whole-file storage and add retry protection for sales and settlements | Concurrent last-unit checkout and repeated network requests cannot double-post |
| SL-13 | P1 | Standardize money, GST rounding and shop-local dates | Discount allocations sum exactly, month boundaries and split taxes reconcile |
| SL-14 | P1 | Split browser views and add real browser tests | Keyboard checkout, delayed responses, print and settlement work in a clean browser |
| SL-15 | P2 | Paginate orders and stop recomputing full reconciliation on every dashboard read | Timings and examined rows are measured against a representative dataset |

Update this file in each change with an owner, test evidence and remaining risk. Reopen any issue whose acceptance check fails. See [architecture plan](architecture-plan.md) for migration gates.

## Storage and client changes

For upgrades from data/db.json follow the [explicit migration procedure](operations.md#upgrading-from-the-original-json-app) before pulling the release. Demo data requires npm run demo. Keep private backups outside Git.

For a restore rehearsal, place the snapshot as shop.sqlite in a fresh empty directory, set SHOPLEDGER_DIR to that directory and compare balances, IDs, stock and invoice totals. Never overwrite a running database. The original JSON excludes new sales, so reconcile all changes before rollback.

GET /api/orders now returns {items,next}. Supply limit 1–100 and pass next as cursor until null. Keep status, search, from and to filters unchanged between pages. POST callers should generate a unique Idempotency-Key for each new sale or settlement and reuse it with exactly the same URL and payload after an uncertain result. Unkeyed legacy requests have no retry guarantee.

## Implementation log · Codex

- **SL-10** Verified byte-identical backup and restore under runtime/backups and runtime/shop.json. Removed data/db.json from the Git index only. Clean deployments use data/demo.json. 16 tests passed. Treat historical data as private. Old credentials are no longer accepted by the new access layer. External reuse and history cleanup require the repository owner.

- **SL-11** 16 tests passed including each role, unauthorized invoice denial, export restrictions and actor attribution. Individual Basic credentials via SHOPLEDGER_USERS replace the single password. Unconfigured development mode trusts local processes only. Use TLS in deployment. SL-18 supersedes this entry for production.

- **SL-12** Imported all collections and counters with exact record parity. SQLite uses row-level JSON records, transactional counters, actor-scoped operation keys and audit entries. HTTP integration test passed for simultaneous last-stock sales, replay across reopen, conflict, settlement and cancellation. Client retries must reuse Idempotency-Key. Superseded by SL-16 below.

- **SL-13** 19 tests passed. Integer paise allocation, GST split, Khata arithmetic and Asia/Kolkata midnight across fiscal years verified. Seven active legacy orders still reconcile with zero mismatches. API and stored JSON amounts remain rupees.

- **SL-14** Split UI into HTTP, dashboard, catalog, customer, register, Khata and audit scripts. 19 Node tests passed. Real headless Chrome passed delayed preview, Enter checkout, invoice PDF generation, settlement and cancellation using a temporary demo database. Repeat with node browser/checkout.js.

- **SL-15** 20 Node tests and Chrome passed. A 5,000-order synthetic register returned two 25-row pages in 5.71 ms. Cold dashboard took 392.49 ms and 100 warm reads averaged 0.23 ms on this host. First read after a write still rebuilds the summary. Substring searches may scan many rows.

- **Final verification** SQLite snapshot passed integrity_check. EXPLAIN QUERY PLAN showed ordered_sales for the first register page. The query fetched 26 rows for 25 visible orders and one lookahead. The 20-test suite passed again.
