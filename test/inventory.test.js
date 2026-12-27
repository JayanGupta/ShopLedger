'use strict';

var test = require('node:test');
var assert = require('node:assert');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

test('CURRENT BEHAVIOUR: inventory.check allows buying exactly the last sellable unit', function () {
  var products = [{ id: 7, name: 'Flour', stock: 1, reserved: 0 }];

  assert.deepStrictEqual(inventory.check(products, [{ id: 7, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects quantity two and allows quantity zero against sellable one', function () {
  var products = [{ id: 7, name: 'Flour', stock: 1, reserved: 0 }];

  assert.strictEqual(inventory.check(products, [{ id: 7, qty: 2 }]).ok, false);
  assert.deepStrictEqual(inventory.check(products, [{ id: 7, qty: 0 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: reserved stock is excluded and exact sellable quantity is allowed', function () {
  var products = [{ id: 7, name: 'Flour', stock: 4, reserved: 3 }];

  assert.deepStrictEqual(inventory.check(products, [{ id: 7, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores stock and preserves reserved units', function () {
  var product = { id: 7, sku: 'FLR-7', name: 'Flour', hsn: '1101', price: 40, stock: 5, reserved: 1 };
  var db = {
    products: [product],
    orders: [{
      id: 1012,
      status: 'pending',
      paymentMode: 'cash',
      items: [{ id: 7, sku: 'FLR-7', name: 'Flour', hsn: '1101', price: 40, qty: 2 }]
    }]
  };

  var before = { stock: product.stock, reserved: product.reserved };
  inventory.reserve(db.products, db.orders[0].items);
  var afterReserve = { stock: product.stock, reserved: product.reserved };
  var result = orders.cancel(db, 1012, 'Customer cancelled');
  var afterCancel = { stock: product.stock, reserved: product.reserved };

  assert.deepStrictEqual(before, { stock: 5, reserved: 1 });
  assert.deepStrictEqual(afterReserve, { stock: 3, reserved: 1 });
  assert.strictEqual(result.ok, true);
  assert.deepStrictEqual(afterCancel, { stock: 5, reserved: 1 });
});

test('a customer can buy exactly the remaining sellable quantity, but not more', function () {
  var products = [{ id: 7, name: 'Flour', stock: 1, reserved: 0 }];

  assert.deepStrictEqual(inventory.check(products, [{ id: 7, qty: 1 }]), { ok: true });
  assert.strictEqual(inventory.check(products, [{ id: 7, qty: 2 }]).ok, false);
});

test('cancelling a pending order restores its stock exactly once', function () {
  var product = { id: 7, sku: 'FLR-7', name: 'Flour', hsn: '1101', price: 40, stock: 5, reserved: 1 };
  var db = {
    products: [product],
    orders: [{
      id: 1012,
      status: 'pending',
      paymentMode: 'cash',
      items: [{ id: 7, sku: 'FLR-7', name: 'Flour', hsn: '1101', price: 40, qty: 2 }]
    }]
  };

  inventory.reserve(db.products, db.orders[0].items);
  assert.strictEqual(product.stock, 3);

  assert.strictEqual(orders.cancel(db, 1012, 'Customer cancelled').ok, true);
  assert.deepStrictEqual({ stock: product.stock, reserved: product.reserved }, { stock: 5, reserved: 1 });
  assert.deepStrictEqual(orders.cancel(db, 1012, 'Customer cancelled'), {
    ok: false, error: 'Order #1012 is already cancelled'
  });
  assert.deepStrictEqual({ stock: product.stock, reserved: product.reserved }, { stock: 5, reserved: 1 });
});
