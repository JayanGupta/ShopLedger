var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

test('FIXED BEHAVIOUR: inventory.check accepts qty 1 when sellable stock is 1', function () {
  var result = inventory.check([{ id: 1, name: 'Item', stock: 1, reserved: 0 }], [{ id: 1, qty: 1 }]);
  assert.equal(result.ok, true);
});

test('CURRENT BEHAVIOUR: inventory.check rejects qty 2 when sellable stock is 1', function () {
  var result = inventory.check([{ id: 1, name: 'Item', stock: 1, reserved: 0 }], [{ id: 1, qty: 2 }]);
  assert.equal(result.ok, false);
});

test('CURRENT BEHAVIOUR: inventory.check accepts qty 0 when sellable stock is 1', function () {
  var result = inventory.check([{ id: 1, name: 'Item', stock: 1, reserved: 0 }], [{ id: 1, qty: 0 }]);
  assert.equal(result.ok, true);
});

test('FIXED BEHAVIOUR: inventory.check accepts qty 1 when stock 4 has reserved 3', function () {
  var result = inventory.check([{ id: 1, name: 'Item', stock: 4, reserved: 3 }], [{ id: 1, qty: 1 }]);
  assert.equal(result.ok, true);
});

test('FIXED BEHAVIOUR: reserve then cancel pending route-shaped line restores physical stock once', function () {
  var product = { id: 7, sku: 'SKU-7', name: 'Item', hsn: '1006', price: 10, stock: 4, reserved: 3 };
  var line = { id: product.id, sku: product.sku, name: product.name, hsn: product.hsn, price: product.price, qty: 1 };
  var db = {
    products: [product],
    orders: [{ id: 12, status: 'pending', paymentMode: 'cash', items: [line], total: 10 }]
  };

  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, { stock: 4, reserved: 3 });
  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, { stock: 3, reserved: 3 });

  var result = orders.cancel(db, 12, 'test');
  assert.equal(result.ok, true);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, { stock: 4, reserved: 3 });
});

test('FIXED BEHAVIOUR: sells the last sellable unit and cancellation restores it exactly once', function () {
  var product = { id: 7, sku: 'SKU-7', name: 'Item', hsn: '1006', price: 10, stock: 6, reserved: 2 };
  var line = { id: product.id, sku: product.sku, name: product.name, hsn: product.hsn, price: product.price, qty: 4 };
  var db = {
    products: [product],
    orders: [{ id: 13, status: 'pending', paymentMode: 'cash', items: [line], total: 40 }]
  };

  assert.equal(inventory.check(db.products, [line]).ok, true);
  inventory.reserve(db.products, [line]);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, { stock: 2, reserved: 2 });
  assert.equal(orders.cancel(db, 13, 'test').ok, true);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, { stock: 6, reserved: 2 });
  assert.equal(orders.cancel(db, 13, 'again').ok, false);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, { stock: 6, reserved: 2 });
});

