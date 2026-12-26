# ShopLedger

## Architecture
- Node.js and Express app. `server.js` mounts `routes/` under `/api`, serves `public/`, and provides the printable invoice route.
- `lib/` contains pricing, tax, coupons, inventory, orders, ledger, invoices, reports, dates, and JSON persistence. `config.js` holds shop and business settings.
- `public/` contains the HTML, browser JavaScript, and CSS. `lib/store.js` reads and writes `data/db.json`.

## Checks
- `npm test` currently exits with an error because no test suite is configured.
- For syntax checks without starting the app, run `Get-ChildItem -Path server.js,config.js,lib,routes,public/js -Recurse -Filter *.js | ForEach-Object { node --check $_.FullName; if ($LASTEXITCODE -ne 0) { throw "Syntax check failed: $($_.FullName)" } }` in PowerShell.

## Workflow
- Keep changes scoped to the requested task. Follow existing CommonJS and formatting conventions.
- Protect `data/db.json` and `package-lock.json` from edits. Avoid running code paths that write to the database.
- Do not install dependencies or start servers unless explicitly requested.
- Review the changed files and report checks run and any limitations.
