# ShopLedger

A single-store point of sale with GST invoices, customer credit (Khata), stock tracking and reconciliation. See the [architecture diagram](docs/architecture.svg).

## Run locally

Use Node.js 22 or newer. In PowerShell, run the following from the project root to work with a fresh copy of the sample data.

```powershell
npm ci
npm test
$env:SHOPLEDGER_DB = Join-Path $env:TEMP ("shopledger-" + [guid]::NewGuid() + ".json")
Copy-Item data/db.json $env:SHOPLEDGER_DB
npm start
```

Open http://127.0.0.1:3000. Stop with Ctrl+C. Keep the same database path to resume that session. Without the override, writes go to `data/db.json`.

## Operating limits

- Run one process per database. Saves replace the JSON file atomically. There is no cross-process locking. Back up your file before switching versions.
- The server defaults to loopback. Configure `PORT` and `HOST` if needed. Ordinary POS endpoints have no user authentication. Keep this workshop app on a trusted machine.
- Database export is disabled unless `SHOPLEDGER_ADMIN_KEY` is set. Send it as a bearer token in the Authorization header to `GET /api/admin/export`. Query keys are no longer accepted.
- New orders save their checkout line calculations. Older records without lines still use current coupon and tax rules for reprints. Existing records are not migrated.

## Checks

Run `npm test` for invoice, order history, settlement, inventory and API coverage. The HTTP suite uses a disposable database and an ephemeral loopback port. No separate frontend build is required.
