var test = require('node:test');
var assert = require('node:assert').strict;
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

// Leave gstRate unset for HSN-based lines, as on orders placed at checkout.
function item(name, hsn, price, qty, gstRate) {
  return { name: name, hsn: hsn, price: price, qty: qty, gstRate: gstRate };
}

function compare(order, billedTotal, expected) {
  var billed = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);
  assert.equal(billed.total, billedTotal);
  assert.deepEqual({
    subtotal: printed.subtotal, discount: printed.discount, tax: printed.tax,
    cgst: printed.cgst, sgst: printed.sgst, total: printed.total,
    rates: printed.rows.map(function (row) { return row.gstPercent; }),
    taxes: printed.rows.map(function (row) { return row.lineTax; })
  }, expected);
}

test('CURRENT BEHAVIOUR: #1001 prints 5% and 12% by HSN', function () {
  compare({
    id: 1001, coupon: '',
    items: [item('Dal', '0713', 165, 2), item('Butter', '0405', 260, 1)]
  }, 637.70, {
    subtotal: 590, discount: 0, tax: 47.70,
    cgst: 23.85, sgst: 23.85, total: 637.70,
    rates: [5, 12], taxes: [16.50, 31.20]
  });
});

test('CURRENT BEHAVIOUR: #1002 applies SAVE10 before GST', function () {
  compare({
    id: 1002, coupon: 'SAVE10',
    items: [item('Rice', '1006', 640, 1), item('Sunflower oil', '1512', 190, 2)]
  }, 963.90, {
    subtotal: 1020, discount: 102, tax: 45.90,
    cgst: 22.95, sgst: 22.95, total: 963.90,
    rates: [5, 5], taxes: [28.80, 17.10]
  });
});

test('CURRENT BEHAVIOUR: #1004 caps SAVE10 at ₹150 before GST', function () {
  compare({
    id: 1004, coupon: 'SAVE10',
    items: [item('Groundnut oil', '1508', 1120, 2)]
  }, 2194.50, {
    subtotal: 2240, discount: 150, tax: 104.50,
    cgst: 52.25, sgst: 52.25, total: 2194.50,
    rates: [5], taxes: [104.50]
  });
});

test('CURRENT BEHAVIOUR: #1008 matches checkout at 18% without a coupon', function () {
  compare({
    id: 1008, coupon: '',
    items: [item('Tea', '0902', 140, 1, 18), item('Syrup', '2106', 180, 2)]
  }, 590, {
    subtotal: 500, discount: 0, tax: 90,
    cgst: 45, sgst: 45, total: 590,
    rates: [18, 18], taxes: [25.20, 64.80]
  });
});

test('Invoice matches checkout across GST slabs after capped SAVE10', function () {
  var order = {
    coupon: 'SAVE10',
    items: [
      item('Rice', '1006', 640, 1),
      item('Butter', '0405', 260, 2),
      item('Syrup', '2106', 180, 6)
    ]
  };
  var billed = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);
  assert.equal(billed.discount, 150);
  ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].forEach(function (key) {
    assert.equal(printed[key], billed[key], key);
  });
  assert.deepEqual(
    printed.rows.map(function (row) { return [row.hsn, row.gstPercent, row.lineTax]; }),
    billed.lines.map(function (line) { return [line.hsn, line.gstPercent, line.tax]; })
  );
});
