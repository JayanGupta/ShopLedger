# AGENTS.md — ShopLedger contributor instructions

## Project overview

ShopLedger is a CommonJS Node.js/Express application for retail and wholesale shop operations. It includes product/inventory management, orders, billing, GST calculations, customer khata and settlements, invoices, reports, Google OIDC authentication, role-based authorization, and automated tests.

Use the existing architecture and conventions. Do not introduce a framework migration or broad refactor unless the task explicitly requires it.

## Non-negotiable data and secret handling

- NEVER access, read, inspect, modify, overwrite, delete, check for presence of, or expose data/db.json.
- Never pass the protected database path to commands, scripts, test helpers, file adapters, or tooling.
- Tests must use injected in-memory stores or explicitly generated temporary directories outside the production data location.
- Never commit .env, credentials, OAuth client secrets, session secrets, Redis credentials, private keys, certificates, or real customer/business data.
- .env.example is documentation only; the application does not load it automatically. Keep placeholders only.
- Keep local TLS certificates and Playwright artifacts outside tracked source files.

## Runtime and code conventions

- Node.js version: >=22.12.0.
- Use CommonJS (require / module.exports) to match the repository.
- Preserve the existing Express 4 application structure.
- Keep route handlers and domain logic separated in routes/ and lib/.
- Validate request input at the API boundary. Do not silently coerce malformed values.
- Preserve existing response contracts unless a reviewed requirement calls for a change.
- Use shared domain functions for pricing, tax, coupons, inventory, ledger, and invoice calculations; avoid duplicating business rules.
- Keep error responses safe and do not expose filesystem paths, secrets, tokens, or customer data.
- Add comments only when they explain a non-obvious invariant or security decision.

## Authentication and authorization

- Google OIDC is the production identity provider. Use verified OIDC claims, including the subject identifier (sub), as the identity key.
- Roles and customer ownership come only from server-controlled configuration. Never trust role/customer IDs supplied by the browser or request body.
- Allowed roles are Administrator, Manager, Finance, Cashier, and Customer.
- Preserve authorization checks on every protected endpoint and customer ownership checks on customer-scoped records.
- Preserve CSRF protection for mutating requests, secure session-cookie settings, session rotation, expiry, and revocation behavior.
- Production must use Redis-backed sessions over TLS; do not weaken fail-closed configuration to make local development easier.
- Never add test identity providers or authentication bypasses to production routes. The fake identity provider is confined to the test harness.

## Business transaction and persistence invariants

- Order creation, order cancellation, and customer settlement must stage all related changes on a detached candidate snapshot.
- Do not mutate the live/read snapshot before the candidate is successfully persisted.
- Keep each operation's business changes and audit record in the same candidate commit.
- Treat successful same-directory replacement as the persistence commit point. Never delete the previous file before replacement.
- On pre-commit failures, preserve the old persisted snapshot and original in-memory state; clean up temporary files where possible.
- Do not claim multi-process or multi-host isolation. The current JSON store and transaction guard are single-process/single-writer only.
- D-04 idempotency is separate from D-05 persistence safety. Do not claim retry protection until it is implemented and tested.

## Testing requirements

- Node suite: npm test.
- Playwright suite: npm run test:e2e.
- Combined command: npm run test:all.
- Browser tests require Chromium; install it with npx playwright install chromium when needed.
- Use the isolated local browser harness only with NODE_ENV=test, fake identities, in-memory business storage, and explicit TLS certificate/key paths.
- Never disable TLS verification or set NODE_TLS_REJECT_UNAUTHORIZED=0.
- Keep characterization tests unchanged unless the task explicitly approves updating historical expectations. Add new behavior checks in regression or acceptance suites.
- Report exact discovered/passed/failed/blocked counts. Do not describe blocked or unexecuted tests as passed.
- For persistence tests, inject failures and use generated temporary directories. Never use production storage.
- Run git diff --check before finalizing.

## Change workflow

1. Read the relevant implementation, tests, and documentation before editing.
2. State the intended scope and invariants.
3. Make the smallest coherent change.
4. Add regression and acceptance tests for changed behavior.
5. Run targeted tests, then the full relevant suite.
6. Review the diff for unrelated changes, secrets, generated artifacts, and accidental data exposure.
7. Update the relevant documentation and test matrix with actual results.
8. Summarize changed files, commands run, exact results, and unresolved limitations.

Do not commit, push, deploy, or merge unless the user explicitly asks for that action.
