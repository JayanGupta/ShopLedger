# ShopLedger sign-in

## Choose a deployment mode

- **Production** uses a single OpenID Connect issuer and a confidential web client. Run with NODE_ENV=production. Missing, invalid or partial configuration stops startup. Provider failures deny entry. Basic credentials and the development shortcut cannot sign in to this mode.
- **Local development** runs with `npm run dev` on loopback. Without an operator configuration it grants the local operating system identity manager access to the shop database. Other local processes can access it too. The top bar shows Local. Never publish this listener or forward it to other machines. Existing SHOPLEDGER_USERS Basic accounts remain available locally.
- **Isolated tests** use temporary databases. `npm test` runs Node tests, `npm run test:browser` runs Chrome checkout and `npm run test:oidc` runs Chrome with a simulated provider and signed test ID token. No external tenant is involved.

## Register a confidential web client

1. Choose a single HTTPS issuer with OpenID discovery, an RS256 signing key published at its JWKS endpoint, authorization code flow, S256 PKCE and the openid scope. Use a tenant-specific issuer that matches the ID token issuer.
2. Register exactly `https://billing.example.org/auth/callback`, substituting the actual ShopLedger origin. Use query response mode. The app uses no implicit flow, refresh token or userinfo call. Enforce staff assignment and MFA at the identity provider.
3. Obtain the stable sub claim for each assigned operator from the provider for this client. Map each subject to one unique, stable ShopLedger name. Reuse an existing local name only after confirming the same operator owns its history and role. Do not assign it to another person. Email and group claims do not grant access.
4. Inject configuration through the deployment secret manager. Do not commit credentials, paste tokens into tickets or use the browser test fixture in production.

| Environment variable | Value |
|---|---|
| NODE_ENV | production |
| SHOPLEDGER_ORIGIN | Public HTTPS origin without a path, for example https://billing.example.org |
| SHOPLEDGER_OIDC_ISSUER | Exact issuer URL from discovery metadata |
| SHOPLEDGER_OIDC_CLIENT_ID | Client ID assigned to this installation |
| SHOPLEDGER_OIDC_CLIENT_SECRET | Client secret from the secret manager |
| SHOPLEDGER_OIDC_CLIENT_AUTH | Optional client_secret_basic (default) or client_secret_post |
| SHOPLEDGER_OIDC_OPERATORS | JSON array of sub, name and role mappings |
| SHOPLEDGER_ADMIN_KEY | Independent export secret. Export stays disabled when absent |
| SHOPLEDGER_DIR | Private directory containing the existing shop.sqlite database |
| PORT | Internal loopback port, default 3000 |

Example operator mapping with fictional IDs

```json
[
  {"sub":"subject-001","name":"counter-operator","role":"cashier"},
  {"sub":"subject-002","name":"shift-lead","role":"manager"},
  {"sub":"subject-003","name":"accounts","role":"accountant"}
]
```

5. Run one Node process behind a trusted TLS reverse proxy on the same host. Preserve the exact public Host including any nonstandard port. Overwrite X-Forwarded-Proto with https. Reject untrusted hosts, enforce TLS, rate-limit authentication endpoints and exclude authorization headers, cookies, callback query strings, CSRF tokens and export keys from logs. Use a dedicated origin. The application sets HSTS and clears origin storage on logout.
6. Start with `npm start`. Before rollout, verify the real tenant's sign-in and MFA, direct invoice return, unlisted user denial, operator roles, session expiry, logout and account disablement against a staging copy. Test secret rotation and restart. Never run the write tests against the shop file.

## Permissions

| Action | Cashier | Manager | Accountant |
|---|---|---|---|
| View catalog, history, Khata, reports and invoices | Yes | Yes | Yes |
| Place orders and record settlements | Yes | Yes | No |
| Cancel orders | No | Yes | No |
| Export with X-Admin-Key | No | Yes | Yes |

## Session and incident behavior

A five-minute, browser-bound, one-use transaction stores state, nonce, destination and PKCE verifier on the server. Successful login rotates the opaque session cookie. Cookies use the __Host- prefix, Secure, HttpOnly, SameSite=Lax and Path=/. Only the mapped operator and a random CSRF value are kept with expiry data. Provider tokens are discarded after validation.

Sessions expire after 30 minutes idle, eight hours absolute or ID token expiry, whichever comes first. The process holds a maximum of 1,024 pending sign-ins and 4,096 sessions. Restarting clears them. Multiple workers need a shared session store supporting atomic flow consumption before scaling out.

Browser writes must include the exact public Origin, application/json and X-CSRF-Token from the authenticated /api/me response. The browser sends this automatically. Production requires an Idempotency-Key on checkout, settlement and cancellation. Generate one unique key per operation (1–128 letters, digits, underscores or hyphens). Missing or invalid keys return 400. Repeat the same URL and JSON payload with the original key after an uncertain response. A changed payload returns 409. Preview and logout are exempt. Update API clients before enabling production. Local development still accepts older clients without keys.

Browsers keep opaque fingerprints and random retry tokens in session storage. After ordinary expiry, sign back in as the same operator in the same tab to check pending receipts. Use **Retry verification** after a failed lookup. The affected action stays blocked during verification. Verify each confirmed record and select **Acknowledge saved receipt** before starting a new transaction. **Dismiss notice** hides an uncertain result and keeps its key for an unchanged retry. Explicit sign-out and revocation clear retry state. New tabs cannot recover keys from a closed tab. Signed-out API clients receive 401. A signed-out browser opening an invoice returns to that invoice after login.

POST /auth/logout ends the current ShopLedger session. The provider session can remain active, so sign out at the provider too on shared workstations. Removing an operator at the provider alone does not immediately revoke existing ShopLedger sessions. Disable users.active in the local database for immediate denial on the next request. Remove their mapping and restart to invalidate all sessions. Rotate the client secret if compromised.

## Implementation references

- [openid-client](https://github.com/panva/openid-client) handles discovery, authorization code exchange and signed token verification.
- [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) and [CSRF prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) informed the cookie and write protections.
