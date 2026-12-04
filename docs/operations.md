# Operations

## Configuration

Set `API_KEY` and `ADMIN_KEY` as described in [authentication](authentication.md). Keep them in the hosting provider's secret store and serve the app over HTTPS. The browser UI prompts for keys during use; keys are held in memory and are cleared when the page is reloaded.

The service listens on `PORT` (default `3000`). Request JSON bodies are limited to 100 KB. Run `npm test` before deployment to check API authorization and request validation.

## Database and backups

The app stores its database in `data/db.json`. Each successful write now replaces that file atomically and keeps the previous valid database at `data/db.json.bak`. Back up both files to storage outside the application host on a regular schedule; the local backup only protects against an interrupted write and is not a substitute for off-host backups.

To restore the previous local copy, stop the application, verify that `data/db.json.bak` contains valid JSON, copy it over `data/db.json`, then restart the service. Keep a separate copy of the current file before restoring.

For container or ephemeral deployments, mount `data/` on persistent storage. The code does not upload or rotate backups automatically.
