# Frontend Authentication Integration Plan

## Existing behavior

`public/index.html` serves one static dashboard with POS/catalog, order history, customer Khata, and inventory/GST audit sections. `public/js/app.js` uses shared `XMLHttpRequest` helpers for GET and POST calls, starts product/customer/dashboard/GST requests as soon as the script loads, and largely ignores status codes on GET. POST helpers parse response JSON but do not send CSRF headers. The page has no login, logout, role state, or export control. Invoice links open the authenticated server URL in a new tab.

## Integration approach

1. Add a small login gate and logout/user controls around the existing page. Keep the app shell hidden until `GET /auth/me` confirms a session. Start existing data loads only after session restoration. Login redirects to `/auth/login`; frontend code never handles Google tokens. Logout sends `POST /auth/logout` with the in-memory CSRF token, then clears client state and returns to the gate.
2. Obtain the CSRF token from `GET /auth/csrf` after session restoration. Keep it only in a JavaScript variable and attach it to all POST requests, including pricing preview. A full OIDC redirect re-runs session restoration and obtains a token bound to the regenerated session. A 403 displays a safe security/permission message; 401 clears the authenticated UI and presents login.
3. Keep the existing layout and apply visibility by the backend role matrix: product/catalog and order-history tabs for all roles; checkout for Cashier/Manager/Administrator; Khata records for all roles with settlement controls for staff; dashboard for Manager/Administrator; GST reconciliation for Finance/Administrator; cancellation for Manager/Administrator; export for Administrator. Customers see their server-filtered orders, customer record, and owned invoice links. Backend authorization remains authoritative.
4. Preserve existing API payloads and rendering. Update shared XHR handling to surface 401/403 responses, and keep the current success callbacks for checkout, settlement, cancellation, pricing, and invoice links. Invoice links first check `/auth/me`; expired sessions return through `/auth/login` with the invoice path as `returnTo`, which the backend validates before redirecting. Escape server-provided text before inserting it into HTML so customer/order values cannot inject markup into authenticated views.

## Validation plan

Use the existing Node test runner with no dependencies. Frontend tests inspect role/CSRF/session-state behavior in a mocked browser environment, including invoice opening after session checks. Existing HTTP integration tests exercise the actual Express app with injected fake business storage. No live Google provider or production database is required.
