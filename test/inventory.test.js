var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function lineItem(qty) {
  return { id: 7, sku: 'RICE-7', name: 'Rice', hsn: '1006', price: 100, qty: qty };
}

test('accepts quantity 1 when sellable stock is 1', function () {
  var products = [{ id: 7, name: 'Rice', stock: 1, reserved: 0 }];
  assert.deepEqual(inventory.check(products, [lineItem(1)]), { ok: true });
});

test('CURRENT BEHAVIOUR: rejects quantity 2 when sellable stock is 1', function () {
  var products = [{ id: 7, name: 'Rice', stock: 1, reserved: 0 }];
  assert.equal(inventory.check(products, [lineItem(2)]).ok, false);
});

test('CURRENT BEHAVIOUR: accepts quantity 0 when sellable stock is 1', function () {
  var products = [{ id: 7, name: 'Rice', stock: 1, reserved: 0 }];
  assert.deepEqual(inventory.check(products, [lineItem(0)]), { ok: true });
});

test('stock 4 and reserved 3 allows a sale of 1', function () {
  var product = { id: 7, name: 'Rice', stock: 4, reserved: 3 };
  assert.equal(inventory.getSellableStock(product), 1);
  assert.equal(inventory.check([product], [lineItem(1)]).ok, true);
  assert.equal(inventory.check([product], [lineItem(2)]).ok, false);
});

test('reserve deducts stock and cancel restores it', function () {
  var product = { id: 7, name: 'Rice', stock: 4, reserved: 2 };
  var order = { id: 101, status: 'pending', paymentMode: 'cash', items: [lineItem(1)] };
  var db = { products: [product], orders: [order] };

  var beforeOrder = [product.stock, product.reserved];
  inventory.reserve(db.products, order.items);
  var afterReserve = [product.stock, product.reserved];
  var cancelled = orders.cancel(db, order.id, 'Test cancellation');
  var afterCancel = [product.stock, product.reserved];

  assert.equal(cancelled.ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual(beforeOrder, [4, 2]);
  assert.deepEqual(afterReserve, [3, 2]);
  assert.deepEqual(afterCancel, [4, 2]);
});

test('allows the last sellable unit and rejects any additional units', function () {
  var product = { id: 7, name: 'Rice', stock: 4, reserved: 3 };
  assert.deepEqual(inventory.check([product], [lineItem(1)]), { ok: true });
  assert.equal(inventory.check([product], [lineItem(2)]).ok, false);
});

test('counts repeated product lines against the same sellable stock', function () {
  var product = { id: 7, name: 'Rice', stock: 5, reserved: 2 };
  assert.equal(inventory.check([product], [lineItem(1), lineItem(2)]).ok, true);
  assert.equal(inventory.check([product], [lineItem(2), lineItem(2)]).ok, false);
});

test('returns cancelled items to stock exactly once', function () {
  var product = { id: 7, name: 'Rice', stock: 4, reserved: 3 };
  var order = { id: 101, status: 'pending', paymentMode: 'cash', items: [lineItem(1)] };
  var db = { products: [product], orders: [order] };

  inventory.reserve(db.products, order.items);
  assert.deepEqual([product.stock, product.reserved], [3, 3]);
  assert.equal(orders.cancel(db, order.id, 'Test cancellation').ok, true);
  assert.deepEqual([product.stock, product.reserved], [4, 3]);
  assert.equal(orders.cancel(db, order.id, 'Retry').ok, false);
  assert.deepEqual([product.stock, product.reserved], [4, 3]);
});
