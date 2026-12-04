# ShopLedger

ShopLedger is a small Express app for a neighborhood retail and wholesale shop. It combines point-of-sale billing, stock checks, customer Khata balances, printable invoices, and GST reconciliation in a browser interface.

## Features

- Create orders for walk-in and registered customers.
- Calculate coupons, GST, and totals from server-side pricing rules.
- Check sellable inventory before committing an order.
- Track order history and cancel orders with a manager key.
- Record customer Khata settlements and apply credit-limit checks to Khata orders.
- View sales, inventory, and GST reconciliation reports.
- Print order invoices.
- Protect API access with shared staff and manager keys.

The app serves its browser UI from `public/` and stores application data in `data/db.json`.

## Requirements

- Node.js and npm

## Run locally

Install dependencies:

```sh
npm install
```

Set both API keys in the shell, then start the server:

```sh
export API_KEY="$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")"
export ADMIN_KEY="$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")"
npm start
```

Open [http://localhost:3000](http://localhost:3000). The POS asks for the staff key when it first calls the API, and asks for the manager key when you perform a manager-only action. Keys stay in browser memory and are cleared when you reload the page.

The server uses `PORT` when set; otherwise it listens on port `3000`.

## Authentication and permissions

ShopLedger uses shared keys, not individual accounts or sessions:

- `API_KEY` allows staff access to API reads and ordinary order creation.
- `ADMIN_KEY` allows manager-only operations and also grants general API access.

The keys must be set in the server environment. If both are missing, API requests return `503`. Missing or invalid API credentials return `401`; a staff key used for a manager-only operation returns `403`.

All `/api` routes require a valid key. The printable invoice route, `GET /orders/:id/invoice`, also requires the `x-api-key` header. Static files for the POS are public; business data comes from the protected API.

| Permission | Operations |
| --- | --- |
| Staff or manager | Read products, coupons, orders, customers and reports; preview prices; create non-Khata orders; view invoices |
| Manager only | Create Khata orders, cancel orders, record customer settlements, export the database |

See [API authentication](docs/authentication.md) for the route-level details and [operations](docs/operations.md) for deployment and backup guidance.

## API overview

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/products` | List and search products |
| `GET` | `/api/coupons` | List active coupons |
| `GET` | `/api/orders` | List orders |
| `GET` | `/api/orders/:id` | Read one order |
| `POST` | `/api/orders` | Create an order; Khata billing is manager-only |
| `POST` | `/api/orders/:id/cancel` | Cancel an order (manager) |
| `GET` | `/api/customers` | List customers and recent settlements |
| `POST` | `/api/customers/:id/settle` | Record a settlement (manager) |
| `GET` | `/api/reports/dashboard` | Read shop summary and recent audit events |
| `GET` | `/api/reports/gst-reconciliation` | Compare order and invoice GST totals |
| `POST` | `/api/pricing/preview` | Preview cart totals |
| `GET` | `/api/admin/export` | Export the database (manager) |
| `GET` | `/orders/:id/invoice` | Render a printable invoice |

API JSON request bodies are limited to 100 KB. Order and settlement inputs are validated before data is changed.

## Data and backups

The application reads and writes `data/db.json`. Each write replaces the database atomically and saves the previous valid file as `data/db.json.bak`. This local backup keeps a failed write from destroying the prior database; it does not replace regular backups stored outside the application host.

For container or ephemeral hosting, mount `data/` on persistent storage. The app does not upload backups or rotate them. See [operations](docs/operations.md) for backup and restore instructions.

## Tests

Run the authorization and request-validation checks with:

```sh
npm test
```

## Security notes

The shared-key model is intended for a small, trusted installation. Staff keys allow access to shop data and non-Khata order creation; manager keys allow all actions. Use long random values, keep them in a deployment secret store, serve the app over HTTPS when accessed remotely, and avoid logging `x-api-key` or `x-admin-key` headers.

This is not a multi-user identity system. Use a fuller authentication solution if staff need individual accounts, audit attribution, or per-user key revocation.
