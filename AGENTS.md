# ShopLedger

## Stack and commands
Node.js, CommonJS, Express, body-parser, static HTML/CSS/JavaScript and a JSON file store.
Install the declared packages with npm install. Start with npm start. Run tests with node --test.

## Module map
- server.js serves public/, mounts the routers and renders printable invoices.
- config.js defines shop details, port, tax slabs, coupon and inventory settings.
- routes/products.js serves the catalogue and active coupons.
- routes/orders.js lists, creates, retrieves and cancels orders.
- routes/customers.js lists credit accounts and posts settlements.
- routes/reports.js serves reports and pricing previews.
- lib/inventory.js checks sellable units, reserves and releases stock, and summarizes inventory.
- lib/orders.js adds, finds, lists and cancels orders.
- lib/dates.js formats dates and generates date keys.
- lib/coupons.js normalizes and validates coupon codes and calculates discounts.
- lib/pricing.js calculates cart subtotals and checkout totals.
- lib/tax.js resolves GST slabs and computes tax.
- lib/ledger.js manages customer credit charges, reversals and settlements.
- lib/reports.js calculates dashboard and GST reconciliation figures.
- lib/invoice.js computes invoice figures and renders printable invoices.
- lib/store.js loads and writes data/db.json and appends audit events.

## Working rules
1. Write characterization tests before changing behaviour.
2. Change only the modules covered by the ticket.
3. Tests use in-memory data and never read or write data/db.json.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket
Sell the last available unit and restore physical stock exactly once on cancellation.
Allowed production files are lib/inventory.js and the cancel function in lib/orders.js.
