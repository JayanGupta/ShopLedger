var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, sku: 'RICE-1', name: 'Rice', hsn: '1006', price: 100, stock: stock, reserved: reserved };
}

function orderLine(p, qty) {
  // Match the item snapshot saved by POST /api/orders.
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty: qty };
}

function stockCounts(p) {
  return { stock: p.stock, reserved: p.reserved };
}

test('CURRENT BEHAVIOUR: one sellable unit allows qty 1', function () {
  var p = product(1, 0);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [orderLine(p, 1)]).ok, true);
});

test('CURRENT BEHAVIOUR: one sellable unit rejects qty 2', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [orderLine(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: one sellable unit rejects qty 0', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [orderLine(p, 0)]).ok, false);
});

test('CURRENT BEHAVIOUR: stock 4 with 3 reserved allows only one unit', function () {
  var p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [orderLine(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [orderLine(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores physical stock', function () {
  var p = product(4, 3);
  var db = {
    products: [p],
    orders: [{ id: 101, status: 'pending', paymentMode: 'cash', items: [orderLine(p, 1)] }]
  };

  assert.deepEqual(stockCounts(p), { stock: 4, reserved: 3 });
  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual(stockCounts(p), { stock: 3, reserved: 3 });
  assert.equal(orders.cancel(db, 101, 'Test cancellation').ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.deepEqual(stockCounts(p), { stock: 4, reserved: 3 });
});

test('allows the last sellable unit and restores it exactly once', function () {
  var p = product(4, 3);
  var line = orderLine(p, 1);
  var db = {
    products: [p],
    orders: [{ id: 101, status: 'pending', paymentMode: 'cash', items: [line] }]
  };

  assert.equal(inventory.check(db.products, [line]).ok, true);
  assert.equal(inventory.check(db.products, [orderLine(p, 2)]).ok, false);
  inventory.reserve(db.products, [line]);
  assert.deepEqual(stockCounts(p), { stock: 3, reserved: 3 });
  assert.equal(inventory.check(db.products, [line]).ok, false);

  assert.equal(orders.cancel(db, 101, 'First cancellation').ok, true);
  assert.deepEqual(stockCounts(p), { stock: 4, reserved: 3 });
  assert.equal(orders.cancel(db, 101, 'Second cancellation').ok, false);
  assert.deepEqual(stockCounts(p), { stock: 4, reserved: 3 });
});
