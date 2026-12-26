var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var reports = require('../lib/reports');

// Keep the audit fixtures independent of the shop's editable database.
var orders = [
  {
    id: 1001, items: [{ hsn: '0902', price: 140, qty: 2 }, { hsn: '0713', price: 165, qty: 2 }],
    subtotal: 610, discount: 0, tax: 66.90, total: 676.90
  },
  {
    id: 1002, coupon: 'SAVE10', items: [{ hsn: '1006', price: 640, qty: 1 }, { hsn: '1512', price: 190, qty: 2 }],
    subtotal: 1020, discount: 102, tax: 45.90, total: 963.90
  },
  {
    id: 1003, coupon: 'FLAT50', items: [{ hsn: '0405', price: 260, qty: 1 }, { hsn: '0902', price: 140, qty: 1 }],
    subtotal: 400, discount: 50, tax: 49.35, total: 399.35
  },
  {
    id: 1004, coupon: 'SAVE10', items: [{ hsn: '1508', price: 2240, qty: 1 }],
    subtotal: 2240, discount: 150, tax: 104.50, total: 2194.50
  },
  {
    id: 1005, coupon: 'FLAT50', items: [{ hsn: '1006', price: 640, qty: 1 }, { hsn: '2106', price: 360, qty: 1 }],
    subtotal: 1000, discount: 50, tax: 91.96, total: 1041.96
  },
  {
    id: 1006, coupon: 'WELCOME', items: [{ hsn: '0405', price: 900, qty: 1 }, { hsn: '0901', price: 310, qty: 1 }],
    subtotal: 1210, discount: 60.50, tax: 155.61, total: 1305.11
  },
  {
    id: 1007, items: [{ hsn: '0405', price: 900, qty: 1 }, { hsn: '1512', price: 380, qty: 1 }],
    subtotal: 1280, discount: 0, tax: 127, total: 1407
  },
  {
    id: 1008, items: [{ hsn: '0902', price: 140, qty: 1 }, { hsn: '2106', price: 360, qty: 1 }],
    subtotal: 500, discount: 0, tax: 90, total: 590
  }
];

orders.forEach(function (order) {
  test('Invoice #' + order.id + ' matches the checkout figures', function () {
    var figures = invoice.computeInvoiceFigures(order);
    assert.equal(figures.subtotal, order.subtotal);
    assert.equal(figures.discount, order.discount);
    assert.equal(figures.tax, order.tax);
    assert.equal(figures.total, order.total);
    assert.doesNotMatch(invoice.render(order), /Accountant Reconciliation Notice/);
  });
});

test('GST audit reconciles all eight orders', function () {
  var audit = reports.getGstReconciliation({ orders: orders });
  assert.equal(audit.totalChecked, 8);
  assert.equal(audit.mismatchCount, 0);
  assert.equal(audit.totalDelta, 0);
});

test('Mixed slabs use proportional discounts and preserve gross line amounts', function () {
  var figures = invoice.computeInvoiceFigures({
    coupon: 'FLAT50',
    items: [
      { name: 'Ghee', sku: 'G1', hsn: '0405', price: 130, qty: 2 },
      { name: 'Tea', hsn: '0902', price: 140, qty: 1 }
    ]
  });
  assert.deepEqual(figures.rows, [
    { name: 'Ghee', sku: 'G1', hsn: '0405', price: 130, qty: 2, gstPercent: 12, line: 260, lineTax: 27.30 },
    { name: 'Tea', sku: '-', hsn: '0902', price: 140, qty: 1, gstPercent: 18, line: 140, lineTax: 22.05 }
  ]);
  assert.equal(figures.cgst, 24.68);
  assert.equal(figures.sgst, 24.67);
});

test('Explicit rates override HSN, including zero and decimal rates', function () {
  var figures = invoice.computeInvoiceFigures({
    items: [
      { price: 100, qty: 1, hsn: '0902', gstRate: 0 },
      { price: 100, qty: 1, gstRate: 0.05 },
      { price: 100, qty: 1, gstRate: 12 },
      { price: 100, qty: 1 }
    ]
  });
  assert.deepEqual(figures.rows.map(function (row) { return row.gstPercent; }), [0, 5, 12, 18]);
  assert.equal(figures.tax, 35);
});

test('Invoice still warns when the recorded total differs', function () {
  var order = { id: 1, items: [{ price: 100, qty: 1, hsn: '1006' }], total: 100 };
  assert.match(invoice.render(order), /Accountant Reconciliation Notice.*\+₹5\.00/);
});
