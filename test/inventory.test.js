var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function products() {
  return [
    { id: 1, sku: 'DRY-001', name: 'A2 Gir Cow Ghee 500ml', hsn: '0405', price: 500, stock: 1, reserved: 0 },
    { id: 2, sku: 'SPC-001', name: 'Byadgi Chilli Powder', hsn: '0904', price: 120, stock: 4, reserved: 3 }
  ];
}

function line(product, qty) {
  return { id: product.id, sku: product.sku, name: product.name,
    hsn: product.hsn, price: product.price, qty: qty };
}

test('CURRENT BEHAVIOUR: last sellable unit is accepted', function () {
  var ps = products();
  ps.forEach(function (p) {
    assert.equal(inventory.getSellableStock(p), 1);
    assert.deepEqual(inventory.check(ps, [line(p, 1)]), { ok: true });
  });
});

test('CURRENT BEHAVIOUR: quantities above sellable are rejected', function () {
  var ps = products();
  ps.forEach(function (p) {
    assert.equal(inventory.check(ps, [line(p, 2)]).ok, false);
  });
});

test('CURRENT BEHAVIOUR: zero quantity fails the stock check', function () {
  var ps = products();
  ps.forEach(function (p) {
    assert.equal(inventory.check(ps, [line(p, 0)]).ok, false);
  });
});

test('CURRENT BEHAVIOUR: cancellation restores physical stock once', function () {
  var ps = products();
  var items = [line(ps[1], 1)];
  var db = { products: ps, orders: [{ id: 1007, status: 'pending', items: items }] };
  function stock() { return [ps[1].stock, ps[1].reserved]; }
  assert.deepEqual(stock(), [4, 3]);
  inventory.reserve(ps, items);
  assert.deepEqual(stock(), [3, 3]);
  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.deepEqual(stock(), [4, 3]);
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.deepEqual(stock(), [4, 3]);
});

test('Stock checks allow the last sellable unit and reject excess quantities', function () {
  var ps = products();
  ps.forEach(function (p) {
    assert.equal(inventory.check(ps, [line(p, 1)]).ok, true);
    assert.equal(inventory.check(ps, [line(p, 2)]).ok, false);
    assert.equal(inventory.check(ps, [line(p, 0)]).ok, false);
    assert.equal(inventory.check(ps, [line(p, 1), line(p, 1)]).ok, false);
  });
});

test('Cancellation restores physical stock exactly once without changing reservations', function () {
  var ps = products();
  var items = [line(ps[1], 1)];
  var db = { products: ps, orders: [{ id: 1007, status: 'pending', items: items }] };
  inventory.reserve(ps, items);
  assert.deepEqual([ps[1].stock, ps[1].reserved], [3, 3]);
  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.deepEqual([ps[1].stock, ps[1].reserved], [4, 3]);
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.deepEqual([ps[1].stock, ps[1].reserved], [4, 3]);
});
