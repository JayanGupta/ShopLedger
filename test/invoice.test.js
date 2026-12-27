const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Synthetic lines use HSN codes without gstRate, as on checkout order lines.
const cases = [
  {
    id: 1001, coupon: '',
    items: [
      { name: 'Rice', price: 500, qty: 2, hsn: '1006' },
      { name: 'Ghee', price: 500, qty: 1, hsn: '0405' }
    ],
    invoice: { subtotal: 1500, discount: 0, tax: 110, cgst: 55, sgst: 55, total: 1610 },
    rates: [5, 12], taxes: [50, 60], checkout: { discount: 0, tax: 110, total: 1610 }
  },
  {
    id: 1002, coupon: 'SAVE10',
    items: [{ name: 'Rice', price: 1000, qty: 1, hsn: '1006' }],
    invoice: { subtotal: 1000, discount: 100, tax: 45, cgst: 22.5, sgst: 22.5, total: 945 },
    rates: [5], taxes: [45], checkout: { discount: 100, tax: 45, total: 945 }
  },
  {
    id: 1004, coupon: 'SAVE10',
    items: [{ name: 'Ghee', price: 1120, qty: 2, hsn: '0405' }],
    invoice: { subtotal: 2240, discount: 150, tax: 250.8, cgst: 125.4, sgst: 125.4, total: 2340.8 },
    rates: [12], taxes: [250.8], checkout: { discount: 150, tax: 250.8, total: 2340.8 }
  },
  {
    id: 1008, coupon: '',
    items: [{ name: 'Tea', price: 500, qty: 2, hsn: '0902' }],
    invoice: { subtotal: 1000, discount: 0, tax: 180, cgst: 90, sgst: 90, total: 1180 },
    rates: [18], taxes: [180], checkout: { discount: 0, tax: 180, total: 1180 }
  }
];

for (const sample of cases) {
  test(`CURRENT BEHAVIOUR: order #${sample.id} invoice figures`, () => {
    const actual = invoice.computeInvoiceFigures(sample);
    const checkout = pricing.computeTotals(sample.items, sample.coupon);
    const { rows, ...figures } = actual;
    assert.deepEqual(figures, sample.invoice);
    assert.deepEqual(rows.map(row => row.gstPercent), sample.rates);
    assert.deepEqual(rows.map(row => row.lineTax), sample.taxes);
    assert.deepEqual(
      { discount: checkout.discount, tax: checkout.tax, total: checkout.total },
      sample.checkout
    );
  });
}

test('Invoice matches checkout for mixed GST slabs with capped SAVE10', () => {
  const order = {
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 1000, qty: 1, hsn: '1006' },
      { name: 'Ghee', price: 1240, qty: 1, hsn: '0405' }
    ]
  };
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const actual = invoice.computeInvoiceFigures(order);
  for (const field of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(actual[field], checkout[field], field);
  }
  assert.deepEqual(actual.rows.map(row => row.gstPercent), checkout.lines.map(line => line.gstPercent));
  assert.deepEqual(actual.rows.map(row => row.lineTax), checkout.lines.map(line => line.tax));
});
