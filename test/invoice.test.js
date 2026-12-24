const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Order snapshots contain HSN but omit gstRate, as in checkout.
const cases = [
  {
    id: 1001, coupon: '',
    items: [
      { id: 1, name: 'Rice', hsn: '1006', price: 640, qty: 1 },
      { id: 2, name: 'Ghee', hsn: '0405', price: 450, qty: 1 }
    ],
    invoice: { subtotal: 1090, discount: 0, tax: 86, total: 1176, rates: [5, 12], lineTax: [32, 54] },
    checkout: { subtotal: 1090, discount: 0, tax: 86, total: 1176 }
  },
  {
    id: 1002, coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Rice', hsn: '1006', price: 640, qty: 1 },
      { id: 4, name: 'Oil', hsn: '1512', price: 190, qty: 2 }
    ],
    invoice: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9, rates: [5, 5], lineTax: [28.8, 17.1] },
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 }
  },
  {
    id: 1004, coupon: 'SAVE10',
    items: [{ id: 5, name: 'Groundnut oil', hsn: '1508', price: 1120, qty: 2 }],
    invoice: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5, rates: [5], lineTax: [104.5] },
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    id: 1008, coupon: '',
    items: [
      { id: 8, name: 'Tea', hsn: '0902', price: 140, qty: 2 },
      { id: 9, name: 'Syrup', hsn: '2106', price: 180, qty: 1 }
    ],
    invoice: { subtotal: 460, discount: 0, tax: 82.8, total: 542.8, rates: [18, 18], lineTax: [50.4, 32.4] },
    checkout: { subtotal: 460, discount: 0, tax: 82.8, total: 542.8 }
  }
];

function amounts(result) {
  return {
    subtotal: result.subtotal,
    discount: result.discount,
    tax: result.tax,
    total: result.total
  };
}

for (const fixture of cases) {
  test('CURRENT BEHAVIOUR: invoice for #' + fixture.id, () => {
    const printed = invoice.computeInvoiceFigures(fixture);
    const billed = pricing.computeTotals(fixture.items, fixture.coupon);
    const { rates, lineTax, ...expected } = fixture.invoice;

    assert.deepEqual(amounts(printed), expected);
    assert.deepEqual(printed.rows.map(row => row.gstPercent), rates);
    assert.deepEqual(printed.rows.map(row => row.lineTax), lineTax);
    assert.deepEqual(amounts(billed), fixture.checkout);
  });
}

for (const fixture of cases) {
  test('Invoice matches checkout for #' + fixture.id, () => {
    const printed = invoice.computeInvoiceFigures(fixture);
    const billed = pricing.computeTotals(fixture.items, fixture.coupon);

    assert.deepEqual(amounts(printed), amounts(billed));
    assert.equal(printed.cgst, billed.cgst);
    assert.equal(printed.sgst, billed.sgst);
    assert.deepEqual(
      printed.rows.map(row => [row.gstPercent, row.lineTax]),
      billed.lines.map(line => [line.gstPercent, line.tax])
    );
  });
}
