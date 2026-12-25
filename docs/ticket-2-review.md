# Ticket 2 review notes

## Monetary safety

Settlements convert amounts to integer paise for calculations. Payment, customer totals, resulting balance and the settlement sequence are validated before any mutation. Values outside the safely representable range are rejected with a validation error.

Payments are rounded to two decimal places using the existing monetary rounding rule. A positive payment that rounds to zero is rejected. Settlement records store the rounded amount. JSON numbers do not retain trailing zeroes in their display.

## Test data

The order-history fixture uses synthetic customer names, phone numbers and GSTIN placeholders. Order IDs, customer references, dates, statuses and monetary figures are retained from the eight-order seed.

## Remaining low-severity findings

- Numeric strings accepted by JavaScript Number include hexadecimal and exponent notation. Restrict input syntax if decimal-only entry is required.
- Fiscal-year calculation retains its existing behavior for malformed dates. Validate such input at its caller if needed.
- Sub-paise payments are rounded before recording. The desired input precision can be confirmed with the team.

Credit-limit policies and revenue calculations are unchanged.
