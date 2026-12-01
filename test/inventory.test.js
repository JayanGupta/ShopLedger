var assert = require('node:assert/strict');
var test = require('node:test');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function productFixture() {
  return { id: 7, name: 'Fixture product', stock: 10, reserved: 3 };
}

function orderFixture() {
  var items = [{ id: 7, qty: 2 }];
  var db = {
    products: [productFixture()],
    orders: [{
      id: 42,
      status: 'completed',
      paymentMode: 'khata',
      customerId: 1,
      total: 20,
      items: items
    }],
    customers: [{ id: 1, openingBalance: 5, totalBilled: 40, totalSettled: 0, balance: 45 }]
  };
  inventory.reserve(db.products, items);
  return db;
}

test('stock check accepts a quantity below sellable stock', function () {
  assert.equal(inventory.check([productFixture()], [{ id: 7, qty: 6 }]).ok, true);
});

test('stock check accepts a quantity exactly equal to sellable stock', function () {
  assert.equal(inventory.check([productFixture()], [{ id: 7, qty: 7 }]).ok, true);
});

test('stock check rejects a quantity above sellable stock even if physical stock covers it', function () {
  assert.equal(inventory.check([productFixture()], [{ id: 7, qty: 8 }]).ok, false);
});

test('stock check applies the sellable limit across all lines for the same product', function () {
  var products = [productFixture()];
  assert.equal(inventory.check(products, [{ id: 7, qty: 3 }, { id: '7', qty: 4 }]).ok, true);
  assert.equal(inventory.check(products, [{ id: 7, qty: 4 }, { id: '7', qty: 4 }]).ok, false);
});

test('cancelling an order restores physical stock and preserves wholesale reservations', function () {
  var db = orderFixture();
  assert.equal(db.products[0].stock, 8);

  var result = orders.cancel(db, 42, 'Fixture cancellation');

  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.equal(db.products[0].stock, 10);
  assert.equal(db.products[0].reserved, 3);
});

test('cancelling twice rejects the second request without changing stock, order, or Khata again', function () {
  var db = orderFixture();
  assert.equal(orders.cancel(db, 42, 'First cancellation').ok, true);
  assert.equal(db.customers[0].totalBilled, 20);
  assert.equal(db.customers[0].balance, 25);
  var afterFirst = structuredClone(db);

  var result = orders.cancel(db, 42, 'Second cancellation');

  assert.equal(result.ok, false);
  assert.match(result.error, /already cancelled/);
  assert.deepEqual(db, afterFirst);
});
