# Repository Guidelines

## Project structure

ShopLedger handles point-of-sale orders, Khata credit accounts, and GST invoices. Start with `docs/architecture.svg` for the order flow. `server.js` serves the browser UI from `public/`, mounts the four routers in `routes/` under `/api`, and serves printable invoices at `/orders/:id/invoice`.

Keep HTTP request parsing and responses in the routers. Put stock, pricing, tax, and ledger rules in the corresponding `lib/` modules. Use `lib/store.js` to read and write `data/db.json`. Shop settings, coupon definitions, and GST slabs live in `config.js`.

## Local development

- Run `npm install` from the repository root to install Express and the JSON body parser.
- Run `npm start` to launch the server, then open `http://localhost:3000`. Set `PORT` to use another port.
- Edit `public/index.html`, `public/js/app.js`, or `public/css/style.css` directly for UI changes. The server serves these files without a build step.

## Coding style

Follow the surrounding JavaScript: use two-space indentation, single quotes, semicolons, and CommonJS modules. Use lowercase filenames and camelCase function names such as `getSellableStock`. The repository has no configured formatter or linter.

## Testing and data

`npm test` runs a placeholder that exits with status 1. There is no automated suite, test filename convention, or coverage threshold.

Use a disposable checkout for manual order and settlement checks because these actions rewrite the tracked JSON file. For inventory changes, record a product’s `stock` and `reserved` before placement, after placement, and after cancellation. Saved order lines identify the product by `id` and the quantity by `qty`. For invoice changes, compare the printed total with the saved order total in the GST reconciliation view.

## Commits and pull requests

Use a short, descriptive lowercase commit subject, following examples such as `invoice page for accountant`. In the pull request, explain the behavior change, link the ticket if available, and describe the checks performed. Include before-and-after stock or ledger figures for accounting changes and a screenshot for visible UI changes. Exclude incidental edits to `data/db.json`.
