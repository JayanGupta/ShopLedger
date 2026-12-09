var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

test('FIXED BEHAVIOUR: inventory.check permits the last sellable unit and still permits zero quantity', function () {
  var products = [{ id: 1, name: 'Rice', stock: 4, reserved: 3 }];
  assert.equal(inventory.check(products, [{ id: 1, qty: 1 }]).ok, true);
  assert.equal(inventory.check(products, [{ id: 1, qty: 2 }]).ok, false);
  assert.equal(inventory.check(products, [{ id: 1, qty: 0 }]).ok, true);
});

test('FIXED BEHAVIOUR: cancelling an order restores physical stock', function () {
  var product = { id: 1, name: 'Rice', stock: 5, reserved: 0 };
  var items = [{ id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006', price: 100, qty: 2 }];
  var db = { products: [product], orders: [{ id: 10, status: 'pending', items: items }], customers: [] };
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, { stock: 5, reserved: 0 });
  inventory.reserve(db.products, items);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, { stock: 3, reserved: 0 });
  assert.equal(orders.cancel(db, 10, 'test').ok, true);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, { stock: 5, reserved: 0 });
});

test('a customer can buy the last sellable unit and cancellation restores stock once', function () {
  var product = { id: 1, name: 'Rice', stock: 4, reserved: 3 };
  assert.equal(inventory.check([product], [{ id: 1, qty: 1 }]).ok, true);
  assert.equal(inventory.check([product], [{ id: 1, qty: 2 }]).ok, false);
  var item = { id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006', price: 100, qty: 2 };
  var db = { products: [{ id: 1, name: 'Rice', stock: 5, reserved: 0 }], orders: [{ id: 10, status: 'pending', items: [item] }], customers: [] };
  inventory.reserve(db.products, [item]);
  assert.equal(orders.cancel(db, 10, 'test').ok, true);
  assert.equal(db.products[0].stock, 5);
  assert.equal(orders.cancel(db, 10, 'test').ok, false);
  assert.equal(db.products[0].stock, 5);
});
