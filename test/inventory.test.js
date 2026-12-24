var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, sku: 'SKU', name: 'Product', hsn: '1006', price: 10, stock: stock, reserved: reserved };
}
function line(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty: qty };
}
function snapshot(p) { return { stock: p.stock, reserved: p.reserved }; }

test('last sellable unit is allowed', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
});
test('CURRENT BEHAVIOUR: more than sellable is rejected', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});
test('CURRENT BEHAVIOUR: zero quantity passes when one is sellable', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 0)]).ok, true);
});
test('reserved stock leaves one sellable and last unit allowed', function () {
  var p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
});
test('cancelling pending order restores physical stock once', function () {
  var p = product(4, 3);
  var items = [line(p, 1)];
  var db = { products: [p], orders: [{ id: 10, status: 'pending', paymentMode: 'cash', items: items }] };
  assert.deepEqual(snapshot(p), { stock: 4, reserved: 3 });
  inventory.reserve(db.products, items);
  assert.deepEqual(snapshot(p), { stock: 3, reserved: 3 });
  assert.equal(orders.cancel(db, 10).ok, true);
  assert.deepEqual(snapshot(p), { stock: 4, reserved: 3 });
  assert.equal(orders.cancel(db, 10).ok, false);
  assert.deepEqual(snapshot(p), { stock: 4, reserved: 3 });
});

test('correct behavior: exact sellable quantity and single restoration', function () {
  var p = product(4, 3);
  var items = [line(p, 1)];
  var db = { products: [p], orders: [{ id: 10, status: 'pending', paymentMode: 'cash', items: items }] };
  assert.equal(inventory.check(db.products, items).ok, true);
  assert.equal(inventory.check(db.products, [line(p, 2)]).ok, false);
  inventory.reserve(db.products, items);
  assert.equal(orders.cancel(db, 10).ok, true);
  assert.deepEqual(snapshot(p), { stock: 4, reserved: 3 });
  assert.equal(orders.cancel(db, 10).ok, false);
  assert.deepEqual(snapshot(p), { stock: 4, reserved: 3 });
});

test('correct behavior: repeated product lines cannot exceed sellable stock', function () {
  var p = product(4, 3);
  assert.equal(inventory.check([p], [line(p, 1), line(p, 1)]).ok, false);
});
