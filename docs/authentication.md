# Authentication Configuration

ShopLedger will use Google's OpenID Connect Authorization Code flow with PKCE. Google authenticates the person; ShopLedger assigns permissions from its server-controlled mapping of verified Google `sub` values. An identity absent from the role map receives no ShopLedger role. Email, request bodies, query parameters, and browser state never assign roles.

## Environment variables

| Variable | Required behavior |
| --- | --- |
| `NODE_ENV` | `development`, `test`, or `production`; it never bypasses authentication. |
| `PORT` | HTTP listener port. |
| `PUBLIC_BASE_URL` | Canonical application origin; HTTPS in production. |
| `GOOGLE_OIDC_ISSUER` | Must be Google's exact issuer, `https://accounts.google.com`. |
| `GOOGLE_OIDC_CLIENT_ID` | Google Cloud OAuth client ID; required outside injected tests. |
| `GOOGLE_OIDC_CLIENT_SECRET` | Google-issued secret from a secret manager; never commit it. |
| `GOOGLE_OIDC_REDIRECT_URI` | Must exactly match a URI registered for the Google OAuth client. |
| `GOOGLE_OIDC_SCOPES` | Fixed allowlist; default `openid email profile`. |
| `SHOPLEDGER_ROLE_MAP_JSON` | Server-controlled JSON mapping verified `sub` values to explicit allowed roles: `Administrator`, `Manager`, `Finance`, `Cashier`, or `Customer`. No wildcard or default administrator. |
| `SHOPLEDGER_CUSTOMER_MAP_JSON` | Server-controlled JSON mapping verified `sub` values to ShopLedger customer IDs for invoice ownership. |
| `SESSION_SECRET` | At least 32 UTF-8 bytes; reject common placeholders, repeated characters, and obvious sequences. Generate with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`, then inject through deployment secret management. Never put the generated value in source or logs. |
| `SESSION_STORE_DRIVER` | `memory` for local single-process development or `redis` for production. Production rejects `memory`. |
| `REDIS_URL` | Required when the Redis session store is selected; use TLS in production. |
| `SESSION_COOKIE_NAME` | Must use the `__Host-` prefix. Session cookie is always `Secure`, `HttpOnly`, `SameSite=Lax`, path `/`, with no domain. |
| `SESSION_IDLE_TIMEOUT_MS` | Idle expiry; initial value is 30 minutes. |
| `SESSION_ABSOLUTE_TIMEOUT_MS` | Absolute expiry; initial value is 8 hours. |
| `TRUST_PROXY_HOPS` | Explicit deployment proxy trust. Do not trust arbitrary forwarded headers. |
| `LOGIN_RATE_WINDOW_MS` | Login rate-limit window; initial value is 15 minutes. |
| `LOGIN_RATE_MAX` | Login requests per rate-limit window; initial value is 10. |
| `AUTHZ_EPOCH` | Deployment-wide session invalidation value; increment to invalidate existing sessions. |
| `SHOPLEDGER_SUBJECT_AUTHZ_VERSIONS_JSON` | Optional server-controlled map from verified Google `sub` to a non-empty version string. Change a subject's value to invalidate their existing sessions after policy changes. |
| `SHOPLEDGER_DISABLED_SUBJECTS_JSON` | Optional server-controlled map from verified Google `sub` to `true`. Disabled subjects cannot complete login and existing sessions are invalidated. |

Missing or malformed required configuration fails closed. The `.env.example` file contains no credentials and is documentation only; this project does not load it automatically. Supply values through the process environment or a secret manager.

## Session revocation and authorization updates

Authenticated session liveness is held separately from the Express session payload. A Redis Lua operation in production atomically checks revocation, the global `AUTHZ_EPOCH`, per-subject authorization fingerprint, idle timeout, and absolute timeout while updating activity. Logout and invalidation write an authoritative revocation marker before deleting the Express session. A stale request can at most write an unusable session ID; it cannot clear the marker or pass the state check. Local/test mode uses an in-process equivalent and is not suitable for multi-instance deployments.

The per-subject fingerprint covers the mapped role list, customer mapping, enabled state, and configured subject version. Updating roles/customer mapping or disabling a subject in server-controlled configuration invalidates the old fingerprint on the next request. The optional subject version gives operators an explicit per-user invalidation knob; `AUTHZ_EPOCH` remains the global emergency control. Configuration changes must be deployed consistently across instances.

## Local development

Set `NODE_ENV=development`, use a Google OAuth client registered for a loopback callback, and authenticate through Google. Local development may select the in-memory session store, which loses sessions on restart; this does not bypass login or role checks. Use local HTTPS because the session and CSRF cookies always require `Secure`. Never put real credentials in `.env.example` or source control.

## Production

Use a secret manager for the Google client secret and session secret. Set `NODE_ENV=production`, the exact HTTPS public origin and callback, Redis over TLS, and known trusted proxy hops. Production refuses the memory session store. Provision roles explicitly by verified Google subject. Do not deploy until callback validation, RBAC, CSRF, expiry, logout, and revocation tests pass.

## CSRF session binding and rotation

The selected `csrf-csrf` dependency uses a signed double-submit token. ShopLedger stores a fresh random `csrfBindingSecret` in each server-side session. CSRF signing uses that secret and the current `req.sessionID` as its session identifier. The CSRF cookie is `__Host-shopledger.csrf`, `Secure`, `HttpOnly`, `SameSite=Lax`, and path `/`; the frontend obtains the token from `GET /auth/csrf` and sends it in the `x-csrf-token` header. The package verifies that header token matches the cookie and its HMAC is valid for the current session. The auth session cookie remains separate and `HttpOnly`.

After OIDC callback validation, ShopLedger regenerates the session ID, creates a new `csrfBindingSecret`, and forces a new CSRF cookie/token. A token from the pre-login session therefore fails against the new session. Logout validates the current CSRF token, destroys the server-side session, and clears both cookies. Session expiry and authorization-epoch invalidation destroy the session; a subsequent login creates a new binding and token.

`csrf-sync` 4.2.1 has no known direct advisory surfaced in this review, but its latest release is dated May 2025 and maintenance signals are weak. `csrf-csrf` 4.1.0 is more recently released; its documentation does recommend `csrf-sync` for applications with server-side sessions. ShopLedger uses the explicit per-session secret and session-ID binding above, so this difference is a review item and is covered by HTTP tests for validation and rotation.
