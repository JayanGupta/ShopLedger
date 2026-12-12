# ShopLedger high-priority review fixes

## Local sign-in

From the project directory, run `npm install`, `npm run setup-auth`, and `npm start`. ShopLedger listens on `127.0.0.1`. Open `http://127.0.0.1:3000` and enter `operator` for regular shop work or `admin` for access to the full ledger export. Each password is stored under its account name in the local `data/.shopledger-auth.json` file. The setup command preserves existing credentials. Keep the file private.

All pages and API routes require sign-in. The full export at `/api/admin/export` requires the admin account. Customer and ledger text displayed in the browser is escaped.

## Settlement API

Send an `Idempotency-Key` header with each settlement. Generate a new key for a new payment and reuse it if the same payment needs to be retried. The first submission returns HTTP 201. A matching retry returns HTTP 200 with the existing settlement. Reusing the key with different payment details returns HTTP 409. The browser manages the key and disables the settlement button while a request is pending.

## Invoice history

Checkout saves the invoice's line-level GST and totals with each order. Before upgrading an existing installation, back up `data/db.json`. On startup, ShopLedger snapshots earlier orders after comparing their calculated subtotal, discount, GST, and total with the saved ledger. If any figures differ, startup reports the affected order and preserves the ledger.
