# Repository Guidelines

## Project Structure & Module Organization

This is a small Node.js/Express point-of-sale app. The entry point is `server.js`; shop, tax, inventory, and coupon settings are in `config.js`. HTTP handlers live in `routes/`, with business logic split across `lib/` (pricing, tax, coupons, orders, inventory, Khata ledger, storage, reports, dates, and invoices). The browser app and assets are in `public/` (`index.html`, `js/app.js`, `css/style.css`). Runtime records are stored in `data/db.json`; architecture documentation is in `docs/`. There is no test directory in the repository.

## Build, Test, and Development Commands

Install dependencies with `npm install`. Run locally with `npm start` (starts `node server.js`; default port is 3000, configurable with `PORT`). The `npm test` script currently only prints “Error: no test specified” and exits unsuccessfully; it is not a test suite. No build, lint, or formatting command is configured.

## Coding Style & Naming Conventions

Follow the existing CommonJS JavaScript style: two-space indentation, single-quoted strings, semicolons, and `var` declarations. Use lower camel case for functions and variables, and descriptive filenames matching the existing module naming. Keep route handlers thin where practical; put reusable business rules in `lib/`. Preserve existing response shapes and round monetary calculations to two decimal places.

## Testing Guidelines

No test framework or coverage requirement is configured. For changes, add focused tests if introducing a test framework is part of the work, and document how to run them. Before submitting changes, manually verify affected API and browser flows; for pricing changes, check coupon limits, HSN GST slabs, and invoice reconciliation.

## Commit & Pull Request Guidelines

Recent Git history uses short, lowercase, descriptive summaries (for example, “customer khata credit ledger and order cancellation”). Follow that style and keep each commit focused. Pull requests should explain the behavior changed, list relevant manual or automated checks, and include screenshots for visible UI changes. Call out changes to `data/db.json`, tax rules, or stored order formats explicitly.

## Security & Configuration

Do not commit credentials or private customer data. The app stores operational data in `data/db.json`; protect and back up that file appropriately. Treat request data as untrusted, and review access to administrative routes and configuration secrets before deployment.
