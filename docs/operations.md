# Single-host production runbook

## Before taking traffic

Run `npm run preflight` with the intended production environment. Exit code 1 means a local prerequisite failed. The check validates mode, port, OIDC configuration, absence of legacy Basic accounts, the data location, reconciliation, recent snapshot recovery and availability of at least one mapped operator. An operator missing from the users table is eligible for first login. No operators are created by this check. A temporary restore directory is created and removed under SHOPLEDGER_DIR. A workstation using development defaults is expected to fail.

Use an absolute SHOPLEDGER_DIR outside public. Production checks the resolved locations of the directory, database and backup directory. Verify account permissions separately. The schema probe checks object names and the version marker. It does not compare every SQL definition. A successful offline check does not verify TLS, credentials, provider access, MFA, alert delivery or the backup's shop identity.

Keep the application and SQLite WAL on one host. Use a dedicated OS account and private local storage. Confirm the live directory, checkout concurrency, acceptable data loss and recovery time with the owner. Block release if the existing Git history containing shop data has not been addressed. Keep real records out of CI.

Production requires SHOPLEDGER_DIR containing a prepared v2 shop.sqlite, even if shop.json is present. Follow [the authentication guide](authentication.md) and verify TLS, proxy headers, provider MFA, role restrictions and session revocation in staging. The proxy must enforce request limits, protect login endpoints and exclude sensitive query strings, headers and bodies from logs.

### Upgrading from the original JSON app

1. Before pulling the update, stop writers and copy data/db.json to a private location outside Git. The original tracked path is removed by this upgrade. Keep an independent verified backup. Never restore an old Git revision as a substitute for the latest shop data.
2. Point SHOPLEDGER_DIR at a new private staging directory outside public. Run `npm run import:json -- "/private/path/db.json"` with the preserved file. Existing runtime/shop.json exports can be supplied the same way. The importer verifies a byte-for-byte backup, prepares SQLite in isolation, reconciles it and refuses to replace existing SQLite files. Keep writers stopped until verification is complete.
3. Run `node scripts/maintenance.js --backup` and verify the results. Existing v2 installations do not need another import. For a legacy SQLite v0 installation, rehearse the upgrade on a verified SQLite copy using the [SL-16 migration procedure](issues.md).
4. Use `npm run dev` for a prepared development database. Fresh checkouts can explicitly start a separate sample database with `npm run demo` in runtime/demo. Normal startup refuses to create a demo shop.

Compare the staged counts, balances, stock, reservations, next IDs and invoices to the authoritative source before cutover. Run verify-migration.js for a legacy SQLite source. Retain the verified old snapshot. Never replace a database under a running process or mix WAL files. After any new writes, freeze traffic and reconcile every transaction before reverting.

## Backup and reconciliation

From the application root with the correct SHOPLEDGER_DIR, run `node scripts/maintenance.js --backup` to create a verified snapshot and rehearse recovery. Run `node scripts/maintenance.js` to check the live database and restore the latest snapshot into an isolated scratch directory. Both commands exit nonzero on errors. No repair is attempted. The age check uses the timestamp in the filename, not the file modification time.

Example single-host cron schedule, pending owner approval. Use absolute deployment paths and ensure the service account has node on PATH. Set NODE_ENV=production and SHOPLEDGER_DIR in the job environment. On Windows use the same commands in Task Scheduler. Prevent overlapping runs.

```cron
15 2 * * * cd /opt/shopledger && node scripts/maintenance.js --backup
45 * * * * cd /opt/shopledger && node scripts/maintenance.js
```

Default maximum age is 26 hours. Set SHOPLEDGER_BACKUP_MAX_HOURS to match the approved recovery objective. Monitor job failures, missed runs, disk capacity and restoreMs. Copy verified snapshots to encrypted off-host storage and rehearse recovery there. No files are automatically rotated. Investigate partial files before removal. If reconciliation fails, pause writes, preserve the affected database and logs, and investigate with the accountant. Do not overwrite discrepancies.

## Monitoring

For a finite log window in PowerShell, run `Get-Content -LiteralPath .\window.jsonl | node scripts/monitor.js`. On Unix use `node scripts/monitor.js < window.jsonl`. Capture both stdout and stderr of maintenance jobs. The summary excludes actor names and raw lines. It exits 1 for no usable events, failed maintenance, database contention or server errors. Rejections from stock and credit rules are counted separately. Check missing scheduled runs independently. Use bounded windows because latency samples are sorted in memory.

For Windows Task Scheduler use the full path to node.exe, the application directory as the working directory and the service account's production environment. Use arguments `scripts/maintenance.js --backup` for the daily job and `scripts/maintenance.js` for the hourly check. Capture the process exit code before processing logs. The local rehearsal does not register these jobs.

Production emits JSON request events on stdout. Set SHOPLEDGER_LOG=1 for local measurements. Group by method, route and outcome. Track p95 durationMs for checkout and dashboard, SQLite writer acquisition lockMs, database_busy, failed writes, stock_conflict and credit_rejected. Correlate X-Request-Id with audit_events.request_id. A replay has a new HTTP request ID and keeps the original audit event. Restrict log access and retention because events identify operators. Never log raw URLs or request bodies.

Configure alert routing, thresholds based on shop traffic, backup retention and external restore tests before launch. A green CI run alone does not authorize production rollout.
