const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: '#1001 mixed HSN slabs without a coupon',
    order: { items: [
      { price: 640, qty: 1, hsn: '1006' },
      { price: 260, qty: 1, hsn: '0405' }
    ], coupon: '' },
    invoice: { subtotal: 900, discount: 0, tax: 63.2, total: 963.2, rates: [5, 12], lineTax: [32, 31.2] },
    checkout: { subtotal: 900, discount: 0, tax: 63.2, total: 963.2 }
  },
  {
    name: '#1002 SAVE10 on a 5% cart',
    order: { items: [
      { price: 640, qty: 1, hsn: '1006' },
      { price: 190, qty: 2, hsn: '1512' }
    ], coupon: 'SAVE10' },
    invoice: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9, rates: [5, 5], lineTax: [28.8, 17.1] },
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 }
  },
  {
    name: '#1004 SAVE10 exceeds the discount cap',
    order: { items: [{ price: 1120, qty: 2, hsn: '1508' }], coupon: 'SAVE10' },
    invoice: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5, rates: [5], lineTax: [104.5] },
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    name: '#1008 all 18% without a coupon',
    order: { items: [
      { price: 140, qty: 1, hsn: '0902' },
      { price: 180, qty: 2, hsn: '2106' }
    ], coupon: '' },
    invoice: { subtotal: 500, discount: 0, tax: 90, total: 590, rates: [18, 18], lineTax: [25.2, 64.8] },
    checkout: { subtotal: 500, discount: 0, tax: 90, total: 590 }
  }
];

for (const fixture of cases) {
  test(`CURRENT BEHAVIOUR: ${fixture.name}`, () => {
    const figures = invoice.computeInvoiceFigures(fixture.order);
    const checkout = pricing.computeTotals(fixture.order.items, fixture.order.coupon);
    assert.deepEqual({
      subtotal: figures.subtotal, discount: figures.discount, tax: figures.tax, total: figures.total,
      rates: figures.rows.map(row => row.gstPercent), lineTax: figures.rows.map(row => row.lineTax)
    }, fixture.invoice);
    assert.deepEqual({
      subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total
    }, fixture.checkout);
  });
}

test('invoice matches checkout for mixed GST and capped SAVE10', () => {
  const order = {
    items: [
      { price: 1120, qty: 2, hsn: '1508' },
      { price: 260, qty: 1, hsn: '0405' }
    ],
    coupon: 'SAVE10'
  };
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const figures = invoice.computeInvoiceFigures(order);
  for (const field of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(figures[field], checkout[field], field);
  }
  assert.deepEqual(figures.rows.map(row => [row.gstPercent, row.lineTax]),
    checkout.lines.map(line => [line.gstPercent, line.tax]));
});
