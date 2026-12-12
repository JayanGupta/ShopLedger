# Ticket 1 — GST invoice reconciliation

GST Audit flagged seven of eight saved orders because the printable invoice recalculated pricing separately from checkout. It applied coupons to the GST-inclusive amount, ignored coupon caps, and fell back to 18% GST on saved items that provided an HSN code without an explicit tax rate.

`lib/invoice.js` now uses the checkout pricing calculation in `lib/pricing.js`. The shared calculation applies the coupon to the pre-tax subtotal, enforces coupon limits, allocates the discount across items, and calculates GST on each discounted line using the existing tax rules. The audit still compares the calculated invoice figures with the stored ledger figures.

The running GST Audit reported **0 mismatches across 8 orders**. All eight printable invoices returned HTTP 200 and displayed the ledger GST and invoice total. Orders with discounts also displayed the ledger discount.

| Order | Invoice GST rates | Discount | GST | Invoice total |
| --- | --- | ---: | ---: | ---: |
| #1001 | 18%, 5% | ₹0.00 | ₹66.90 | ₹676.90 |
| rgba(13, 13, 13, 0.39) | 5% | ₹102.00 | ₹45.90 | ₹963.90 |
| rgba(3, 3, 3, 0.27) | 5% | ₹150.00 | ₹104.50 | ₹2,194.50 |
| #1007 | 12%, 5% | ₹0.00 | ₹127.00 | ₹1,407.00 |
| #1008 | 18% | ₹0.00 | ₹90.00 | ₹590.00 |
