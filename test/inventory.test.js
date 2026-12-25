var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function products() {
  return [
    { id: 6, name: 'Ghee', stock: 1, reserved: 0 },
    { id: 11, name: 'Chilli powder', stock: 4, reserved: 3 },
    { id: 4, name: 'Sunflower oil', stock: 22, reserved: 4 }
  ];
}

test('checkout can sell the last unit of DRY-001 and SPC-001 without touching reservations', function () {
  var stock = products();
  var items = [{ id: 6, qty: 1 }, { id: 11, qty: 1 }];
  assert.equal(inventory.check(stock, items).ok, true);
  inventory.reserve(stock, items);
  assert.deepEqual(stock.map(p => p.stock), [0, 3, 22]);
  assert.deepEqual(stock.map(p => p.reserved), [0, 3, 4]);
  for (var item of items) {
    assert.equal(inventory.check(stock, [item]).ok, false);
  }
  inventory.release(stock, items);
  assert.deepEqual(stock, products());
});

test('quantities above sellable stock and unknown products fail without mutations', function () {
  var stock = products();
  assert.equal(inventory.check(stock, [{ id: 11, qty: 2 }]).ok, false);
  assert.equal(inventory.check(stock, [{ id: 99, qty: 1 }]).ok, false);
  assert.deepEqual(stock, products());
});

test('repeated lines share the same sellable limit', function () {
  var stock = products();
  var lines = [{ id: 4, qty: 9 }, { id: 4, qty: 9 }];
  assert.equal(inventory.check(stock, lines).ok, true);
  lines[1].qty = 10;
  assert.equal(inventory.check(stock, lines).ok, false);
  assert.deepEqual(stock, products());
});

test('cancelling pending order 1007 restores physical stock and reverses Khata exactly once', function () {
  var db = {
    products: products(),
    orders: [{
      id: 1007, status: 'pending', paymentMode: 'khata', customerId: 4, total: 1407,
      items: [{ id: 6, qty: 2 }, { id: 4, qty: 2 }]
    }],
    customers: [{ id: 4, totalBilled: 1407, totalSettled: 1000, openingBalance: 1200 }]
  };
  var result = orders.cancel(db, '1007', 'Customer request');
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.equal(result.order.cancelReason, 'Customer request');
  assert.deepEqual(db.products.map(p => p.stock), [3, 4, 24]);
  assert.deepEqual(db.products.map(p => p.reserved), [0, 3, 4]);
  assert.equal(db.customers[0].balance, 200);
  var after = JSON.stringify(db);
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.equal(JSON.stringify(db), after);
});
