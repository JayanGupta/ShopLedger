const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Order snapshots contain HSN codes but no explicit gstRate.
const fixtures = [
  {
    id: 1001,
    coupon: '',
    items: [
      { name: 'Rice', price: 1000, qty: 1, hsn: '1006' },
      { name: 'Ghee', price: 500, qty: 1, hsn: '0405' }
    ],
    printed: { subtotal: 1500, discount: 0, tax: 110, cgst: 55, sgst: 55, total: 1610 },
    rates: [5, 12]
  },
  {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 800, qty: 1, hsn: '1006' },
      { name: 'Ghee', price: 400, qty: 1, hsn: '0405' }
    ],
    printed: { subtotal: 1200, discount: 120, tax: 79.2, cgst: 39.6, sgst: 39.6, total: 1159.2 },
    rates: [5, 12]
  },
  {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 1400, qty: 1, hsn: '1006' },
      { name: 'Ghee', price: 840, qty: 1, hsn: '0405' }
    ],
    printed: { subtotal: 2240, discount: 150, tax: 159.36, cgst: 79.68, sgst: 79.68, total: 2249.36 },
    rates: [5, 12]
  },
  {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Tea', price: 500, qty: 1, hsn: '0902' },
      { name: 'Coffee', price: 250, qty: 1, hsn: '0901' }
    ],
    printed: { subtotal: 750, discount: 0, tax: 135, cgst: 67.5, sgst: 67.5, total: 885 },
    rates: [18, 18]
  }
];

function figures(result) {
  const { subtotal, discount, tax, cgst, sgst, total } = result;
  return { subtotal, discount, tax, cgst, sgst, total };
}

for (const order of fixtures) {
  test('CURRENT BEHAVIOUR: invoice #' + order.id, () => {
    const printed = invoice.computeInvoiceFigures(order);
    const checkout = pricing.computeTotals(order.items, order.coupon);
    assert.deepEqual(figures(printed), order.printed);
    assert.deepEqual(printed.rows.map(row => row.gstPercent), order.rates);
    assert.equal(printed.subtotal, checkout.subtotal);
  });
}

test('invoice matches checkout for capped SAVE10 and mixed HSN slabs', () => {
  const order = fixtures.find(fixture => fixture.id === 1004);
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);
  assert.deepEqual(figures(printed), figures(checkout));
  assert.deepEqual(printed.rows.map(row => [row.gstPercent, row.lineTax]),
    checkout.lines.map(line => [line.gstPercent, line.tax]));
});
