const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(id, price, qty, hsn) {
  return { id, name: 'Item ' + id, price, qty, hsn, gstRate: undefined };
}

const cases = [
  {
    id: 1001, coupon: '',
    items: [item(1, 640, 1, '1006'), item(2, 500, 1, '0405')],
    invoice: [1140, 0, 92, 1232, 46, 46], rates: [5, 12],
    checkout: [1140, 0, 92, 1232], checkoutRates: [5, 12]
  },
  {
    id: 1002, coupon: 'SAVE10',
    items: [item(1, 1000, 1, '1006'), item(2, 500, 1, '0405')],
    invoice: [1500, 150, 99, 1449, 49.5, 49.5], rates: [5, 12],
    checkout: [1500, 150, 99, 1449], checkoutRates: [5, 12]
  },
  {
    id: 1004, coupon: 'SAVE10',
    items: [item(1, 1240, 1, '1006'), item(2, 1000, 1, '0405')],
    invoice: [2240, 150, 169.81, 2259.81, 84.91, 84.9], rates: [5, 12],
    checkout: [2240, 150, 169.81, 2259.81], checkoutRates: [5, 12]
  },
  {
    id: 1008, coupon: '',
    items: [item(1, 800, 1, '0902'), item(2, 400, 1, '0901')],
    invoice: [1200, 0, 216, 1416, 108, 108], rates: [18, 18],
    checkout: [1200, 0, 216, 1416], checkoutRates: [18, 18]
  }
];

for (const sample of cases) {
  test('CURRENT BEHAVIOUR: invoice #' + sample.id, () => {
    const order = { id: sample.id, items: sample.items, coupon: sample.coupon };
    const actual = invoice.computeInvoiceFigures(order);
    const checkout = pricing.computeTotals(order.items, order.coupon);
    assert.deepEqual(
      [actual.subtotal, actual.discount, actual.tax, actual.total, actual.cgst, actual.sgst],
      sample.invoice
    );
    assert.deepEqual(actual.rows.map(row => row.gstPercent), sample.rates);
    assert.deepEqual([checkout.subtotal, checkout.discount, checkout.tax, checkout.total], sample.checkout);
    assert.deepEqual(checkout.lines.map(line => line.gstPercent), sample.checkoutRates);
  });
}

test('CURRENT BEHAVIOUR: invoice matches checkout totals and line GST', () => {
  for (const sample of cases) {
    const order = { id: sample.id, items: sample.items, coupon: sample.coupon };
    const actual = invoice.computeInvoiceFigures(order);
    const checkout = pricing.computeTotals(order.items, order.coupon);
    assert.deepEqual(
      [actual.subtotal, actual.discount, actual.tax, actual.total, actual.cgst, actual.sgst],
      [checkout.subtotal, checkout.discount, checkout.tax, checkout.total, checkout.cgst, checkout.sgst],
      'order #' + sample.id
    );
    assert.deepEqual(
      actual.rows.map(row => [row.gstPercent, row.lineTax]),
      checkout.lines.map(line => [line.gstPercent, line.tax]),
      'line GST for order #' + sample.id
    );
  }
});
