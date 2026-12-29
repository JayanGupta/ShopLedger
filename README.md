# ShopLedger

ShopLedger is a Node.js and Express application for small retail and wholesale shops. It brings together product and inventory management, billing, order history, customer khata balances, settlements, invoices, and operational reports.

This repository is being developed as a contribution to the GeeksforGeeks × OpenAI Codex Challenge.

## Current capabilities

- Product and inventory APIs with stock validation.
- Order creation, order history, and cancellation.
- Shared pricing and GST calculations used by checkout and invoice rendering.
- Coupon validation and discount calculations.
- Customer khata balances and settlement receipts.
- Invoice rendering and GST reconciliation/reporting.
- Google OpenID Connect authentication using Authorization Code flow with PKCE.
- Server-controlled role mapping for Administrator, Manager, Finance, Cashier, and Customer.
- Session expiry/revocation controls, CSRF protection, and login rate limiting.
- Staged business transactions and safer file replacement for order creation, cancellation, and settlement.
- Node.js unit/integration tests and Playwright end-to-end suites.

## Technology

- Node.js (>= 22.12.0)
- Express 4
- CommonJS JavaScript
- Google OpenID Connect (openid-client)
- express-session; Redis-backed sessions are required in production
- Playwright for browser tests
- JSON file persistence for the current single-writer deployment model

## Requirements

- Node.js 22.12.0 or newer
- npm
- Google OAuth client credentials for real interactive login
- Redis with TLS for production
- A trusted HTTPS origin for browser use because authentication and CSRF cookies are Secure

## Install

    npm install

## Configuration

Copy .env.example as a reference for the environment variable names. The application does not load .env.example automatically. Provide values through your shell, deployment environment, or a secret manager.

Required authentication configuration includes:

- NODE_ENV: development, test, or production
- PORT
- PUBLIC_BASE_URL
- GOOGLE_OIDC_ISSUER: exactly https://accounts.google.com
- GOOGLE_OIDC_CLIENT_ID and GOOGLE_OIDC_CLIENT_SECRET
- GOOGLE_OIDC_REDIRECT_URI: must be PUBLIC_BASE_URL/auth/callback and registered in Google Cloud
- GOOGLE_OIDC_SCOPES: openid email profile
- SHOPLEDGER_ROLE_MAP_JSON: JSON object mapping verified Google subject (sub) values to explicit role arrays
- SHOPLEDGER_CUSTOMER_MAP_JSON: JSON object mapping Customer subjects to numeric ShopLedger customer IDs
- SESSION_SECRET: strong random secret of at least 32 UTF-8 bytes
- SESSION_STORE_DRIVER: memory for local single-process development or redis for production
- SESSION_COOKIE_NAME: a name beginning with __Host-
- AUTHZ_EPOCH

Optional settings and detailed validation rules are documented in docs/authentication.md.

Generate a session secret locally:

    node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"

Do not commit generated secrets. Production must use HTTPS, Redis over TLS, and an explicit trusted-proxy configuration. Production refuses the in-memory session store.

## Run

After setting valid authentication configuration and ensuring the configured identity provider and session store are reachable:

    npm start

The default port is 3000. The server fails closed when required authentication configuration or production services are unavailable. For real browser sessions, use HTTPS; the session and CSRF cookies are always Secure.

## Tests

Run the Node.js test suite:

    npm test

Run the Playwright end-to-end suite:

    npm run test:e2e

Run both:

    npm run test:all

Playwright uses Chromium. Install the browser for the local environment when needed:

    npx playwright install chromium

### Isolated local browser harness

The repository includes scripts/local-browser-test.js, a test-only HTTPS harness with fake OIDC identities and an in-memory business store. It must only be run with NODE_ENV=test. It requires explicit certificate and private-key file paths through:

- SHOPLEDGER_TEST_TLS_CERT_FILE
- SHOPLEDGER_TEST_TLS_KEY_FILE

It listens on loopback (default port 4173; override with SHOPLEDGER_LOCAL_BROWSER_PORT). The harness uses temporary fake data and does not use production business storage or a real Google identity provider. Keep the certificate and key outside the repository. Do not disable TLS verification to make tests pass.

Playwright output is written to a unique ignored folder under playwright-artifacts/ by default. Set SHOPLEDGER_PLAYWRIGHT_ARTIFACT_DIR to choose another output root.

## Architecture guide

- server.js: Express application composition, middleware, routes, and invoice endpoint.
- routes/: API route handlers for products, orders, customers, and reports.
- lib/auth/: OIDC, session runtime, authorization, and session state.
- lib/businessTransaction.js: detached candidate snapshots and single-process transaction guard.
- lib/store.js: JSON persistence adapter and same-directory temporary-file replacement.
- lib/lazyStore.js: lazy access to the default business store.
- lib/: pricing, tax, coupons, inventory, orders, ledger, invoice, and related domain logic.
- public/: browser UI, styles, and client-side application code.
- test/: Node.js unit and integration tests.
- tests/e2e/: Playwright characterization, regression, and acceptance suites.
- docs/: authentication, authorization, persistence assessment, and test matrix documentation.

## Security and operational limitations

- Roles are assigned only from server-controlled mappings of verified Google subject identifiers; browser input does not grant roles.
- Production sessions require Redis over TLS. In-memory sessions are for local single-process development/testing only.
- Mutating API requests are protected by CSRF validation.
- The current JSON persistence and transaction guard are single-process/single-writer only. Atomic replacement prevents a torn JSON file under supported same-volume filesystem semantics, but it does not provide multi-process isolation or database-grade transactions.
- Do not run multiple application writers against the same JSON store. A transactional shared database and cross-process concurrency strategy are required before horizontal scaling.
- D-04 request idempotency is implemented for order creation and customer settlement when clients supply a valid `Idempotency-Key`. Matching retries replay the original response; reuse with a different payload returns HTTP 409. Keys are scoped by operation and authenticated subject. Records currently have no expiry/pruning policy.
- Review docs/d05-persistence-assessment.md and docs/e2e-test-matrix.md for documented guarantees, test coverage, and known gaps. The JSON store remains single-process/single-writer; do not deploy multiple writers against the same file.

## Contribution workflow

Use a feature branch, keep changes focused, add or update tests, and run npm test, relevant Playwright tests, and git diff --check before opening a pull request. Do not commit secrets, local certificates, generated test output, or local business data.

## License

ISC (see package.json).
