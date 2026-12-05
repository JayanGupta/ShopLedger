# ShopLedger architecture

## Overview

[System architecture](architecture.svg) maps the browser UI, Express server, API routers, application modules, configuration, and JSON data store.

## Focused diagrams

- [Invoice, tax, and GST flow](tickets/invoice-tax.svg) — checkout totals, HSN tax rates, printable invoices, and GST reconciliation.
- [Order history and Khata flow](tickets/order-history-khata.svg) — order queries and date filters, customer balances, credit charges, and settlements.
- [Inventory and cancellation flow](tickets/inventory-cancellation.svg) — product stock views, order placement, inventory operations, and cancellation path.

These diagrams describe code structure and data flow. They do not show deployment infrastructure.