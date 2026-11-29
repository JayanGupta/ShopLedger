# Repository Guidelines

## Project Structure

- **server.js** creates the Express app and mounts API routers from **routes/**.
- **routes/** contains product, order, customer, and report endpoints; keep request handling and response codes here.
- **lib/** contains business rules for inventory, orders, pricing, tax, coupons, Khata, reports, dates, invoices, and JSON persistence.
- **public/** contains the browser UI (**index.html**, **js/app.js**, and **css/style.css**).
- **data/db.json** is the local application store. **docs/architecture.svg** maps the request and module flow. No test directory is currently present.

## Build, Test, and Development

- **npm ci** installs the versions recorded in **package-lock.json**.
- **npm start** runs **node server.js**; the app listens on **PORT** or port **3000**.
- There is no build or lint script. **npm test** is a placeholder that exits with an error; no test framework is configured.

## Coding Style

Follow the existing CommonJS style: **require()** imports, **module.exports** exports, two-space indentation, single-quoted strings, and semicolons. Use **camelCase** for functions and variables; keep module filenames lowercase (for example, **lib/inventory.js**). No formatter or linter is configured, so match nearby code.

## Testing

There are no automated tests today. When adding tests, use Node’s built-in test runner and place files under **test/** with names such as **inventory.test.js**. Cover stock checks and cancellation, GST and coupon totals, and Khata updates when changing those paths. Do not treat the current **npm test** script as a working test command.

## Commits and Pull Requests

Recent commits use short, lowercase, descriptive subjects, such as “invoice page for accountant” and “support hsn gst slabs and coupon maxDiscount caps.” Follow that style and summarize one change per commit. PRs should explain the reason and behavior change, link a related issue when available, report checks performed, and include screenshots for UI changes.

## Architecture and Data Safety

Keep business rules in **lib/** and persistence in **lib/store.js**; routes should coordinate those modules. Before changing inventory or invoices, trace the order flow and check both **lib/orders.js** and **lib/inventory.js**: order lines store **id**, while **inventory.release()** looks for **productId**. Invoice GST calculation is separate from the pricing tax path, so verify both when changing tax behavior. **config.js** contains shop settings and an admin key; do not add production secrets there. Avoid committing real customer data to **data/db.json**.
