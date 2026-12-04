# Admin export access

ShopLedger does not currently have user accounts, login, sessions, or a general authentication system. The admin export endpoint is protected by a single shared key.

## Configure the key

Set a long, randomly generated `ADMIN_KEY` in the server process environment before starting the app. For example:

```sh
export ADMIN_KEY="$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")"
npm start
```

Keep the value in your deployment's secret store. Do not commit it to the repository or put it in a URL.

If `ADMIN_KEY` is unset or empty, `GET /api/admin/export` returns `503 Service Unavailable` and does not return the database.

## Request the export

Send the key in the `x-admin-key` request header:

```sh
curl -H "x-admin-key: $ADMIN_KEY" http://localhost:3000/api/admin/export
```

A missing or incorrect key receives `403 Forbidden`. The former `?key=` query parameter is no longer accepted. Headers can still be recorded by infrastructure, so use HTTPS when accessing the endpoint remotely and avoid logging secret headers.

This key protects only `/api/admin/export`. Other API routes are not authenticated by this change; deploy the application behind appropriate network access controls.
