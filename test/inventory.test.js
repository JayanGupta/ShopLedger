'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 7, sku: 'SKU-7', name: 'Test product', hsn: '1006', price: 10, stock: stock, reserved: reserved };
}

function routeLine(qty) {
  return { id: 7, sku: 'SKU-7', name: 'Test product', hsn: '1006', price: 10, qty: qty };
}

test('A sale of the last sellable unit is allowed', function () {
  var result = inventory.check([product(1, 0)], [routeLine(1)]);
  assert.equal(result.ok, true);
});

test('CURRENT BEHAVIOUR: qty 2 is rejected when sellable stock is 1', function () {
  var result = inventory.check([product(1, 0)], [routeLine(2)]);
  assert.equal(result.ok, false);
  assert.match(result.msg, /1 sellable available/);
});

test('CURRENT BEHAVIOUR: qty 0 passes inventory.check directly', function () {
  assert.deepEqual(inventory.check([product(1, 0)], [routeLine(0)]), { ok: true });
});

test('Reserved units reduce availability while the exact remaining sellable qty is allowed', function () {
  assert.equal(inventory.getSellableStock(product(4, 3)), 1);
  var result = inventory.check([product(4, 3)], [routeLine(1)]);
  assert.equal(result.ok, true);
});

test('Cancelling a pending route-shaped order restores physical stock and preserves reservations', function () {
  var p = product(8, 3);
  var line = routeLine(2);
  var db = {
    products: [p],
    orders: [{ id: 42, status: 'pending', items: [line], paymentMode: 'cash', total: 20 }],
    customers: []
  };

  var before = { stock: p.stock, reserved: p.reserved };
  inventory.reserve(db.products, [line]);
  var afterReserve = { stock: p.stock, reserved: p.reserved };
  var cancelResult = orders.cancel(db, 42, 'test cancellation');
  var afterCancel = { stock: p.stock, reserved: p.reserved };

  assert.deepEqual(before, { stock: 8, reserved: 3 });
  assert.deepEqual(afterReserve, { stock: 6, reserved: 3 });
  assert.equal(cancelResult.ok, true);
  assert.deepEqual(afterCancel, { stock: 8, reserved: 3 });
  assert.equal(db.orders[0].status, 'cancelled');
});

test('Exactly the remaining sellable quantity is accepted, but more is rejected', function () {
  var reservedProduct = product(4, 3);
  assert.deepEqual(inventory.check([reservedProduct], [routeLine(1)]), { ok: true });
  var overLimit = inventory.check([reservedProduct], [routeLine(2)]);
  assert.equal(overLimit.ok, false);
});

test('Cancelling a reserved order restores stock exactly once', function () {
  var p = product(8, 3);
  var line = routeLine(2);
  var db = {
    products: [p],
    orders: [{ id: 43, status: 'pending', items: [line], paymentMode: 'cash', total: 20 }],
    customers: []
  };

  inventory.reserve(db.products, [line]);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 6, reserved: 3 });
  assert.equal(orders.cancel(db, 43, 'correct-behavior test').ok, true);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 8, reserved: 3 });
  assert.equal(orders.cancel(db, 43, 'duplicate attempt').ok, false);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 8, reserved: 3 });
});
