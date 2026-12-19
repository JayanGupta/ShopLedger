'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

test('DRY-001 can sell its last jar but cannot sell two', function () {
  var ghee = { id: 1, sku: 'DRY-001', stock: 1, reserved: 0 };
  assert.equal(inventory.check([ghee], [{ id: 1, qty: 1 }]).ok, true);
  assert.equal(inventory.check([ghee], [{ id: 1, qty: 2 }]).ok, false);
});

test('SPC-001 can sell the one packet outside wholesale reservations', function () {
  var chilli = { id: 2, sku: 'SPC-001', stock: 4, reserved: 3 };
  assert.equal(inventory.getSellableStock(chilli), 1);
  assert.equal(inventory.check([chilli], [{ id: 2, qty: 1 }]).ok, true);
  assert.equal(inventory.check([chilli], [{ id: 2, qty: 2 }]).ok, false);
});

test('check accepts quantities below or equal to a multi-unit limit', function () {
  var products = [{ id: 1, stock: 10, reserved: 3 }];
  assert.equal(inventory.check(products, [{ id: 1, qty: 6 }]).ok, true);
  assert.equal(inventory.check(products, [{ id: 1, qty: 7 }]).ok, true);
  assert.equal(inventory.check(products, [{ id: 1, qty: 8 }]).ok, false);
});

test('check rejects unknown, depleted and fully reserved stock', function () {
  var products = [
    { id: 1, stock: 0 },
    { id: 2, stock: 3, reserved: 3 },
    { id: 3, stock: 1, reserved: 2 }
  ];
  [1, 2, 3, 4].forEach(function (id) {
    assert.equal(inventory.check(products, [{ id: id, qty: 1 }]).ok, false);
  });
});

test('repeated lines for one product share its sellable limit', function () {
  var products = [{ id: 1, stock: 4, reserved: 2 }];
  var items = [{ id: 1, qty: 1 }, { id: 1, qty: 1 }];
  assert.equal(inventory.check(products, items).ok, true);
  items.push({ id: 1, qty: 1 });
  assert.equal(inventory.check(products, items).ok, false);
});

test('cancelling pending order #1007 restores both products exactly once', function () {
  var items = [{ id: 1, qty: 2 }, { id: 2, qty: 2 }];
  var order = { id: 1007, status: 'pending', paymentMode: 'cash', items: items };
  var db = {
    products: [
      { id: 1, name: 'Ghee', stock: 3, reserved: 0 },
      { id: 2, name: 'Sunflower oil', stock: 6, reserved: 3 }
    ],
    orders: [order]
  };
  var before = db.products.map(function (p) { return Object.assign({}, p); });

  inventory.reserve(db.products, items);
  assert.equal(db.products[0].stock, 1);
  assert.equal(db.products[1].stock, 4);

  assert.equal(orders.cancel(db, 1007, 'Test cancellation').ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual(db.products, before);
  assert.equal(orders.cancel(db, 1007, 'Repeated cancellation').ok, false);
  assert.deepEqual(db.products, before);
});

test('Khata cancellation restores stock and reverses the debit only once', function () {
  var db = {
    products: [{ id: 1, stock: 0, reserved: 0 }],
    customers: [{ id: 2, totalBilled: 500, totalSettled: 50, balance: 450 }],
    orders: [{
      id: 1008, status: 'completed', paymentMode: 'khata', customerId: 2,
      items: [{ id: 1, qty: 1 }], total: 100
    }]
  };
  assert.equal(orders.cancel(db, 1008).ok, true);
  assert.equal(orders.cancel(db, 1008).ok, false);
  assert.equal(db.products[0].stock, 1);
  assert.equal(db.customers[0].totalBilled, 400);
  assert.equal(db.customers[0].balance, 350);
});

// Exercise the mounted router's POST paths without opening a port.
function post(path, body) {
  var router = require('../routes/orders');
  return new Promise(function (resolve, reject) {
    var response = {
      statusCode: 200,
      status: function (code) { this.statusCode = code; return this; },
      json: function (data) { resolve({ status: this.statusCode, data: data }); }
    };
    router({ method: 'POST', url: path, body: body }, response, function (err) {
      reject(err || new Error('No POST handler for ' + path));
    });
  });
}

test('order routes persist only the final-unit sale and its first cancellation', async function (t) {
  var store = require('../lib/store');
  var db = {
    products: [
      { id: 1, name: 'Ghee', price: 100, hsn: '0405', stock: 1, reserved: 0 },
      { id: 2, name: 'Spice', price: 50, hsn: '0904', stock: 4, reserved: 3 }
    ],
    customers: [{ id: 7, name: 'Test', totalBilled: 100, totalSettled: 50, balance: 50 }],
    orders: [],
    nextOrderId: 1001
  };
  var original = structuredClone(db);
  t.mock.method(store, 'read', function () { return db; });
  var write = t.mock.method(store, 'write', function () {});
  t.mock.method(store, 'appendAudit', function () {});

  var cart = {
    customerId: 7, paymentMode: 'khata', status: 'pending',
    items: [{ id: 1, qty: 1 }, { id: 2, qty: 1 }]
  };
  var sale = await post('/orders', cart);
  assert.equal(sale.status, 201);
  assert.equal(db.products[0].stock, 0);
  assert.equal(db.products[1].stock, 3);
  assert.equal(db.products[1].reserved, 3);
  assert.equal(db.customers[0].balance, 218);
  assert.equal(db.orders.length, 1);

  var sold = structuredClone(db);
  assert.equal((await post('/orders', cart)).status, 409);
  assert.deepEqual(db, sold);
  assert.equal(write.mock.callCount(), 1);

  var cancelPath = '/orders/' + sale.data.id + '/cancel';
  assert.equal((await post(cancelPath, {})).status, 200);
  assert.deepEqual(db.products, original.products);
  assert.deepEqual(db.customers, original.customers);
  assert.equal(db.orders[0].status, 'cancelled');

  var cancelled = structuredClone(db);
  assert.equal((await post(cancelPath, {})).status, 400);
  assert.deepEqual(db, cancelled);
  assert.equal(write.mock.callCount(), 2);
});

test('a missing product or bad line leaves the whole Khata cancellation untouched', function () {
  var first = { id: 1, qty: 1 };
  var cases = [
    [first, { id: 99, qty: 1 }],
    [first, null],
    [first, { id: true, qty: 2 }],
    [first, { id: 1, qty: Number.MAX_SAFE_INTEGER }],
    [], null
  ];
  [0, -1, 1.5, true, 'bad', undefined].forEach(function (qty) {
    cases.push([first, { id: 1, qty: qty }]);
  });

  cases.forEach(function (items) {
    var db = {
      products: [{ id: 1, stock: 2, reserved: 1 }],
      customers: [{ id: 7, totalBilled: 100, balance: 100 }],
      orders: [{
        id: 1007, status: 'pending', items: items,
        paymentMode: 'khata', customerId: 7, total: 100
      }]
    };
    var before = structuredClone(db);
    var result = orders.cancel(db, 1007);
    assert.equal(result.ok, false, JSON.stringify(items));
    assert.ok(result.error);
    assert.deepEqual(db, before);
  });
});

test('100 split sales reject one extra unit and round-trip stock with reservations', function () {
  for (var i = 0; i < 100; i++) {
    var reserved = i % 10;
    var available = 2 + Math.floor(i / 10);
    var products = [{ id: 1, stock: reserved + available, reserved: reserved }];
    var before = structuredClone(products);
    var split = 1 + i % (available - 1);
    var items = [{ id: 1, qty: split }, { id: 1, qty: available - split }];

    assert.equal(inventory.check(products, items.concat({ id: 1, qty: 1 })).ok, false);
    assert.deepEqual(products, before);
    assert.equal(inventory.check(products, items).ok, true);
    inventory.reserve(products, items);
    assert.equal(products[0].stock, reserved);
    assert.equal(inventory.getSellableStock(products[0]), 0);
    inventory.release(products, items);
    assert.deepEqual(products, before);
  }
});
