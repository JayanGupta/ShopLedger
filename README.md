# ShopLedger

Internal retail & wholesale POS, inventory, GST billing, and customer *khata* (credit) ledger for **Corner Shop Kirana & Wholesale** (`v0.8.4`).

## Features

- **New Order (POS)**: Product catalog with SKU/HSN/category search, wholesale reservation-aware sellable stock display, live cart preview, coupon validation, and Cash / UPI / Khata billing.
- **Order History & Printable Tax Invoices**: Filterable register (`status`, `search`, date range `from` / `to`), order cancellation, and printable HTML GST tax invoices at `/orders/:id/invoice`.
- **Customer Khata (Credit Ledger)**: Retail & wholesale credit limits, cumulative billing/settlement tracking, and Cash / UPI / NEFT settlement recording.
- **Inventory & GST Audit**: Warehouse physical vs. reserved vs. sellable stock matrix and automated reconciliation between stored Order Ledger totals (`lib/pricing.js`) and Accountant Invoice calculations (`lib/invoice.js`).

## Getting Started

```bash
npm install
npm start
```

The server listens on `http://localhost:3000` (or `process.env.PORT`).

### Running Tests

```bash
node --test
```

> Note: `package.json` `"test"` script is still a placeholder; run `node --test` directly to execute the test suite in `test/`.

## Project Structure

```text
├── config.js                          # Shop details, HSN GST slabs, coupon rules, adminKey
├── server.js                          # Express app, static assets, /api mounts, /orders/:id/invoice
├── data/
│   └── db.json                        # File-backed JSON store (products, customers, orders, settlements, auditLog)
├── docs/
│   ├── architecture.svg               # Overall ShopLedger application & order flow architecture
│   └── ticket-1-gst-invoice-architecture.svg  # Ticket 1 GST & coupon invoice reconciliation architecture
├── lib/
│   ├── coupons.js                     # Coupon normalization, minOrder/maxDiscount validation & calculation
│   ├── dates.js                       # DD/MM/YYYY and YYYY-MM-DD normalization helpers
│   ├── inventory.js                   # Stock lookup, sellable stock, reserve & release helpers
│   ├── invoice.js                     # Printable GST invoice computation & HTML renderer
│   ├── ledger.js                      # Khata billing, debit reversal, and settlement recording
│   ├── orders.js                      # Order creation, lookup, cancellation, and filtered listing
│   ├── pricing.js                     # Authoritative subtotal, coupon apportionment & HSN GST calculation
│   ├── reports.js                     # Dashboard KPIs and Invoice vs. Ledger GST reconciliation
│   ├── store.js                       # Synchronous JSON store read/write and audit log append
│   └── tax.js                         # HSN slab lookup (5%, 12%, 18%) and CGST/SGST split
├── public/
│   ├── index.html                     # 4-tab ERP UI
│   ├── css/style.css                  # Dashboard & POS styles
│   └── js/app.js                      # Client-side XHR state & DOM rendering
├── routes/
│   ├── customers.js                   # GET /api/customers, POST /api/customers/:id/settle
│   ├── orders.js                      # GET /api/orders, GET /api/orders/:id, POST /api/orders, POST /api/orders/:id/cancel
│   ├── products.js                    # GET /api/products, GET /api/coupons
│   └── reports.js                     # GET /api/reports/dashboard, GET /api/reports/gst-reconciliation, POST /api/pricing/preview, GET /api/admin/export
└── test/
    ├── orders-ledger.test.js          # Date, order listing, and khata settlement tests
    └── invoice-reconciliation.test.js # Ticket 1 GST & coupon invoice reconciliation tests
```

## Architecture

### System Architecture

![ShopLedger Application Architecture](docs/architecture.svg)

### Ticket 1 Architecture — GST & Coupon Invoice Reconciliation (`lib/invoice.js`)

**Problem**: `lib/invoice.js` (`computeInvoiceFigures`) previously duplicated pricing logic using outdated pre-HSN rules—falling back to `18%` default GST instead of item HSN slabs (`5%`, `12%`, `18%`), applying percentage coupons on post-tax `(subtotal + tax)` instead of pre-tax subtotal, and ignoring `minOrder` / `maxDiscount` caps (e.g., `SAVE10` `₹150` cap). That caused **7 of 8** orders in `data/db.json` (`#1001`–`#1007`) to fail GST audit (`Δ ₹612.01`).

**Fix**: `lib/invoice.js` now delegates figure computation to `pricing.computeTotals(items, order.coupon)` so both checkout (`routes/orders.js`) and printable invoices (`GET /orders/:id/invoice` & `lib/reports.js`) share a single source of truth.

![Ticket 1 GST & Invoice Reconciliation Architecture](docs/ticket-1-gst-invoice-architecture.svg)

```mermaid
flowchart LR
  O["Order Data<br/>(items with HSN + coupon)"] --> P["lib/pricing.js<br/>computeTotals()"]
  P --> C["lib/coupons.js<br/>minOrder · maxDiscount · flat/%"]
  P --> T["lib/tax.js<br/>HSN slabs (5% / 12% / 18%) + CGST/SGST"]
  P -->|"Checkout: POST /api/orders"| DB[("data/db.json<br/>stored ledger totals")]
  P -->|"Invoice: lib/invoice.js"| INV["computeInvoiceFigures() &amp; render()<br/>GET /orders/:id/invoice"]
  DB --> R["lib/reports.js<br/>getGstReconciliation()"]
  INV --> R
  R -->|"8/8 matched · Δ ₹0.00"| UI["Audit Tab &amp; Topbar Pill"]
```
