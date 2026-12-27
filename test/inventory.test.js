var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function fixture() {
  var product = {
    id: 1, sku: 'SKU-1', name: 'Rice', hsn: '1006',
    price: 640, stock: 4, reserved: 3
  };
  var item = {
    id: product.id, sku: product.sku, name: product.name,
    hsn: product.hsn, price: product.price, qty: 1
  };
  var order = { id: 1001, status: 'pending', paymentMode: 'cash', items: [item] };
  return { products: [product], orders: [order] };
}

test('CURRENT BEHAVIOUR: accepts the last sellable unit and rejects excess or zero', function () {
  var db = fixture();
  assert.equal(inventory.getSellableStock(db.products[0]), 1);
  assert.deepEqual(inventory.check(db.products, [{ id: 1, qty: 1 }]), { ok: true });
  assert.deepEqual(inventory.check(db.products, [{ id: 1, qty: 2 }]), {
    ok: false, msg: 'Rice is out of stock (1 sellable available)'
  });
  assert.equal(inventory.check(db.products, [{ id: 1, qty: 0 }]).ok, false);
});

test('CURRENT BEHAVIOUR: cancellation restores physical stock and preserves reservations', function () {
  var db = fixture();
  var product = db.products[0];
  assert.deepEqual([product.stock, product.reserved], [4, 3]);
  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual([product.stock, product.reserved], [3, 3]);
  var result = orders.cancel(db, 1001);
  assert.equal(result.ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.deepEqual([product.stock, product.reserved], [4, 3]);
  assert.equal(orders.cancel(db, 1001).ok, false);
  assert.deepEqual([product.stock, product.reserved], [4, 3]);
});

test('INVENTORY: permits exactly sellable stock and rejects excess across lines', function () {
  var db = fixture();
  assert.equal(inventory.check(db.products, [{ id: 1, qty: 1 }]).ok, true);
  assert.equal(inventory.check(db.products, [{ id: 1, qty: 2 }]).ok, false);
  assert.equal(inventory.check(db.products, [{ id: 1, qty: 1 }, { id: 1, qty: 1 }]).ok, false);
  assert.equal(inventory.check(db.products, [{ id: 1, qty: 0 }]).ok, false);
});

test('INVENTORY: cancellation restores physical stock once and preserves reservations', function () {
  var db = fixture();
  var product = db.products[0];
  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual([product.stock, product.reserved], [3, 3]);
  assert.equal(orders.cancel(db, 1001).ok, true);
  assert.deepEqual([product.stock, product.reserved], [4, 3]);
  assert.equal(orders.cancel(db, 1001).ok, false);
  assert.deepEqual([product.stock, product.reserved], [4, 3]);
});
