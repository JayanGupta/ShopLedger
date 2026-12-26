# ShopLedger E2E Test Matrix

Phase B establishes discovery and organization only. Business/authentication coverage remains pending Phase C and later approvals. All tests must use the local HTTPS harness, fixed fake identities, in-memory sessions, and fake business storage.

## Test categories

| Category | IDs | Purpose | Status |
| --- | --- | --- | --- |
| Foundation | `FOUND-001..006` | Validate the role fixture and its five fixed harness mappings without starting the app | Implemented |
| Characterization | `CHAR-AUTH-*`, `CHAR-RBAC-*`, `CHAR-PROD-01`, `CHAR-INV-01..08`, `CHAR-PRICE-01..06`, `CHAR-ORD-01..03`, `CHAR-CAN-01..04`, `CHAR-CUST-01..02`, `CHAR-SET-01..05`, `CHAR-IDEM-01..02`, `CHAR-TX-01..04`, `CHAR-REPORT-01..03` | Record current behavior, including defects | Implemented in Phase C |
| Regression | `REG-INV-01..03`, `REG-CAN-01..03`, `REG-SET-01..05`, `REG-IDEM-01..02`, `REG-TX-01..06`, `REG-TX-CONC-01`, `REG-CONC-01`, `REG-IDOR-01..03` | Prove specific defects are corrected | D-05 cases passed in Node suite; D-04 regression and acceptance cases are implemented in `test/idempotency.test.js` |
| Acceptance | `ACC-INV-01..05`, `ACC-CAN-01..03`, `ACC-SET-01..04`, `ACC-IDEM-01..02`, `ACC-TX-01..04`, `ACC-CONC-01`, `ACC-IDOR-01..03` | Prove approved business rules | D-05 cases passed in Node suite; other IDs retain phase status |

## Role-by-endpoint API matrix

Each role/endpoint cell below is a separate parameterized case. Default expected response is 200 for permitted reads, 201 for permitted creates, and 403 for an authenticated role without permission. Customer ownership failures must return 404. Every protected endpoint also receives an unauthenticated 401 case. Mutating POST cases require a valid CSRF token.

| Endpoint | Customer | Cashier | Finance | Manager | Administrator |
| --- | --- | --- | --- | --- | --- |
| `GET /api/products` | `RB-PROD-C` | `RB-PROD-CA` | `RB-PROD-FI` | `RB-PROD-MA` | `RB-PROD-AD` |
| `GET /api/coupons` | `RB-COUP-C` | `RB-COUP-CA` | `RB-COUP-FI` | `RB-COUP-MA` | `RB-COUP-AD` |
| `GET /api/orders` | `RB-OL-C` own only | `RB-OL-CA` | `RB-OL-FI` | `RB-OL-MA` | `RB-OL-AD` |
| `GET /api/orders/:id` | `RB-OD-C` own/other | `RB-OD-CA` | `RB-OD-FI` | `RB-OD-MA` | `RB-OD-AD` |
| `POST /api/orders` | `RB-OC-C` deny | `RB-OC-CA` | `RB-OC-FI` deny | `RB-OC-MA` | `RB-OC-AD` |
| `POST /api/orders/:id/cancel` | `RB-CAN-C` deny | `RB-CAN-CA` deny | `RB-CAN-FI` deny | `RB-CAN-MA` | `RB-CAN-AD` |
| `GET /api/customers` | `RB-CL-C` own only | `RB-CL-CA` | `RB-CL-FI` | `RB-CL-MA` | `RB-CL-AD` |
| `POST /api/customers/:id/settle` | `RB-ST-C` deny | `RB-ST-CA` | `RB-ST-FI` | `RB-ST-MA` | `RB-ST-AD` |
| `GET /api/reports/dashboard` | `RB-DASH-C` deny | `RB-DASH-CA` deny | `RB-DASH-FI` deny | `RB-DASH-MA` | `RB-DASH-AD` |
| `GET /api/reports/gst-reconciliation` | `RB-GST-C` deny | `RB-GST-CA` deny | `RB-GST-FI` | `RB-GST-MA` deny | `RB-GST-AD` |
| `POST /api/pricing/preview` | `RB-PP-C` | `RB-PP-CA` | `RB-PP-FI` | `RB-PP-MA` | `RB-PP-AD` |
| `GET /api/admin/export` | `RB-EXP-C` deny | `RB-EXP-CA` deny | `RB-EXP-FI` deny | `RB-EXP-MA` deny | `RB-EXP-AD` |
| `GET /orders/:id/invoice` | `RB-INV-C` own/other | `RB-INV-CA` | `RB-INV-FI` | `RB-INV-MA` | `RB-INV-AD` |

Authentication cases implemented in this phase: `CHAR-AUTH-ROLE-*` covers each mapped fake role, UI visibility, and session restoration; `CHAR-AUTH-COOKIE-01` records cookie attributes; `CHAR-AUTH-OIDC-01..02` records invalid-code/state handling; `CHAR-AUTH-LOGOUT-01` records logout and re-login; and `CHAR-AUTH-CSRF-01` records missing-CSRF rejection. `CHAR-RBAC-*` executes the current role matrix for each role; `CHAR-RBAC-UNA-01` records unauthenticated access. Local fake IdP endpoints are test-only and must never be confused with production OIDC routes.

## Business cases

| Feature | Case IDs | Required coverage |
| --- | --- | --- |
| Inventory | `CHAR-INV-*`, `REG-INV-*`, `ACC-INV-*` | Stock 20 with quantities 19/20/21; stock 1/quantity 1; stock 0/quantity 1; duplicate lines; invalid quantity; no deduction on rejection |
| Pricing/coupons | `CHAR-PRICE-01..06`, `REG-PRICE-*`, `ACC-PRICE-*` | Mixed GST slabs, CGST/SGST, SAVE10 minimum/cap, invalid coupon, active coupon listing |
| Orders/history | `CHAR-ORD-01..03`, `REG-ORD-*`, `ACC-ORD-*` | Completed/pending order, filter, rejected orders, duplicate request behavior |
| Cancellation | `CHAR-CAN-*`, `REG-CAN-01..04`, `ACC-CAN-01..05` | Cash and Khata order creation, Manager/Admin cancellation, inventory restoration once, ledger reversal once, unauthorized/repeat/unknown/unsupported-status cancellation |
| Customers/settlement | `CHAR-CUST-*`, `CHAR-SET-*`, `REG-SET-01..02`, `REG-SET-AUTH-*`, `ACC-SET-01..04` | Own records, strict finite numeric amount validation, mode allowlist/case normalization/default, arithmetic addition, no mutation on rejection, customer ownership and staff authorization |
| Idempotency | `CHAR-ORD-03`, `CHAR-SET-05`, `REG-IDEM-*`, `ACC-IDEM-*` | Current duplicate requests and later same/different payload key behavior |
| Transaction/concurrency | `CHAR-TX-01..04`, D-05 `REG-TX-01..06` / `ACC-TX-01..04`, `REG-TX-CONC-01`, `REG-CONC-01`, `ACC-CONC-01` | D-05 injected order/cancellation/settlement failures and temp-write/rename/serialization cases: 11/11 Node tests passed; single-process safety only |
| Invoice/reports | `CHAR-INV-08`, `CHAR-REPORT-01..03`, `REG-INV-*`, `ACC-INV-*` | Invoice HTML/totals, GST reconciliation, dashboard, fake-only admin export |
| Customer ownership | `CHAR-CUST-01..02`, `CHAR-RBAC-*`, `REG-IDOR-*`, `ACC-IDOR-*` | Own/other order, invoice, and account access; URL/query ID manipulation |

## Known current defects pinned by characterization cases

- `CHAR-INV-02`, `CHAR-INV-04`: exact sellable stock is rejected by `qty >= sellable`.
- `CHAR-INV-06`: duplicate product lines can oversell because each line is validated separately.
- `CHAR-CAN-01..02` are historical pre-remediation evidence: they recorded cancellation without physical stock restoration; Khata debit reversal was already present. Phase 4.4.2 adds restoration and cancellation regression/acceptance coverage.
- `CHAR-SET-01..02` are historical pre-remediation evidence: string and malformed amounts were accepted and could concatenate into `totalSettled`; Phase 4.4.3 adds strict numeric validation and numeric arithmetic.
- `CHAR-SET-04` is historical pre-remediation evidence that arbitrary settlement modes were accepted; Phase 4.4.3 adds the mode allowlist. `CHAR-SET-05` and `CHAR-ORD-03` verify matching-key retries replay one result. `CHAR-IDEM-01..02` exercise requests that receive distinct automatically generated keys from the Playwright fixture, so they create distinct records; they do not test same-key retries.
- `CHAR-TX-01`, `CHAR-TX-04` are historical pre-remediation evidence: injected write failure returned 500 after in-memory order/stock or settlement mutations. D-05 regression cases now verify rollback of the candidate before commit.
- `CHAR-TX-02`: same-process concurrent requests serialize in the harness for the tested stock case; this does not establish multi-instance safety.

### D-05 persistence-failure status

D-05 staged-snapshot and same-directory replacement remediation is implemented for order creation, cancellation, and settlement. The targeted Node suite passed 11/11 and full `npm test` passed 98/98. The process guard is per store adapter and protects synchronous transactions in one process only. Multi-process/multi-host safety and directory-entry crash durability remain unresolved. D-04 retry idempotency is implemented separately; see the D-04 section below. See [the D-05 persistence assessment](d05-persistence-assessment.md) for details.

## Reporting convention

By default, each Playwright run writes HTML output, traces, and failure screenshots under a unique ignored `playwright-artifacts/run-*` directory. Set `SHOPLEDGER_PLAYWRIGHT_ARTIFACT_DIR` to choose a specific output root. Unique run folders avoid cleanup conflicts with OneDrive-managed directories. Coverage is reported as executed IDs divided by approved IDs in this document. Do not claim complete coverage while any approved ID is pending or blocked.


## D-04 idempotency

Order creation and customer settlement require a 1-128 character `Idempotency-Key`. Raw keys are SHA-256 hashed and not stored. Records are scoped by operation and authenticated subject; fingerprints cover canonicalized request payloads (including settlement customer ID). Successful response status/body are committed with the business mutation and audit record. Matching retries replay the original response without a second write; changed payloads return 409. Validation and persistence failures do not commit records. Records have no expiry/pruning policy. The JSON store remains single-process/single-writer; cross-process idempotency is not guaranteed. Automated Node tests cover matching retries, changed payload conflicts, missing/malformed keys, subject scoping, validation failures, persistence failures, and concurrent matching requests. Run `npm test` before submission to verify the current checkout.
