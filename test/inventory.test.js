var test = require('node:test');
var assert = require('node:assert').strict;
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function product(id, sku, stock, reserved) {
  return {
    id: id, sku: sku, name: sku, hsn: '1234', price: 10,
    stock: stock, reserved: reserved
  };
}

function line(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty: qty };
}

function pending(products, items) {
  return {
    products: products,
    orders: [{ id: 1007, status: 'pending', items: items }]
  };
}

test('checking leaves stock alone and reserving deducts only physical stock', function () {
  var p = product(4, 'SPC-001', 6, 3);
  var items = [line(p, 2)];
  assert.deepEqual(inventory.check([p], items), { ok: true });
  assert.equal(p.stock, 6);
  inventory.reserve([p], items);
  assert.equal(p.stock, 4);
  assert.equal(p.reserved, 3);
});

test('rejects excess, fully reserved and unknown products', function () {
  var p = product(4, 'SPC-001', 4, 3);
  assert.deepEqual(inventory.check([p], [line(p, 2)]), {
    ok: false, msg: 'SPC-001 is out of stock (1 sellable available)'
  });
  p.stock = 3;
  assert.equal(inventory.check([p], [line(p, 1)]).ok, false);
  assert.deepEqual(inventory.check([], [line(p, 1)]), { ok: false, msg: 'Unknown product 4' });
});

test('accepts the last sellable unit', function () {
  var p = product(6, 'DRY-001', 1, 0);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
});

test('rejects individually valid lines that together exceed stock', function () {
  var p = product(6, 'DRY-001', 3, 0);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, false);
});

test('cancellation changes status and restores physical stock', function () {
  var p = product(4, 'SPC-001', 4, 3);
  var db = pending([p], [line(p, 2)]);
  assert.equal(orders.cancel(db, '1007').ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.equal(p.stock, 6);
  assert.equal(p.reserved, 3);
});

test('selling the last unreserved unit leaves wholesale stock intact', function () {
  var p = product(4, 'SPC-001', 4, 3);
  var items = [line(p, 1)];
  assert.equal(inventory.check([p], items).ok, true);
  inventory.reserve([p], items);
  assert.equal(p.stock, 3);
  assert.equal(p.reserved, 3);
  assert.equal(inventory.check([p], items).ok, false);
});

test('accepts an exact total across separated lines', function () {
  var a = product(6, 'DRY-001', 3, 0);
  var b = product(4, 'SPC-001', 5, 3);
  var items = [line(a, 1), line(b, 1), line(a, 2)];
  assert.equal(inventory.check([a, b], items).ok, true);
});

test('rejects separated lines that together consume wholesale stock', function () {
  var a = product(4, 'SPC-001', 6, 3);
  var b = product(6, 'DRY-001', 5, 0);
  var items = [line(a, 2), line(b, 1), line(a, 2)];
  assert.equal(inventory.check([a, b], items).ok, false);
  assert.equal(a.stock, 6);
  assert.equal(a.reserved, 3);
});

test('cancelling #1007 restores both products exactly once', function () {
  var a = product(6, 'DRY-001', 1, 0);
  var b = product(4, 'SPC-001', 4, 3);
  var db = pending([a, b], [line(a, 2), line(b, 2)]);
  assert.equal(orders.cancel(db, 1007, 'Duplicate').ok, true);
  assert.deepEqual([a.stock, b.stock], [3, 6]);
  assert.deepEqual([a.reserved, b.reserved], [0, 3]);
  var after = JSON.stringify(db);
  assert.equal(orders.cancel(db, 1007, 'Retry').ok, false);
  assert.equal(JSON.stringify(db), after);
});

test('reserve and cancel reverse every repeated line', function () {
  var p = product(4, 'SPC-001', 8, 3);
  var items = [line(p, 1), line(p, 2)];
  var db = pending([p], items);
  inventory.reserve(db.products, items);
  assert.equal(p.stock, 5);
  orders.cancel(db, 1007);
  assert.equal(p.stock, 8);
  assert.equal(p.reserved, 3);
});
