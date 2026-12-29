var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

// Model HSN-only order lines unless an explicit GST percentage is supplied.
function item(hsn, price, qty, gstRate) {
  return { hsn, price, qty, gstRate };
}

function figures(result) {
  var { subtotal, discount, tax, cgst, sgst, total } = result;
  return { subtotal, discount, tax, cgst, sgst, total };
}

function check(order, checkoutTotal, expected, rows) {
  var billed = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);
  assert.equal(billed.total, checkoutTotal);
  assert.deepEqual(figures(printed), expected);
  assert.deepEqual(printed.rows.map(r => [r.gstPercent, r.lineTax]), rows);
}

test('#1001 prints 5% and 12% HSN slabs', function () {
  check({ items: [item('1006', 200, 2), item('0405', 300, 1)], coupon: '' },
    756, { subtotal: 700, discount: 0, tax: 56, cgst: 28, sgst: 28, total: 756 },
    [[5, 20], [12, 36]]);
});

test('#1002 applies SAVE10 before 5% GST', function () {
  check({ items: [item('1006', 640, 1), item('1512', 190, 2)], coupon: 'SAVE10' },
    963.9, { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 },
    [[5, 28.8], [5, 17.1]]);
});

test('#1004 caps SAVE10 at ₹150 on ₹2,240 before GST', function () {
  check({ items: [item('0902', 560, 4, 18)], coupon: 'SAVE10' },
    2466.2, { subtotal: 2240, discount: 150, tax: 376.2, cgst: 188.1, sgst: 188.1, total: 2466.2 },
    [[18, 376.2]]);
});

test('CURRENT BEHAVIOUR: #1008 matches checkout at 18% without a coupon', function () {
  check({ items: [item('0902', 100, 2), item('0901', 300, 1, 18)], coupon: '' },
    590, { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    [[18, 36], [18, 54]]);
});

test('Invoice matches checkout for mixed GST slabs and capped SAVE10 before tax', function () {
  var order = { items: [item('1006', 560, 2), item('0405', 1120, 1)], coupon: 'SAVE10' };
  var billed = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);

  // Each line receives half of the ₹150 cap, leaving ₹1,045 taxable.
  assert.deepEqual(figures(billed), {
    subtotal: 2240, discount: 150, tax: 177.65, cgst: 88.83, sgst: 88.82, total: 2267.65
  });
  assert.deepEqual({
    ...figures(printed),
    lines: printed.rows.map(row => [row.gstPercent, row.lineTax])
  }, {
    ...figures(billed),
    lines: billed.lines.map(line => [line.gstPercent, line.tax])
  });
});
