var test = require('node:test');
var assert = require('node:assert').strict;
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function item(name, hsn, price, qty, gstRate) {
  // Checkout normally saves HSN without an explicit rate override.
  return { name, hsn, price, qty, gstRate };
}

function checkOrder(order, expected, expectedLines, billedTotal) {
  var billed = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);
  assert.equal(billed.total, billedTotal);
  var { subtotal, discount, tax, cgst, sgst, total } = printed;
  assert.deepEqual({ subtotal, discount, tax, cgst, sgst, total }, expected);
  assert.deepEqual(printed.rows.map(function (row) {
    return [row.hsn, row.gstPercent, row.line, row.lineTax];
  }), expectedLines);
}

test('Invoice matches checkout for mixed HSN slabs with capped SAVE10', function () {
  var order = {
    items: [item('Rice', '1006', 500, 2), item('Ghee', '0405', 1000, 1)],
    coupon: 'SAVE10'
  };
  var billed = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);
  assert.equal(billed.discount, 150);
  assert.equal(billed.total, 2007.25);
  ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].forEach(function (key) {
    assert.equal(printed[key], billed[key], key);
  });
  assert.deepEqual(printed.rows.map(function (row) {
    return [row.gstPercent, row.lineTax];
  }), [[5, 46.25], [12, 111]]);
});

test('#1001 prints 5% and 12% HSN slabs without a coupon', function () {
  checkOrder({
    items: [item('Rice', '1006', 100, 2), item('Ghee', '0405', 410, 1)], coupon: ''
  }, {
    subtotal: 610, discount: 0, tax: 59.2, cgst: 29.6, sgst: 29.6, total: 669.2
  }, [['1006', 5, 200, 10], ['0405', 12, 410, 49.2]], 669.2);
});

test('#1002 applies SAVE10 before GST', function () {
  checkOrder({ items: [item('Rice', '1006', 510, 2)], coupon: 'SAVE10' }, {
    subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9
  }, [['1006', 5, 1020, 45.9]], 963.9);
});

test('#1004 caps SAVE10 at ₹150 before GST', function () {
  checkOrder({ items: [item('Oil', '1508', 1120, 2)], coupon: 'SAVE10' }, {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5
  }, [['1508', 5, 2240, 104.5]], 2194.5);
});

test('CURRENT BEHAVIOUR: #1008 matches checkout at 18% without a coupon', function () {
  checkOrder({ items: [item('Tea', '0902', 250, 2)], coupon: '' }, {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590
  }, [['0902', 18, 500, 90]], 590);
});
