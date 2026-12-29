var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function products() {
  return [
    { id: 6, sku: 'DRY-001', name: 'A2 Gir Cow Ghee 500ml', stock: 1, reserved: 0 },
    { id: 11, sku: 'SPC-001', name: 'Byadgi Kashmiri Chilli Powder 500g', stock: 4, reserved: 3 },
    { id: 4, sku: 'OIL-001', name: 'Cold-Pressed Sunflower Oil 1L', stock: 22, reserved: 4 }
  ];
}

function pendingOrderDb() {
  return {
    products: products(),
    orders: [{
      id: 1007, status: 'pending', paymentMode: 'khata', customerId: 4, total: 1407,
      items: [{ id: 6, qty: 2 }, { id: 4, qty: 2 }]
    }],
    customers: [{
      id: 4, openingBalance: 1200, totalBilled: 1407, totalSettled: 1000, balance: 1607
    }]
  };
}

test('DRY-001 can sell its last jar and then shows zero available', function () {
  var stock = products();
  var items = [{ id: 6, qty: 1 }];
  assert.deepEqual(inventory.check(stock, items), { ok: true });
  inventory.reserve(stock, items);
  assert.equal(stock[0].stock, 0);
  assert.equal(inventory.getSellableStock(stock[0]), 0);
  assert.equal(inventory.check(stock, items).ok, false);
});

test('SPC-001 can sell its last packet while keeping three reserved', function () {
  var stock = products();
  var items = [{ id: 11, qty: 1 }];
  assert.deepEqual(inventory.check(stock, items), { ok: true });
  inventory.reserve(stock, items);
  assert.equal(stock[1].stock, 3);
  assert.equal(stock[1].reserved, 3);
  assert.equal(inventory.getSellableStock(stock[1]), 0);
});

test('Orders exceeding sellable stock are rejected without changing inventory', function () {
  var stock = products();
  var result = inventory.check(stock, [{ id: 11, qty: 2 }]);
  assert.equal(result.ok, false);
  assert.match(result.msg, /1 sellable available/);
  assert.deepEqual(stock, products());
});

test('Repeated lines for one SKU cannot exceed its combined sellable stock', function () {
  var stock = products();
  var items = [{ id: 4, qty: 10 }, { id: 4, qty: 9 }];
  assert.equal(inventory.check(stock, items).ok, false);
  assert.deepEqual(stock, products());
});

test('Cancelling #1007 restores two jars and two bottles, preserving reservations', function () {
  var db = pendingOrderDb();
  var result = orders.cancel(db, '1007', 'Customer cancelled');
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.equal(db.products[0].stock, 3);
  assert.equal(inventory.getSellableStock(db.products[0]), 3);
  assert.equal(db.products[2].stock, 24);
  assert.equal(inventory.getSellableStock(db.products[2]), 20);
  assert.equal(db.products[2].reserved, 4);
  assert.deepEqual(db.products[1], products()[1]);
  assert.equal(db.customers[0].balance, 200);
});

test('Cancelling #1007 twice restores stock and reverses the Khata charge only once', function () {
  var db = pendingOrderDb();
  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.equal(db.products[0].stock, 3);
  assert.equal(db.products[2].stock, 24);
  assert.equal(db.customers[0].totalBilled, 0);
  assert.equal(db.customers[0].balance, 200);
});

test('Cancelling a new order reverses its stock deduction for a reserved SKU', function () {
  var db = { products: products(), orders: [], nextOrderId: 1009 };
  var items = [{ id: 11, qty: 1 }];
  inventory.reserve(db.products, items);
  var order = orders.add(db, { items: items, status: 'pending' });
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.deepEqual(db.products, products());
});
