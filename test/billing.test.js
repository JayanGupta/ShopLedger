var test = require('node:test');
var assert = require('node:assert/strict');
var pricing = require('../lib/pricing');
var invoice = require('../lib/invoice');
var orders = require('../lib/orders');
var inventory = require('../lib/inventory');
var ledger = require('../lib/ledger');

test('invoice uses checkout discount cap and per-line GST', function () {
  var items = [
    { id: 1, name: 'Sample A', hsn: '1006', price: 1100, qty: 2 },
    { id: 2, name: 'Sample B', hsn: '0904', price: 300, qty: 1 }
  ];
  ['', 'SAVE10', 'FLAT50'].forEach(function (coupon) {
    var checkout = pricing.computeTotals(items, coupon);
    var figures = invoice.computeInvoiceFigures({ items: items, coupon: coupon });
    ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].forEach(function (field) {
      assert.equal(figures[field], checkout[field]);
    });
    assert.deepEqual(figures.rows.map(function (r) { return r.lineTax; }),
      checkout.lines.map(function (r) { return r.tax; }));
  });
  assert.equal(invoice.computeInvoiceFigures({ items: items, coupon: 'SAVE10' }).discount, 150);
});

test('invoice resolves mixed HSN rates without a coupon', function () {
  var items = [
    { hsn: '1006', price: 100, qty: 1 },
    { hsn: '0904', price: 100, qty: 1 },
    { hsn: '0902', price: 100, qty: 1 }
  ];
  var figures = invoice.computeInvoiceFigures({ items: items });
  assert.deepEqual(figures.rows.map(function (r) { return r.gstPercent; }), [5, 12, 18]);
  assert.equal(figures.tax, 35);
});

test('order dates sort and filter across month and year boundaries', function () {
  var db = { orders: [
    { id: 1, date: '28/12/2021' }, { id: 2, date: '15/03/2022' },
    { id: 3, date: '30/01/2022' }
  ] };
  assert.deepEqual(orders.list(db).map(function (o) { return o.id; }), [2, 3, 1]);
  assert.deepEqual(orders.list(db, { from: '2022-01-01', to: '31/01/2022' })
    .map(function (o) { return o.id; }), [3]);
});

test('settlement accepts numeric strings without concatenation', function () {
  var db = { customers: [{ id: 1, openingBalance: 2432.01, totalBilled: 0, totalSettled: 1200 }], nextSettlementId: 1 };
  assert.equal(ledger.recordSettlement(db, 1, '500').ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(ledger.recordSettlement(db, 1, 'invalid').ok, false);
});

test('last sellable unit is available and repeated lines cannot oversell', function () {
  var products = [{ id: 1, name: 'Sample', stock: 4, reserved: 3 }];
  assert.equal(inventory.check(products, [{ id: 1, qty: 1 }]).ok, true);
  assert.equal(inventory.check(products, [{ id: 1, qty: 1 }, { id: 1, qty: 1 }]).ok, false);
  inventory.reserve(products, [{ id: 1, qty: 1 }]);
  inventory.release(products, [{ id: 1, qty: 1 }]);
  assert.equal(products[0].stock, 4);
  assert.equal(products[0].reserved, 3);
});

test('cancellation restores physical stock once', function () {
  var db = { products: [{ id: 1, stock: 2, reserved: 1 }],
    orders: [{ id: 7, status: 'pending', items: [{ id: 1, qty: 2 }] }] };
  assert.equal(orders.cancel(db, 7).ok, true);
  assert.equal(db.products[0].stock, 4);
  assert.equal(orders.cancel(db, 7).ok, false);
  assert.equal(db.products[0].stock, 4);
});
