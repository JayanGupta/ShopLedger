# Ticket 1 — GST invoice reconciliation

## Issue

Printable invoices could show a different GST breakdown and total from the amount recorded at checkout. The original eight-order dataset had seven mismatches, totaling ₹612.01 in absolute invoice-total differences. Order #1008 already matched.

## Root causes

- The invoice calculated GST independently on undiscounted line values, using an explicit rate or the default 18% instead of resolving the HSN slab.
- Percentage coupons were calculated on subtotal plus GST. Invoice calculation also bypassed coupon eligibility and caps.
- Checkout applied the discount before tax and resolved rates through the shared pricing and tax helpers.

## Fix and files changed

- `lib/invoice.js` now calls `pricing.computeTotals()` and maps its line rates, gross amounts and tax amounts to the invoice rows. The invoice uses checkout's subtotal, discount, GST split and total.
- `test/invoice.test.js` adds in-memory coverage for mixed slabs, SAVE10, its cap and an 18% no-coupon case. A regression test compares capped-coupon invoice figures and line taxes with checkout.
- `docs/ticket-1-gst.md` records this review.

## Original order verification

The figures below are in rupees. Expected figures are the stored checkout values in the original ZIP dataset. Before figures were calculated using the old invoice logic. After figures were calculated using the updated invoice logic. Rates are resolved from the order lines' HSN values and configuration. Order #1007 was pending.

| Order | GST rates | Expected GST | Before GST | After GST | Expected total | Before total | After total | Before total difference | After total difference |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| #1001 | 18%, 5% | 66.90 | 109.80 | 66.90 | 676.90 | 719.80 | 676.90 | +42.90 | 0.00 |
| #1002 | 5%, 5% | 45.90 | 183.60 | 45.90 | 963.90 | 1083.24 | 963.90 | +119.34 | 0.00 |
| #1003 | 12%, 18% | 49.35 | 72.00 | 49.35 | 399.35 | 422.00 | 399.35 | +22.65 | 0.00 |
| #1004 | 5% | 104.50 | 403.20 | 104.50 | 2194.50 | 2378.88 | 2194.50 | +184.38 | 0.00 |
| #1005 | 5%, 18% | 91.96 | 180.00 | 91.96 | 1041.96 | 1130.00 | 1041.96 | +88.04 | 0.00 |
| #1006 | 12%, 18% | 155.61 | 217.80 | 155.61 | 1305.11 | 1356.41 | 1305.11 | +51.30 | 0.00 |
| #1007 | 12%, 5% | 127.00 | 230.40 | 127.00 | 1407.00 | 1510.40 | 1407.00 | +103.40 | 0.00 |
| #1008 | 18%, 18% | 90.00 | 90.00 | 90.00 | 590.00 | 590.00 | 590.00 | 0.00 | 0.00 |

All eight updated invoice totals and GST amounts matched the stored values. Mismatches fell from 7 of 8 to 0 of 8, and the total absolute difference fell from ₹612.01 to ₹0.00. For #1001, the chai HSN `0902` resolves to 18% and the dal HSN `0713` to 5%. Neither line has an explicit `gstRate`.

## Test execution

### Earlier isolated integration run

A temporary copy used synthetic products and its own JSON database. Ten new orders covered 5%, 12%, 18%, mixed slabs, no coupon, SAVE10 below and at the cap, FLAT50, WELCOME including its cap, and an unknown HSN fallback. Checkout responses, invoice totals, line GST and printed totals matched the expected figures.

Three invalid coupon requests were rejected without database writes. The GST Audit reported zero mismatches across the ten new orders. The Node test runner reported 15 passes and zero failures, including the parent test and audit check. The temporary copy was removed afterward.

### After transfer to the Git clone

Ran `node --test` from the actual repository on branch `fix/ticket-1-gst`. The runner reported 5 tests, 5 passes and 0 failures. These are the five tests in `test/invoice.test.js`; the earlier isolated HTTP integration checks were not rerun in the clone.

## Known limitations

- Recalculation uses current GST and coupon configuration. Historical invoices can change if that configuration changes; the order does not preserve a full pricing snapshot.
- Checkout's independently rounded line discounts can leave a one-paise difference between summed line net values and the overall total. Invoice totals follow checkout's existing calculation.
- Order creation omits explicit product `gstRate` overrides. HSN-based rates work for the verified orders.
- Invoice rows display gross values and discounted GST without a separate per-line discount or taxable value.

The original clone's existing database changes were preserved during transfer. No database records were edited for this documentation.

