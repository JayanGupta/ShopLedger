var test = require('node:test');
var assert = require('node:assert').strict;
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function item(name, hsn, price, qty, gstRate) {
  return { name, hsn, price, qty, gstRate };
}

function check(order, expected, billed) {
  var checkout = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);
  assert.equal(checkout.total, billed);
  assert.deepEqual({
    subtotal: printed.subtotal,
    discount: printed.discount,
    tax: printed.tax,
    total: printed.total,
    lines: printed.rows.map(row => [row.gstPercent, row.lineTax])
  }, expected);
}

test('#1001 prints 5% and 12%', function () {
  check({ items: [item('Rice', '1006', 100, 2), item('Ghee', '0405', 300, 1)], coupon: '' }, {
    subtotal: 500, discount: 0, tax: 46, total: 546, lines: [[5, 10], [12, 36]]
  }, 546);
});

test('#1002 SAVE10 before GST', function () {
  check({ items: [item('Tea', '0902', 300, 2, 18)], coupon: 'SAVE10' }, {
    subtotal: 600, discount: 60, tax: 97.2, total: 637.2, lines: [[18, 97.2]]
  }, 637.2);
});

test('#1004 SAVE10 capped at ₹150', function () {
  check({ items: [item('Tea', '0902', 560, 4)], coupon: 'SAVE10' }, {
    subtotal: 2240, discount: 150, tax: 376.2, total: 2466.2, lines: [[18, 376.2]]
  }, 2466.2);
});

test('CURRENT BEHAVIOUR: #1008 all 18% without coupon', function () {
  check({ items: [item('Tea', '0902', 100, 2), item('Coffee', '0901', 300, 1)], coupon: '' }, {
    subtotal: 500, discount: 0, tax: 90, total: 590, lines: [[18, 36], [18, 54]]
  }, 590);
});

test('Mixed slabs share capped SAVE10 before GST', function () {
  var items = [item('Rice', '1006', 560, 2), item('Ghee', '0405', 1120, 1)];
  var checkout = pricing.computeTotals(items, 'SAVE10');
  var printed = invoice.computeInvoiceFigures({ items, coupon: 'SAVE10' });
  assert.equal(checkout.discount, 150);
  for (var field of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(printed[field], checkout[field], field);
  }
  assert.deepEqual(printed.rows.map(row => [row.gstPercent, row.lineTax]),
    [[5, 52.25], [12, 125.4]]);
});
