# Repository Guidelines

## Project Structure

- `server.js` configures Express, serves `public/`, mounts the API under `/api`, and renders printable invoice pages.
- `routes/` contains HTTP handlers for products, orders, customers, and reports. Put business rules in the corresponding `lib/` modules and keep HTTP status codes and responses in the routers.
- `public/index.html`, `public/js/app.js`, and `public/css/style.css` make up the browser UI. See [the architecture diagram](docs/architecture.svg) for the checkout flow.
- `config.js` holds shop, GST, coupon, and inventory settings. `lib/store.js` reads and rewrites `data/db.json`, which holds products, orders, customer accounts, and audit records.

## Local Development

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs `node server.js`. Open `http://localhost:3000` locally or set `PORT` to use another port.
- There is no build step. `npm test` is a placeholder that exits with an error.

## Coding Style

Use two-space indentation, semicolons, and single quotes in JavaScript. Follow the existing CommonJS style with `require()`, `exports`, and `module.exports`. Use camelCase for functions and variables and lowercase module filenames such as `inventory.js`. The repository has no configured linter or formatter.

## Verification

There is no test suite, naming convention for tests, or coverage threshold. Use disposable data when exercising write endpoints because order placement, cancellation, and settlements rewrite `data/db.json`. For checkout changes, verify exact-stock and duplicate-line behavior, stock after cancellation, and Khata balances where applicable. For pricing changes, compare the cart preview, saved order, and printable invoice. Record expected and observed results in the pull request.

## Commits and Pull Requests

Git history uses short, lowercase, descriptive subjects without type prefixes. Follow examples such as `invoice page for accountant`. In pull requests, describe the behavior change and verification performed, link the related issue if one exists, and include screenshots for visible UI or invoice changes. Call out any effects on existing JSON records and keep local test data out of the diff.
