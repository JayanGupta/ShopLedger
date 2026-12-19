# Ticket 1: Invoice and GST reconciliation

## Root causes

`lib/invoice.js` had a second calculation path. It defaulted missing line GST rates to 18% instead of resolving HSN slabs, calculated GST before coupon discounts, and applied coupon percentages to subtotal plus tax without checkout thresholds or caps. Its rounding also differed from checkout's per-line rounding.

The #1001 threshold test initially expected no SAVE10 discount. That expectation was incorrect: its ₹610 subtotal meets the ₹500 minimum, so checkout correctly applies ₹61 (10%, below the ₹150 cap).

## Before and after

Before the fix, invoice GST mismatched on orders #1001–#1007; #1008 matched. Example: #1002 invoice total/GST were ₹1,083.24/₹183.60 against ledger ₹963.90/₹45.90. #1004 invoice discount was ₹264.32 instead of the ₹150 cap.

After the fix, invoice figures reuse `pricing.computeTotals`; the existing `computeInvoiceFigures` output fields and rendered row shape remain intact. All eight seeded orders match ledger subtotal, discount, GST, and total. #1002 is ₹963.90 total and ₹45.90 GST; #1004 discount is ₹150; #1008 remains ₹590 total and ₹90 GST. Reconciliation reports zero mismatches.

## Test evidence

`npm test` runs `node --test --test-isolation=none` to avoid this environment's child-process `spawn EPERM` from the default runner isolation. Verification command:

```text
npm test
```

Result: 7 tests passed, 0 failed. Coverage includes all eight seeded checkout figures, HSN GST rates, coupon thresholds and caps, discount behavior, line rounding, the #1002/#1004/#1008 regressions, and invoice-to-ledger reconciliation for all seeded orders.

Database and lockfile were preserved. Endpoint smoke verification uses a disposable copy of the application and seeded data.
