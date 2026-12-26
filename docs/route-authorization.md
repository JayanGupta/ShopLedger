# Business Route Inventory and Authorization Plan

This inventory was recorded before Phase 3 implementation from `server.js` and all files in `routes/`. It contains 12 active API endpoints plus the printable invoice URL. The matrix below is now implemented. The business store contains customer/order information and is treated as sensitive. Static frontend assets and `/auth/*` are listed separately because they are not business API routes.

## Current business routes

| Method and path | Current behavior/data | Implemented access |
| --- | --- | --- |
| `GET /api/products` | Reads products, prices, and available stock | Any authenticated provisioned role |
| `GET /api/coupons` | Reads active coupon offers | Any authenticated provisioned role |
| `GET /api/orders` | Reads/searches all orders and customer names | Cashier, Manager, Finance, Administrator; Customer gets own orders only |
| `GET /api/orders/:id` | Reads an order and its line items | Staff roles above; Customer only when stored `customerId` matches mapped identity |
| `POST /api/orders` | Reserves inventory, may debit Khata, writes order/audit | Cashier, Manager, Administrator; CSRF required |
| `POST /api/orders/:id/cancel` | Cancels order, releases inventory, may reverse Khata, writes audit | Manager, Administrator; CSRF required |
| `GET /api/customers` | Reads every customer and recent settlements | Cashier, Finance, Manager, Administrator; Customer gets own customer row and settlements only |
| `POST /api/customers/:id/settle` | Changes customer ledger and settlement records | Cashier, Finance, Manager, Administrator; CSRF required |
| `GET /api/reports/dashboard` | Reads shop summary, inventory, revenue, and audit entries | Manager, Administrator |
| `GET /api/reports/gst-reconciliation` | Reads all order tax/reconciliation data | Finance, Administrator |
| `POST /api/pricing/preview` | Reads product pricing/coupon rules and calculates a preview; no writes | Any authenticated provisioned role; CSRF required for the browser POST |
| `GET /api/admin/export` | Exports the complete store snapshot | Administrator only; session role replaces shared bearer token |
| `GET /orders/:id/invoice` | Reads a complete order and renders tax invoice HTML | Customer only for their mapped customer ID; Cashier, Finance, Manager, Administrator for staff access |

## Authorization implementation plan

Use reusable `requireAuthenticated`, `requireRole`, and customer-ownership middleware. Roles come only from `req.auth`, established by the verified-subject session mapping and Phase 2.1 revocation checks. The browser cannot supply a role or establish ownership. Customer list/detail filtering uses `req.auth.customerId`; mismatched customer order and invoice IDs return 404 to avoid confirming another customer's records. A customer without a mapped customer ID receives no customer-owned records.

Require authentication before CSRF validation so an absent session returns 401. Apply the session-bound `csrf-csrf` protection to every business POST that changes data, and also to the pricing-preview POST. Keep GET reports read-only. Remove the shared-token export path and its configuration; the export route reads storage only after Administrator authorization.

For integration tests, route factories will accept an injected in-memory business store in test mode. Production keeps the existing store module. Tests will exercise all routes over HTTP, unauthenticated and under each role, and will verify that denied requests do not call store reads/writes where applicable.

## Non-business routes

`GET /auth/login`, `GET /auth/callback`, `GET /auth/me`, and authenticated `GET /auth/csrf` remain authentication lifecycle endpoints. `POST /auth/logout` already requires session authentication and CSRF. Static files under `public/` remain public; they contain the existing frontend, not customer/order records. The commented `/api/orders/:id/pdf` route is not active and is not part of the route inventory.
