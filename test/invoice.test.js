var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function assertFigures(order, expectedInvoice, expectedLines, expectedCheckout) {
  var { rows, ...invoiceTotals } = invoice.computeInvoiceFigures(order);
  var { taxable, lines, ...checkoutTotals } = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(invoiceTotals, expectedInvoice, 'invoice totals and GST split');
  assert.deepEqual(rows.map(function (row) {
    return { gstPercent: row.gstPercent, line: row.line, lineTax: row.lineTax };
  }), expectedLines, 'invoice line GST');
  assert.deepEqual(checkoutTotals, expectedCheckout, 'checkout totals and GST split');
  assert.deepEqual(lines.map(function (line) {
    return line.gstPercent;
  }), order.items.map(function (item) {
    // The fixtures declare the intended checkout slab independently of gstRate.
    return { '1006': 5, '0405': 12, '0902': 18, '0901': 18 }[item.hsn];
  }), 'checkout line GST rates');
}

test('invoice matches checkout for mixed HSN slabs and a capped SAVE10 coupon', function () {
  var order = {
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 560, qty: 2, hsn: '1006' },
      { name: 'Ghee', price: 1120, qty: 1, hsn: '0405' }
    ]
  };
  var expectedTotals = { subtotal: 2240, discount: 150, tax: 177.65, cgst: 88.83, sgst: 88.82, total: 2267.65 };

  assertFigures(order, expectedTotals,
    [{ gstPercent: 5, line: 1120, lineTax: 52.25 }, { gstPercent: 12, line: 1120, lineTax: 125.40 }],
    expectedTotals);
});

test('#1001 invoice uses 5% and 12% HSN slabs', function () {
  // Order snapshots can carry HSN without a saved gstRate.
  var order = {
    id: 1001,
    coupon: '',
    items: [
      { name: 'Rice', price: 100, qty: 2, hsn: '1006' },
      { name: 'Ghee', price: 300, qty: 1, hsn: '0405' }
    ]
  };

  assertFigures(order,
    { subtotal: 500, discount: 0, tax: 46, cgst: 23, sgst: 23, total: 546 },
    [{ gstPercent: 5, line: 200, lineTax: 10 }, { gstPercent: 12, line: 300, lineTax: 36 }],
    { subtotal: 500, discount: 0, tax: 46, cgst: 23, sgst: 23, total: 546 });
});

test('#1002 invoice applies SAVE10 before GST', function () {
  var order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [{ name: 'Tea', price: 250, qty: 2, hsn: '0902', gstRate: 18 }]
  };

  assertFigures(order,
    { subtotal: 500, discount: 50, tax: 81, cgst: 40.50, sgst: 40.50, total: 531 },
    [{ gstPercent: 18, line: 500, lineTax: 81 }],
    { subtotal: 500, discount: 50, tax: 81, cgst: 40.50, sgst: 40.50, total: 531 });
});

test('#1004 invoice caps SAVE10 at 150 before GST', function () {
  var order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [{ name: 'Tea', price: 560, qty: 4, hsn: '0902', gstRate: 18 }]
  };

  assertFigures(order,
    { subtotal: 2240, discount: 150, tax: 376.20, cgst: 188.10, sgst: 188.10, total: 2466.20 },
    [{ gstPercent: 18, line: 2240, lineTax: 376.20 }],
    { subtotal: 2240, discount: 150, tax: 376.20, cgst: 188.10, sgst: 188.10, total: 2466.20 });
});

test('CURRENT BEHAVIOUR: #1008 all-18% order without a coupon matches checkout', function () {
  var order = {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Tea', price: 250, qty: 1, hsn: '0902' },
      { name: 'Coffee', price: 150, qty: 1, hsn: '0901', gstRate: 18 }
    ]
  };
  var expectedTotals = { subtotal: 400, discount: 0, tax: 72, cgst: 36, sgst: 36, total: 472 };

  assertFigures(order, expectedTotals,
    [{ gstPercent: 18, line: 250, lineTax: 45 }, { gstPercent: 18, line: 150, lineTax: 27 }],
    expectedTotals);
});
