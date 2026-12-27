const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Checkout's saved order lines carry HSN but normally omit gstRate.
const cases = [
  {
    id: 1001, coupon: '',
    items: [
      { id: 1, name: 'Rice', price: 1000, qty: 1, hsn: '1006' },
      { id: 2, name: 'Ghee', price: 500, qty: 1, hsn: '0405' }
    ],
    invoice: { subtotal: 1500, discount: 0, tax: 110, cgst: 55, sgst: 55, total: 1610 },
    checkout: { subtotal: 1500, discount: 0, tax: 110, total: 1610 }
  },
  {
    id: 1002, coupon: 'SAVE10',
    items: [{ id: 3, name: 'Rice', price: 800, qty: 1, hsn: '1006' }],
    invoice: { subtotal: 800, discount: 80, tax: 36, cgst: 18, sgst: 18, total: 756 },
    checkout: { subtotal: 800, discount: 80, tax: 36, total: 756 }
  },
  {
    id: 1004, coupon: 'SAVE10',
    items: [{ id: 4, name: 'Ghee', price: 2240, qty: 1, hsn: '0405' }],
    invoice: { subtotal: 2240, discount: 150, tax: 250.8, cgst: 125.4, sgst: 125.4, total: 2340.8 },
    checkout: { subtotal: 2240, discount: 150, tax: 250.8, total: 2340.8 }
  },
  {
    id: 1008, coupon: '',
    items: [{ id: 5, name: 'Tea', price: 1000, qty: 1, hsn: '0902' }],
    invoice: { subtotal: 1000, discount: 0, tax: 180, cgst: 90, sgst: 90, total: 1180 },
    checkout: { subtotal: 1000, discount: 0, tax: 180, total: 1180 }
  }
];

function pickFigures(result, expected) {
  return Object.fromEntries(Object.keys(expected).map(key => [key, result[key]]));
}

for (const fixture of cases) {
  test(`CURRENT BEHAVIOUR: invoice #${fixture.id}`, () => {
    const result = invoice.computeInvoiceFigures(fixture);
    const checkout = pricing.computeTotals(fixture.items, fixture.coupon);
    assert.deepEqual(pickFigures(result, fixture.invoice), fixture.invoice);
    assert.deepEqual(pickFigures(checkout, fixture.checkout), fixture.checkout);
  });
}

test('Invoice matches checkout for mixed GST slabs and capped SAVE10', () => {
  const order = {
    id: 1010,
    coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Rice', price: 1000, qty: 1, hsn: '1006' },
      { id: 2, name: 'Ghee', price: 1240, qty: 1, hsn: '0405' }
    ]
  };
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const result = invoice.computeInvoiceFigures(order);
  assert.deepEqual(pickFigures(result, {
    subtotal: 2240, discount: 150, tax: 185.49, cgst: 92.75, sgst: 92.74, total: 2275.49
  }), pickFigures(checkout, {
    subtotal: 2240, discount: 150, tax: 185.49, cgst: 92.75, sgst: 92.74, total: 2275.49
  }));
  assert.deepEqual(result.rows.map(row => [row.gstPercent, row.lineTax]),
    checkout.lines.map(line => [line.gstPercent, line.tax]));
  assert.equal(checkout.discount, 150);
});
