var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function product(stock, reserved) {
  return {
    id: 1, sku: 'TEA-1', name: 'Tea', hsn: '0902', price: 100,
    stock: stock, reserved: reserved
  };
}

// Match the order line saved by POST /api/orders.
function line(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty: qty };
}

function counts(p) {
  return { stock: p.stock, reserved: p.reserved };
}

test('check accepts the last unit', function () {
  var p = product(1, 0);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.deepEqual(inventory.check([p], [line(p, 1)]), { ok: true });
});

test('CURRENT BEHAVIOUR: check rejects two when one is sellable', function () {
  var p = product(1, 0);
  assert.deepEqual(inventory.check([p], [line(p, 2)]), {
    ok: false, msg: 'Tea is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: check accepts zero when one is sellable', function () {
  var p = product(1, 0);
  assert.deepEqual(inventory.check([p], [line(p, 0)]), { ok: true });
});

test('check accepts only one with four in stock and three reserved', function () {
  var p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.deepEqual(inventory.check([p], [line(p, 1)]), { ok: true });
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('cancelling a pending order restores stock and preserves reservations', function () {
  var p = product(7, 2);
  var db = { products: [p], orders: [] };
  var items = [line(p, 3)];
  var before = counts(p);
  assert.equal(inventory.check(db.products, items).ok, true);
  inventory.reserve(db.products, items);
  var afterReserve = counts(p);

  db.orders.push({ id: 101, status: 'pending', paymentMode: 'cash', items: items });
  var result = orders.cancel(db, 101, 'Customer cancelled');
  var afterCancel = counts(p);

  assert.equal(result.ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.deepEqual(before, { stock: 7, reserved: 2 });
  assert.deepEqual(afterReserve, { stock: 4, reserved: 2 });
  assert.deepEqual(afterCancel, before);
});

test('REGRESSION: selling the last unit preserves reserved stock', function () {
  var p = product(4, 3);
  var items = [line(p, 1)];
  assert.deepEqual(inventory.check([p], items), { ok: true });

  inventory.reserve([p], items);
  assert.deepEqual(counts(p), { stock: 3, reserved: 3 });
  assert.equal(inventory.getSellableStock(p), 0);
  assert.equal(inventory.check([p], items).ok, false);
});

test('REGRESSION: repeated lines can buy exactly the sellable total but no more', function () {
  var p = product(5, 2);
  assert.equal(inventory.check([p], [line(p, 1), line(p, 2)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, false);
  assert.deepEqual(counts(p), { stock: 5, reserved: 2 });
});

test('REGRESSION: cancelling a pending order restores stock exactly once', function () {
  var p = product(7, 2);
  var items = [line(p, 3)];
  var db = { products: [p], orders: [] };
  inventory.reserve(db.products, items);
  assert.deepEqual(counts(p), { stock: 4, reserved: 2 });
  db.orders.push({ id: 102, status: 'pending', paymentMode: 'cash', items: items });

  assert.equal(orders.cancel(db, 102, 'Customer cancelled').ok, true);
  var afterFirst = counts(p);
  assert.equal(orders.cancel(db, 102, 'Retry').ok, false);
  assert.deepEqual(counts(p), afterFirst);
  assert.deepEqual(afterFirst, { stock: 7, reserved: 2 });
});
