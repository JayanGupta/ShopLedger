var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

test('CURRENT BEHAVIOUR: check accepts the last sellable unit and zero', function () {
  var products = [{ id: 1, name: 'Tea', stock: 1, reserved: 0 }];
  var rejection = { ok: false, msg: 'Tea is out of stock (1 sellable available)' };
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 2 }]), rejection);
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 0 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: reserved units reduce the checked quantity', function () {
  var products = [{ id: 1, name: 'Tea', stock: 4, reserved: 3 }];
  assert.equal(inventory.getSellableStock(products[0]), 1);
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: cancellation restores stock and leaves reserved unchanged', function () {
  var product = { id: 1, sku: 'T1', name: 'Tea', hsn: '0902', price: 10, stock: 4, reserved: 3 };
  var items = [{ id: 1, sku: 'T1', name: 'Tea', hsn: '0902', price: 10, qty: 1 }];
  var db = { products: [product], orders: [{ id: 1, status: 'pending', items: items }] };
  var snapshots = [];
  function record() {
    snapshots.push({ stock: product.stock, reserved: product.reserved });
  }
  record();
  inventory.reserve(db.products, items);
  record();
  assert.equal(orders.cancel(db, 1).ok, true);
  record();
  assert.deepEqual(snapshots, [
    { stock: 4, reserved: 3 },
    { stock: 3, reserved: 3 },
    { stock: 4, reserved: 3 }
  ]);
});

test('selling accepts exactly the remaining sellable quantity and rejects excess', function () {
  var products = [{ id: 1, name: 'Tea', stock: 4, reserved: 3 }];
  assert.equal(inventory.check(products, [{ id: 1, qty: 1 }]).ok, true);
  assert.equal(inventory.check(products, [{ id: 1, qty: 2 }]).ok, false);
  assert.equal(inventory.check(products, [{ id: 1, qty: 1 }, { id: 1, qty: 1 }]).ok, false);
});

test('cancelling restores deducted stock exactly once', function () {
  var product = { id: 1, sku: 'T1', name: 'Tea', hsn: '0902', price: 10, stock: 4, reserved: 3 };
  var items = [{ id: 1, sku: 'T1', name: 'Tea', hsn: '0902', price: 10, qty: 1 }];
  var db = { products: [product], orders: [{ id: 1, status: 'pending', items: items }] };
  inventory.reserve(db.products, items);
  assert.equal(product.stock, 3);
  assert.equal(orders.cancel(db, 1).ok, true);
  assert.equal(product.stock, 4);
  assert.equal(product.reserved, 3);
  assert.equal(orders.cancel(db, 1).ok, false);
  assert.equal(product.stock, 4);
  assert.equal(product.reserved, 3);
});
