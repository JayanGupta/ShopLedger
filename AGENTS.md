# AGENTS.md

ShopLedger is a Node/Express billing app with a JSON store.

## Commands

- npm install
- npm start
- npm test (Node 22 or newer)

## Structure

- lib/pricing.js calculates checkout totals and per-line GST.
- lib/invoice.js renders calculated invoice figures.
- lib/inventory.js handles physical stock and reservations.
- lib/ledger.js handles Khata charges and settlements.
- lib/orders.js and lib/dates.js manage order history.
- routes/ contains HTTP handlers.

## Data safety

Do not edit, reset or reformat data/db.json. It contains customer records.
Use synthetic in-memory data for tests. Never commit customer details or the
administrative key. Run write-path API checks only on a temporary copy.

## Billing rules

Apply coupon discounts before per-line GST. Use existing coupon and HSN
lookup functions. Recalculate invoice figures from line items and coupon.
Keep wholesale reservations separate from physical stock.

## Changes

Use CommonJS, two spaces and single quotes. Add regression tests for each fix.
Run npm test and compare GST reconciliation before and after billing changes.
Do not add dependencies or alter configured rates and coupon terms.
