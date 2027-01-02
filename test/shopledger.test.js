var test = require('node:test');
var assert = require('node:assert/strict');
var store = require('../lib/store');
var invoice = require('../lib/invoice');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');
var ledger = require('../lib/ledger');
var dates = require('../lib/dates');

test('invoice discounts, GST and totals match every billed order', function () {
  var db = store.read();
  db.orders.forEach(function (order) {
    var figures = invoice.computeInvoiceFigures(order);
    ['subtotal', 'discount', 'tax', 'total'].forEach(function (key) {
      assert.equal(figures[key], order[key], order.id + ' ' + key);
    });
  });
  var rows = invoice.computeInvoiceFigures(orders.get(db, 1007)).rows;
  assert.deepEqual(rows.map(function (row) {
    return [row.gstPercent, row.lineTax];
  }), [[12, 108], [5, 19]]);
});

test('checkout allows exact sellable stock and protects reservations', function () {
  [0, 3].forEach(function (reserved) {
    var p = { id: 1, stock: reserved + 1, reserved: reserved };
    var item = { id: 1, qty: 1 };
    assert.equal(inventory.check([p], [item]).ok, true);
    assert.equal(inventory.check([p], [item, item]).ok, false);
    inventory.reserve([p], [item]);
    assert.equal(p.stock, reserved);
    assert.equal(inventory.check([p], [item]).ok, false);
  });
});

test('cancelling a pending order restores physical stock exactly once', function () {
  var db = store.read();
  var expected = JSON.parse(JSON.stringify(db.products));
  orders.get(db, 1007).items.forEach(function (item) {
    inventory.find(expected, item.id).stock += item.qty;
  });
  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.deepEqual(db.products, expected);
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.deepEqual(db.products, expected);
});

test('history sorts across years and includes both date boundaries', function () {
  var db = store.read();
  function ids(filters) {
    return orders.list(db, filters).map(function (o) { return o.id; });
  }
  assert.deepEqual(ids(), [1008, 1007, 1006, 1005, 1004, 1003, 1002, 1001]);
  assert.deepEqual(ids({ from: '2022-01-01', to: '2022-01-31' }), [1004, 1003, 1002]);
  assert.deepEqual(ids({ from: '2022-01-05', to: '2022-01-14' }), [1003, 1002]);
  assert.equal(dates.getFiscalYear('01/04/2022'), 'FY22-23');
});

test('Khata settlement adds numeric amounts and rejects invalid input', function () {
  var db = store.read();
  var result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(ledger.recordSettlement(db, 1, 'invalid').ok, false);
  assert.equal(result.customer.balance, 732.01);
});
