var assert = require('node:assert/strict');
var test = require('node:test');

var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function product(overrides) {
  return Object.assign({
    id: 1,
    name: 'Rice',
    stock: 10,
    reserved: 2,
    price: 100
  }, overrides || {});
}

test('sellable stock is non-negative and excludes quote reservations', function () {
  assert.equal(inventory.getSellableStock(product()), 8);
  assert.equal(inventory.getSellableStock(product({ stock: 4, reserved: 9 })), 0);
  assert.equal(inventory.getSellableStock(product({ stock: 10, reserved: -3 })), 10);
  assert.equal(inventory.getSellableStock(product({ stock: '10', reserved: '3' })), 7);
});

test('stock check allows selling exactly all sellable units', function () {
  var products = [product({ stock: 10, reserved: 2 })];
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 8 }]), { ok: true });
  assert.deepEqual(inventory.check([product({ stock: 8, reserved: 0 })], [{ id: 1, qty: 8 }]), { ok: true });
});

test('stock check sums duplicate product lines before allowing an order', function () {
  var products = [product({ stock: 10, reserved: 2 })];

  assert.equal(inventory.check(products, [
    { id: 1, qty: 5 },
    { id: 1, qty: 4 }
  ]).ok, false);

  assert.equal(inventory.check(products, [
    { id: 1, qty: 3 },
    { id: 1, qty: 5 }
  ]).ok, true);
});

test('stock check rejects invalid quantities and does not mutate stock', function () {
  var products = [product({ stock: 10, reserved: 2 })];

  [0, -1, 1.5, 'not-a-number'].forEach(function (qty) {
    assert.equal(inventory.check(products, [{ id: 1, qty: qty }]).ok, false);
    var result = inventory.reserve(products, [{ id: 1, qty: qty }]);
    assert.equal(result.ok, false);
    assert.equal(products[0].stock, 10);
  });
});

test('reserve deducts physical stock only after a valid aggregate check', function () {
  var products = [product({ stock: 10, reserved: 2 })];
  var result = inventory.reserve(products, [
    { id: 1, qty: 3 },
    { id: 1, qty: 5 }
  ]);

  assert.equal(result.ok, true);
  assert.equal(products[0].stock, 2);
  assert.equal(products[0].reserved, 2);
  assert.equal(inventory.getSellableStock(products[0]), 0);
});

test('release reduces quote reservations without changing physical stock', function () {
  var products = [product({ stock: 10, reserved: 3 })];

  inventory.release(products, [{ productId: 1, qty: 2 }]);

  assert.equal(products[0].stock, 10);
  assert.equal(products[0].reserved, 1);
});

test('cancel restores physical stock from order item ids exactly once', function () {
  var db = {
    products: [product({ stock: 6, reserved: 2 })],
    orders: [{
      id: 45,
      status: 'completed',
      paymentMode: 'cash',
      items: [{ id: 1, qty: 4 }],
      total: 400
    }]
  };

  var cancelled = orders.cancel(db, 45, 'customer request');
  assert.equal(cancelled.ok, true);
  assert.equal(db.products[0].stock, 10);
  assert.equal(db.products[0].reserved, 2);

  var repeated = orders.cancel(db, 45, 'duplicate request');
  assert.equal(repeated.ok, false);
  assert.equal(db.products[0].stock, 10);
});

