var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');
var reports = require('../lib/reports');

function makeOrder(id, items, coupon) {
  var totals = pricing.computeTotals(items, coupon);
  return {
    id: id,
    date: '01/02/2022',
    customer: 'In-memory customer',
    status: 'completed',
    paymentMode: 'cash',
    items: items,
    coupon: coupon || '',
    subtotal: totals.subtotal,
    discount: totals.discount,
    tax: totals.tax,
    total: totals.total
  };
}

var orders = [
  makeOrder(1001, [
    { id: 8, sku: 'BEV-001', name: 'Tea', hsn: '0902', price: 140, qty: 2 },
    { id: 2, sku: 'GRN-002', name: 'Dal', hsn: '0713', price: 165, qty: 2 }
  ]),
  makeOrder(1002, [
    { id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006', price: 640, qty: 1 },
    { id: 4, sku: 'OIL-001', name: 'Sunflower oil', hsn: '1512', price: 190, qty: 2 }
  ], 'SAVE10'),
  makeOrder(1004, [
    { id: 5, sku: 'OIL-002', name: 'Groundnut oil', hsn: '1508', price: 1120, qty: 2 }
  ], 'SAVE10'),
  makeOrder(1007, [
    { id: 6, sku: 'DRY-001', name: 'Ghee', hsn: '0405', price: 450, qty: 2 },
    { id: 4, sku: 'OIL-001', name: 'Sunflower oil', hsn: '1512', price: 190, qty: 2 }
  ]),
  makeOrder(1008, [
    { id: 8, sku: 'BEV-001', name: 'Tea', hsn: '0902', price: 140, qty: 1 },
    { id: 12, sku: 'BEV-003', name: 'Kokum sherbet', hsn: '2106', price: 180, qty: 2 }
  ])
];

test('invoice figures match checkout GST, coupon, subtotal, and total for legacy orders', function () {
  orders.forEach(function (order) {
    var checkout = pricing.computeTotals(order.items, order.coupon);
    var figures = invoice.computeInvoiceFigures(order);
    assert.equal(figures.subtotal, checkout.subtotal, 'subtotal for #' + order.id);
    assert.equal(figures.discount, checkout.discount, 'discount for #' + order.id);
    assert.equal(figures.tax, checkout.tax, 'GST for #' + order.id);
    assert.equal(figures.cgst, checkout.cgst, 'CGST for #' + order.id);
    assert.equal(figures.sgst, checkout.sgst, 'SGST for #' + order.id);
    assert.equal(figures.total, checkout.total, 'total for #' + order.id);
    assert.deepEqual(figures.rows.map(function (row) { return row.gstPercent; }),
      checkout.lines.map(function (line) { return line.gstPercent; }));
    assert.deepEqual(figures.rows.map(function (row) { return row.lineTax; }),
      checkout.lines.map(function (line) { return line.tax; }));
  });
  assert.equal(orders[2].discount, 150, 'SAVE10 cap applies to #1004');
});

test('invoice rendering and GST reconciliation expose checkout-matched figures', function () {
  var db = { orders: orders, products: [], customers: [], settlements: [] };
  var html = invoice.render(orders[2]);
  assert.match(html, /Invoice Total<\/td><td class="r">₹2194\.50/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);

  var report = reports.getGstReconciliation(db);
  assert.equal(report.mismatchCount, 0);
  orders.forEach(function (order) {
    var row = report.rows.find(function (entry) { return entry.orderId === order.id; });
    assert.ok(row.matched, 'reconciliation for #' + order.id);
  });
});
