const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(hsn, price, qty, gstRate) {
  return { hsn, price, qty, gstRate };
}

function check(order, expected, billed) {
  const actual = invoice.computeInvoiceFigures(order);
  const checkout = pricing.computeTotals(order.items, order.coupon);
  assert.equal(checkout.total, billed);
  assert.deepEqual({
    subtotal: actual.subtotal,
    discount: actual.discount,
    tax: actual.tax,
    total: actual.total,
    lines: actual.rows.map(row => [row.gstPercent, row.lineTax])
  }, expected);
}

test('#1001 mixed slabs', () => {
  check({ items: [item('1006', 640, 1), item('0405', 260, 1)], coupon: '' }, {
    subtotal: 900, discount: 0, tax: 63.2, total: 963.2,
    lines: [[5, 32], [12, 31.2]]
  }, 963.2);
});

test('#1002 SAVE10', () => {
  check({ items: [item('1006', 640, 1), item('1512', 190, 2)], coupon: 'SAVE10' }, {
    subtotal: 1020, discount: 102, tax: 45.9, total: 963.9,
    lines: [[5, 28.8], [5, 17.1]]
  }, 963.9);
});

test('#1004 SAVE10 cap', () => {
  check({ items: [item('1508', 1120, 2)], coupon: 'SAVE10' }, {
    subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5,
    lines: [[5, 104.5]]
  }, 2194.5);
});

test('CURRENT BEHAVIOUR: #1008 all 18%', () => {
  check({ items: [item('0902', 140, 1), item('2106', 180, 2)], coupon: '' }, {
    subtotal: 500, discount: 0, tax: 90, total: 590,
    lines: [[18, 25.2], [18, 64.8]]
  }, 590);
});

test('FLAT50 matches checkout on mixed slabs including split GST', () => {
  const items = [item('0405', 260, 1), item('0902', 140, 1)];
  const billed = pricing.computeTotals(items, 'FLAT50');
  const printed = invoice.computeInvoiceFigures({ items, coupon: 'FLAT50' });
  for (const key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(printed[key], billed[key], key);
  }
  assert.deepEqual(printed.rows.map(row => [row.gstPercent, row.lineTax]),
    [[12, 27.3], [18, 22.05]]);
});
