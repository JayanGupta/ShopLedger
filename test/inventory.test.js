'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function product(stock, reserved) {
  return {
    id: 7,
    sku: 'TEST-007',
    name: 'Test Product',
    hsn: '1006',
    price: 100,
    stock: stock,
    reserved: reserved
  };
}

function lineItem(qty) {
  // Match the line item shape created in routes/orders.js.
  return {
    id: 7,
    sku: 'TEST-007',
    name: 'Test Product',
    hsn: '1006',
    price: 100,
    qty: qty
  };
}

test('inventory.check permits qty equal to one sellable unit', function () {
  var result = inventory.check([product(1, 0)], [lineItem(1)]);
  assert.deepStrictEqual(result, { ok: true });
});

test('inventory.check rejects qty above one sellable unit', function () {
  var result = inventory.check([product(1, 0)], [lineItem(2)]);
  assert.equal(result.ok, false);
});

test('inventory.check permits qty zero when one unit is sellable', function () {
  var result = inventory.check([product(1, 0)], [lineItem(0)]);
  assert.deepStrictEqual(result, { ok: true });
});

test('inventory.check permits all one remaining unit after reservations', function () {
  var result = inventory.check([product(4, 3)], [lineItem(1)]);
  assert.deepStrictEqual(result, { ok: true });
});

test('reserve then cancel restores pending order stock and preserves reserved quantity', function () {
  var p = product(5, 2);
  var item = lineItem(1);
  var db = {
    products: [p],
    orders: [{
      id: 101,
      status: 'pending',
      paymentMode: 'cash',
      items: [item]
    }]
  };

  var before = { stock: p.stock, reserved: p.reserved };
  inventory.reserve(db.products, db.orders[0].items);
  var afterReserve = { stock: p.stock, reserved: p.reserved };
  var result = orders.cancel(db, 101, 'test cancel');
  var afterCancel = { stock: p.stock, reserved: p.reserved };

  assert.deepStrictEqual(before, { stock: 5, reserved: 2 });
  assert.deepStrictEqual(afterReserve, { stock: 4, reserved: 2 });
  assert.equal(result.ok, true);
  assert.deepStrictEqual(afterCancel, { stock: 5, reserved: 2 });
});

test('Inventory permits exactly remaining sellable stock and rejects quantities above it', function () {
  assert.deepStrictEqual(inventory.check([product(1, 0)], [lineItem(1)]), { ok: true });
  assert.equal(inventory.check([product(1, 0)], [lineItem(2)]).ok, false);
  assert.deepStrictEqual(inventory.check([product(4, 3)], [lineItem(1)]), { ok: true });
  assert.equal(inventory.check([product(4, 3)], [lineItem(2)]).ok, false);
  assert.deepStrictEqual(inventory.check([product(1, 0)], [lineItem(0)]), { ok: true });
});

test('Cancelling a pending order restores stock exactly once', function () {
  var p = product(5, 2);
  var db = {
    products: [p],
    orders: [{
      id: 102,
      status: 'pending',
      paymentMode: 'cash',
      items: [lineItem(1)]
    }]
  };

  inventory.reserve(db.products, db.orders[0].items);
  assert.deepStrictEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 2 });

  var firstCancel = orders.cancel(db, 102, 'restore once');
  assert.equal(firstCancel.ok, true);
  assert.deepStrictEqual({ stock: p.stock, reserved: p.reserved }, { stock: 5, reserved: 2 });

  var secondCancel = orders.cancel(db, 102, 'must not restore twice');
  assert.equal(secondCancel.ok, false);
  assert.deepStrictEqual({ stock: p.stock, reserved: p.reserved }, { stock: 5, reserved: 2 });
});
