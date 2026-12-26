var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

// Saved lines normally carry HSN without an explicit GST override.
function item(name, hsn, price, qty, gstRate) {
  return { name, hsn, price, qty, gstRate };
}

var mixed = { items: [item('Dal', '0713', 165, 2), item('Ghee', '0405', 260, 1)], coupon: '' };
var save10 = { items: [item('Rice', '1006', 640, 1), item('Oil', '1512', 190, 2)], coupon: 'SAVE10' };
var capped = { items: [item('Groundnut oil', '1508', 1120, 2)], coupon: 'SAVE10' };
var standard = { items: [item('Tea', '0902', 140, 1, 18), item('Syrup', '2106', 180, 2)], coupon: '' };

test('SAVE10 matches checkout across mixed slabs including CGST and SGST', function () {
  var order = { items: mixed.items, coupon: 'SAVE10' };
  var checkout = pricing.computeTotals(order.items, order.coupon);
  var figures = invoice.computeInvoiceFigures(order);
  for (var key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(figures[key], checkout[key], key);
  }
  assert.deepEqual(figures.rows.map(row => [row.gstPercent, row.lineTax]), [
    [5, 14.85], [12, 28.08]
  ]);
});

function check(order, billed, printed) {
  var checkout = pricing.computeTotals(order.items, order.coupon);
  var figures = invoice.computeInvoiceFigures(order);
  assert.deepEqual([checkout.discount, checkout.tax, checkout.total], billed);
  assert.equal(figures.subtotal, checkout.subtotal);
  assert.deepEqual([figures.discount, figures.tax, figures.total], printed.amounts);
  assert.deepEqual(figures.rows.map(row => [row.gstPercent, row.lineTax]), printed.lines);
}

test('#1001 uses 5% and 12% HSN slabs without a coupon', function () {
  check(mixed, [0, 47.70, 637.70], {
    amounts: [0, 47.70, 637.70], lines: [[5, 16.50], [12, 31.20]]
  });
});

test('#1002 applies SAVE10 before GST', function () {
  check(save10, [102, 45.90, 963.90], {
    amounts: [102, 45.90, 963.90], lines: [[5, 28.80], [5, 17.10]]
  });
});

test('#1004 caps SAVE10 at 150 before GST', function () {
  check(capped, [150, 104.50, 2194.50], {
    amounts: [150, 104.50, 2194.50], lines: [[5, 104.50]]
  });
});

test('CURRENT BEHAVIOUR: #1008 matches checkout at 18% without a coupon', function () {
  check(standard, [0, 90, 590], {
    amounts: [0, 90, 590], lines: [[18, 25.20], [18, 64.80]]
  });
});
