var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, sku: 'RICE', name: 'Rice', hsn: '1006', price: 100,
    stock: stock, reserved: reserved };
}

function orderFixture() {
  var p = product(4, 3);
  var item = { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty: 1 };
  return { products: [p], orders: [{ id: 1001, status: 'pending', items: [item] }] };
}

test('CURRENT BEHAVIOUR: last sellable unit is accepted', function () {
  assert.equal(inventory.getSellableStock(product(1, 0)), 1);
  assert.equal(inventory.check([product(1, 0)], [{ id: 1, qty: 1 }]).ok, true);
  assert.equal(inventory.check([product(4, 3)], [{ id: 1, qty: 1 }]).ok, true);
});

test('CURRENT BEHAVIOUR: quantity above sellable is rejected', function () {
  assert.equal(inventory.check([product(1, 0)], [{ id: 1, qty: 2 }]).ok, false);
  assert.equal(inventory.check([product(4, 3)], [{ id: 1, qty: 2 }]).ok, false);
});

test('CURRENT BEHAVIOUR: zero quantity is accepted with stock available', function () {
  assert.equal(inventory.check([product(1, 0)], [{ id: 1, qty: 0 }]).ok, true);
});

test('CURRENT BEHAVIOUR: cancellation restores physical stock once', function () {
  var db = orderFixture();
  function counts() { return [db.products[0].stock, db.products[0].reserved]; }
  assert.deepEqual(counts(), [4, 3]);
  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual(counts(), [3, 3]);
  assert.equal(orders.cancel(db, 1001).ok, true);
  assert.deepEqual(counts(), [4, 3]);
  assert.equal(orders.cancel(db, 1001).ok, false);
  assert.deepEqual(counts(), [4, 3]);
});

test('Exact sellable quantity is allowed without overselling', function () {
  assert.equal(inventory.check([product(4, 3)], [{ id: 1, qty: 1 }]).ok, true);
  assert.equal(inventory.check([product(4, 3)], [{ id: 1, qty: 2 }]).ok, false);
  assert.equal(inventory.check([product(4, 3)], [{ id: 1, qty: 1 }, { id: 1, qty: 1 }]).ok, false);
});

test('Cancelling restores physical stock exactly once without releasing holds', function () {
  var db = orderFixture();
  inventory.reserve(db.products, db.orders[0].items);
  assert.equal(orders.cancel(db, 1001).ok, true);
  assert.deepEqual([db.products[0].stock, db.products[0].reserved], [4, 3]);
  assert.equal(orders.cancel(db, 1001).ok, false);
  assert.deepEqual([db.products[0].stock, db.products[0].reserved], [4, 3]);
});
