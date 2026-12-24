const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Saved checkout items carry HSN; gstRate is absent unless explicitly supplied.
const cases = [
  {
    id: 1001,
    items: [
      { id: 1, name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { id: 6, name: 'Ghee', price: 300, qty: 1, hsn: '0405' }
    ],
    coupon: '',
    expected: { subtotal: 940, discount: 0, tax: 68, total: 1008, rates: [5, 12] },
    checkout: { subtotal: 940, discount: 0, tax: 68, total: 1008, rates: [5, 12] }
  },
  {
    id: 1002,
    items: [
      { id: 1, name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { id: 6, name: 'Ghee', price: 450, qty: 1, hsn: '0405' }
    ],
    coupon: 'SAVE10',
    expected: { subtotal: 1090, discount: 109, tax: 77.4, total: 1058.4, rates: [5, 12] },
    checkout: { subtotal: 1090, discount: 109, tax: 77.4, total: 1058.4, rates: [5, 12] }
  },
  {
    id: 1004,
    items: [
      { id: 1, name: 'Rice', price: 640, qty: 3, hsn: '1006' },
      { id: 6, name: 'Ghee', price: 320, qty: 1, hsn: '0405' }
    ],
    coupon: 'SAVE10',
    expected: { subtotal: 2240, discount: 150, tax: 125.4, total: 2215.4, rates: [5, 12] },
    checkout: { subtotal: 2240, discount: 150, tax: 125.4, total: 2215.4, rates: [5, 12] }
  },
  {
    id: 1008,
    items: [
      { id: 9, name: 'Tea', price: 500, qty: 2, hsn: '0902' }
    ],
    coupon: '',
    expected: { subtotal: 1000, discount: 0, tax: 180, total: 1180, rates: [18] },
    checkout: { subtotal: 1000, discount: 0, tax: 180, total: 1180, rates: [18] }
  }
];

function figures(result, lines) {
  return {
    subtotal: result.subtotal,
    discount: result.discount,
    tax: result.tax,
    total: result.total,
    rates: lines.map(line => line.gstPercent)
  };
}

for (const order of cases) {
  test('CURRENT BEHAVIOUR: invoice #' + order.id, () => {
    const printed = invoice.computeInvoiceFigures(order);
    const billed = pricing.computeTotals(order.items, order.coupon);
    assert.deepEqual(figures(printed, printed.rows), order.expected);
    assert.deepEqual(figures(billed, billed.lines), order.checkout);
  });
}

test('Invoice matches checkout figures and line GST', () => {
  for (const order of cases) {
    const printed = invoice.computeInvoiceFigures(order);
    const billed = pricing.computeTotals(order.items, order.coupon);
    for (const field of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
      assert.equal(printed[field], billed[field], '#' + order.id + ' ' + field);
    }
    assert.deepEqual(printed.rows.map(row => [row.gstPercent, row.lineTax]),
      billed.lines.map(line => [line.gstPercent, line.tax]), '#' + order.id + ' lines');
  }
});
