const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    id: 1001, coupon: '',
    items: [
      { price: 640, qty: 1, hsn: '1006' },
      { price: 400, qty: 1, hsn: '0405' }
    ],
    checkout: [1040, 0, 80, 1120, [5, 12]]
  },
  {
    id: 1002, coupon: 'SAVE10',
    items: [
      { price: 600, qty: 1, hsn: '1006' },
      { price: 400, qty: 1, hsn: '0405' }
    ],
    checkout: [1000, 100, 70.20, 970.20, [5, 12]]
  },
  {
    id: 1004, coupon: 'SAVE10',
    items: [
      { price: 1400, qty: 1, hsn: '1006' },
      { price: 840, qty: 1, hsn: '0405' }
    ],
    checkout: [2240, 150, 159.36, 2249.36, [5, 12]]
  },
  {
    id: 1008, coupon: '',
    items: [
      { price: 500, qty: 1, hsn: '0902' },
      { price: 250, qty: 1, hsn: '2106' }
    ],
    checkout: [750, 0, 135, 885, [18, 18]]
  }
];

function figures(result, lines) {
  return [result.subtotal, result.discount, result.tax, result.total,
    lines.map(function (line) { return line.gstPercent; })];
}

cases.forEach(function (order) {
  test('CURRENT BEHAVIOUR: invoice for #' + order.id, function () {
    const printed = invoice.computeInvoiceFigures(order);
    const billed = pricing.computeTotals(order.items, order.coupon);
    assert.deepEqual(figures(printed, printed.rows), order.checkout);
    assert.deepEqual(figures(billed, billed.lines), order.checkout);
  });
});

test('invoice matches checkout GST and capped discount', function () {
  const order = cases.find(function (item) { return item.id === 1004; });
  const printed = invoice.computeInvoiceFigures(order);
  const billed = pricing.computeTotals(order.items, order.coupon);
  for (const field of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(printed[field], billed[field], field);
  }
  assert.deepEqual(printed.rows.map(function (row) { return row.gstPercent; }),
    billed.lines.map(function (line) { return line.gstPercent; }));
  assert.deepEqual(printed.rows.map(function (row) { return row.lineTax; }),
    billed.lines.map(function (line) { return line.tax; }));
});
