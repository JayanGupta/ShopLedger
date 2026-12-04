# API authentication

ShopLedger uses two shared environment keys. It does not provide individual user accounts or login sessions.

- `API_KEY` authorizes staff access to the API.
- `ADMIN_KEY` authorizes manager-only actions and also grants staff API access.

Set both to long random values in the deployment secret store. Do not commit them or place them in URLs. For local development:

```sh
export API_KEY="$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")"
export ADMIN_KEY="$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")"
npm start
```

The browser POS prompts for `API_KEY` at runtime and keeps it in memory. It asks for `ADMIN_KEY` only when a manager action needs it. The keys are not stored in browser storage. Use HTTPS for remote access and configure proxies not to log these request headers.

If both keys are unset, API requests return `503 Service Unavailable`. Requests without a valid key return `401 Unauthorized`. Staff keys cannot perform manager-only actions, which return `403 Forbidden`.

## Access by action

| Access level | Routes |
| --- | --- |
| Staff or manager | Products, coupons, orders read/create, customers read, reports, pricing preview, printable invoices |
| Manager only | Order cancellation, Khata order billing, customer settlements, database export |
| Public | Static POS files |

The printable invoice route is `GET /orders/:id/invoice` and requires the `x-api-key` header. The export route is `GET /api/admin/export`; it requires `x-admin-key`, which also satisfies API authentication. The old `?key=` query parameter is not supported.

These shared keys are intended for a small, trusted installation. Anyone who knows the staff key can read data and create non-Khata orders. Anyone who knows the admin key can perform all actions. Rotate keys through the deployment secret store if access changes.