var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, sku: 'SKU-1', name: 'Item', hsn: '1006', price: 100, stock: stock, reserved: reserved };
}
function line(qty) {
  return { id: 1, sku: 'SKU-1', name: 'Item', hsn: '1006', price: 100, qty: qty };
}
function state(p) { return { stock: p.stock, reserved: p.reserved }; }

test('CURRENT BEHAVIOUR: check one sellable unit with quantities one, two and zero', function () {
  var products = [product(1, 0)];
  assert.equal(inventory.check(products, [line(1)]).ok, true);
  assert.equal(inventory.check(products, [line(2)]).ok, false);
  assert.equal(inventory.check(products, [line(0)]).ok, true);
});
test('CURRENT BEHAVIOUR: reserved stock reduces sellable quantity', function () {
  var products = [product(4, 3)];
  assert.equal(inventory.getSellableStock(products[0]), 1);
  assert.equal(inventory.check(products, [line(1)]).ok, true);
  assert.equal(inventory.check(products, [line(2)]).ok, false);
});
test('CURRENT BEHAVIOUR: reserve and cancel pending order', function () {
  var p = product(4, 3);
  var items = [line(1)];
  var db = { products: [p], orders: [{ id: 10, status: 'pending', paymentMode: 'cash', items: items }] };
  assert.deepEqual(state(p), { stock: 4, reserved: 3 });
  inventory.reserve(db.products, items);
  assert.deepEqual(state(p), { stock: 3, reserved: 3 });
  assert.equal(orders.cancel(db, 10).ok, true);
  assert.deepEqual(state(p), { stock: 4, reserved: 3 });
  assert.equal(orders.cancel(db, 10).ok, false);
  assert.deepEqual(state(p), { stock: 4, reserved: 3 });
});

test('last sellable unit is purchasable and quantities cannot exceed availability', function () {
  var products = [product(4, 3)];
  assert.equal(inventory.check(products, [line(1)]).ok, true);
  assert.equal(inventory.check(products, [line(2)]).ok, false);
  assert.equal(inventory.check(products, [line(1), line(1)]).ok, false);
  assert.equal(inventory.check([product(4, 1)], [line(1), line(2)]).ok, true);
});
test('cancelling restores physical stock exactly once without changing reservations', function () {
  var p = product(4, 3);
  var items = [line(1)];
  var db = { products: [p], orders: [{ id: 10, status: 'pending', paymentMode: 'cash', items: items }] };
  inventory.reserve(db.products, items);
  assert.deepEqual(state(p), { stock: 3, reserved: 3 });
  assert.equal(orders.cancel(db, 10).ok, true);
  assert.deepEqual(state(p), { stock: 4, reserved: 3 });
  assert.equal(orders.cancel(db, 10).ok, false);
  assert.deepEqual(state(p), { stock: 4, reserved: 3 });
});
