var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function product(stock, reserved) {
  return {
    id: 1, sku: 'RICE', name: 'Rice', hsn: '1006', price: 100,
    stock: stock, reserved: reserved
  };
}

// Match the fields stored by POST /api/orders.
function lineItem(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty: qty };
}

function stockState(p) {
  return { stock: p.stock, reserved: p.reserved, sellable: inventory.getSellableStock(p) };
}

function pendingDatabase() {
  var p = product(4, 1);
  return {
    products: [p],
    customers: [],
    orders: [{
      id: 1009, date: '15/03/2022', customer: 'Walk-in', customerId: null,
      paymentMode: 'cash', status: 'pending', items: [lineItem(p, 2)],
      coupon: '', subtotal: 200, discount: 0, tax: 10, total: 210
    }]
  };
}

test('CURRENT BEHAVIOUR: inventory.check accepts the last sellable unit', function () {
  var p = product(1, 0);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.deepEqual(inventory.check([p], [lineItem(p, 1)]), { ok: true });
  assert.deepEqual(stockState(p), { stock: 1, reserved: 0, sellable: 1 });
});

test('CURRENT BEHAVIOUR: inventory.check rejects quantities above sellable stock', function () {
  var p = product(1, 0);
  assert.deepEqual(inventory.check([p], [lineItem(p, 2)]), {
    ok: false, msg: 'Rice is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: inventory.check accepts zero quantity with sellable stock', function () {
  var p = product(1, 0);
  assert.deepEqual(inventory.check([p], [lineItem(p, 0)]), { ok: true });
  assert.deepEqual(stockState(p), { stock: 1, reserved: 0, sellable: 1 });
});

test('CURRENT BEHAVIOUR: wholesale reservations leave one purchasable unit', function () {
  var p = product(4, 3);
  assert.deepEqual(stockState(p), { stock: 4, reserved: 3, sellable: 1 });
  assert.deepEqual(inventory.check([p], [lineItem(p, 1)]), { ok: true });
  assert.deepEqual(inventory.check([p], [lineItem(p, 2)]), {
    ok: false, msg: 'Rice is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: duplicate product lines cannot exceed available stock', function () {
  var p = product(4, 1);
  assert.deepEqual(inventory.check([p], [lineItem(p, 2), lineItem(p, 2)]), {
    ok: false, msg: 'Rice is out of stock (3 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores physical stock', function () {
  var db = pendingDatabase();
  var p = db.products[0];
  var order = db.orders[0];

  assert.deepEqual(stockState(p), { stock: 4, reserved: 1, sellable: 3 });
  assert.deepEqual(inventory.check(db.products, order.items), { ok: true });
  inventory.reserve(db.products, order.items);
  assert.deepEqual(stockState(p), { stock: 2, reserved: 1, sellable: 1 });

  var result = orders.cancel(db, order.id, 'Customer cancelled');
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.equal(result.order.cancelReason, 'Customer cancelled');
  assert.deepEqual(stockState(p), { stock: 4, reserved: 1, sellable: 3 });
});

test('CURRENT BEHAVIOUR: an already cancelled order cannot be cancelled again', function () {
  var db = pendingDatabase();
  var p = db.products[0];
  var order = db.orders[0];
  inventory.reserve(db.products, order.items);
  assert.equal(orders.cancel(db, order.id).ok, true);
  var afterCancellation = stockState(p);

  assert.deepEqual(orders.cancel(db, order.id), {
    ok: false, error: 'Order #1009 is already cancelled'
  });
  assert.deepEqual(stockState(p), afterCancellation);
});

test('The last sellable unit can be purchased without consuming reserved stock', function () {
  var p = product(4, 3);
  var items = [lineItem(p, 1)];

  assert.deepEqual(inventory.check([p], items), { ok: true });
  inventory.reserve([p], items);
  assert.deepEqual(stockState(p), { stock: 3, reserved: 3, sellable: 0 });
  assert.equal(inventory.check([p], items).ok, false);
});

test('Duplicate product lines cannot oversell but may use the exact available quantity', function () {
  var p = product(4, 1);
  assert.equal(inventory.check([p], [lineItem(p, 2), lineItem(p, 2)]).ok, false);

  var items = [lineItem(p, 1), lineItem(p, 2)];
  assert.deepEqual(inventory.check([p], items), { ok: true });
  inventory.reserve([p], items);
  assert.deepEqual(stockState(p), { stock: 1, reserved: 1, sellable: 0 });
});

test('Cancelling a pending order restores all its physical stock exactly once', function () {
  var db = pendingDatabase();
  var second = product(5, 2);
  second.id = 2;
  second.sku = 'DAL';
  second.name = 'Dal';
  second.hsn = '0713';
  db.products.push(second);
  var order = db.orders[0];
  order.items.push(lineItem(second, 1));

  var before = db.products.map(stockState);
  inventory.reserve(db.products, order.items);
  assert.deepEqual(db.products.map(stockState), [
    { stock: 2, reserved: 1, sellable: 1 },
    { stock: 4, reserved: 2, sellable: 2 }
  ]);

  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.deepEqual(db.products.map(stockState), before);
  assert.equal(orders.cancel(db, order.id).ok, false);
  assert.deepEqual(db.products.map(stockState), before);
});
