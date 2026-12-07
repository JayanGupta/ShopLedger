'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

test('CURRENT BEHAVIOUR: inventory.check accepts a quantity equal to sellable stock', function () {
  var oneUnit = { id: 1, name: 'One unit', stock: 1, reserved: 0 };
  var oneOfFourHeld = { id: 2, name: 'Held stock', stock: 4, reserved: 3 };

  assert.deepEqual(inventory.check([oneUnit], [{ id: 1, qty: 1 }]), { ok: true });
  assert.deepEqual(inventory.check([oneOfFourHeld], [{ id: 2, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects quantities above sellable stock but accepts zero', function () {
  var product = { id: 3, name: 'Limited', stock: 1, reserved: 0 };

  assert.equal(inventory.check([product], [{ id: 3, qty: 2 }]).ok, false);
  assert.deepEqual(inventory.check([product], [{ id: 3, qty: 0 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: cancelling a reserved pending order restores stock exactly once', function () {
  var product = {
    id: 4,
    sku: 'SKU-4',
    name: 'Rice',
    hsn: '1006',
    price: 640,
    stock: 10,
    reserved: 2
  };
  // Match the line item shape constructed by routes/orders.js.
  var items = [{
    id: product.id,
    sku: product.sku,
    name: product.name,
    hsn: product.hsn,
    price: product.price,
    qty: 3
  }];
  var db = {
    products: [product],
    orders: [{
      id: 1001,
      status: 'pending',
      items: items,
      paymentMode: 'cash',
      total: 1920
    }]
  };

  var before = { stock: product.stock, reserved: product.reserved };
  inventory.reserve(db.products, items);
  var afterReserve = { stock: product.stock, reserved: product.reserved };
  var cancelled = orders.cancel(db, 1001, 'characterization');
  var afterCancel = { stock: product.stock, reserved: product.reserved };

  assert.deepEqual(before, { stock: 10, reserved: 2 });
  assert.deepEqual(afterReserve, { stock: 7, reserved: 2 });
  assert.equal(cancelled.ok, true);
  assert.equal(cancelled.order.status, 'cancelled');
  assert.deepEqual(afterCancel, { stock: 10, reserved: 2 });
  assert.equal(orders.cancel(db, 1001, 'again').ok, false);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, afterCancel);
});

test('CORRECT BEHAVIOUR: inventory.check allows exactly the remaining sellable quantity and rejects more', function () {
  var oneUnit = { id: 11, name: 'One unit', stock: 1, reserved: 0 };
  var oneOfFourHeld = { id: 12, name: 'Held stock', stock: 4, reserved: 3 };

  assert.deepEqual(inventory.check([oneUnit], [{ id: 11, qty: 1 }]), { ok: true });
  assert.deepEqual(inventory.check([oneUnit], [{ id: 11, qty: 2 }]).ok, false);
  assert.deepEqual(inventory.check([oneOfFourHeld], [{ id: 12, qty: 1 }]), { ok: true });
  assert.deepEqual(inventory.check([oneOfFourHeld], [{ id: 12, qty: 2 }]).ok, false);
});

test('CORRECT BEHAVIOUR: cancelling a pending order restores stock exactly once', function () {
  var product = {
    id: 13,
    sku: 'SKU-13',
    name: 'Rice',
    hsn: '1006',
    price: 640,
    stock: 10,
    reserved: 2
  };
  // Match the line item shape constructed by routes/orders.js.
  var items = [{
    id: product.id,
    sku: product.sku,
    name: product.name,
    hsn: product.hsn,
    price: product.price,
    qty: 3
  }];
  var db = {
    products: [product],
    orders: [{ id: 1002, status: 'pending', items: items, paymentMode: 'cash', total: 1920 }]
  };

  inventory.reserve(db.products, items);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, { stock: 7, reserved: 2 });
  assert.equal(orders.cancel(db, 1002, 'regression').ok, true);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, { stock: 10, reserved: 2 });
  assert.equal(orders.cancel(db, 1002, 'again').ok, false);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, { stock: 10, reserved: 2 });
});
