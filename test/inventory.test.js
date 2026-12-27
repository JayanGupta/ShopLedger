var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function product(overrides) {
  return Object.assign({
    id: 1,
    sku: 'RICE-001',
    name: 'Rice',
    hsn: '1006',
    price: 100,
    stock: 1,
    reserved: 0
  }, overrides);
}

function lineItem(p, qty) {
  return {
    id: p.id,
    sku: p.sku,
    name: p.name,
    hsn: p.hsn,
    price: p.price,
    qty: qty
  };
}

test('CURRENT BEHAVIOUR: inventory.check allows a quantity of one when exactly one unit is sellable', function () {
  var products = [product({ stock: 1, reserved: 0 })];

  assert.deepEqual(inventory.check(products, [lineItem(products[0], 1)]), { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects quantities above the one sellable unit but accepts zero', function () {
  var products = [product({ stock: 1, reserved: 0 })];

  assert.deepEqual(inventory.check(products, [lineItem(products[0], 2)]), {
    ok: false,
    msg: 'Rice is out of stock (1 sellable available)'
  });
  assert.deepEqual(inventory.check(products, [lineItem(products[0], 0)]), { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check allows one unit from stock four with three reserved', function () {
  var products = [product({ stock: 4, reserved: 3 })];

  assert.deepEqual(inventory.check(products, [lineItem(products[0], 1)]), { ok: true });
});

test('CURRENT BEHAVIOUR: cancelling a reserved pending order restores physical stock', function () {
  var p = product({ stock: 5, reserved: 0 });
  var item = lineItem(p, 1);
  var db = {
    products: [p],
    orders: [{
      id: 101,
      status: 'pending',
      paymentMode: 'cash',
      items: [item]
    }]
  };
  var before = { stock: p.stock, reserved: p.reserved };

  inventory.reserve(db.products, [item]);
  var afterReserve = { stock: p.stock, reserved: p.reserved };
  var result = orders.cancel(db, 101, 'Customer changed mind');
  var afterCancel = { stock: p.stock, reserved: p.reserved };

  assert.equal(result.ok, true);
  assert.deepEqual(before, { stock: 5, reserved: 0 });
  assert.deepEqual(afterReserve, { stock: 4, reserved: 0 });
  assert.deepEqual(afterCancel, { stock: 5, reserved: 0 });
  assert.equal(db.orders[0].status, 'cancelled');
});

test('inventory.check allows exactly the remaining sellable quantity and rejects more', function () {
  var products = [product({ stock: 4, reserved: 3 })];

  assert.deepEqual(inventory.check(products, [lineItem(products[0], 1)]), { ok: true });
  assert.deepEqual(inventory.check(products, [lineItem(products[0], 2)]), {
    ok: false,
    msg: 'Rice is out of stock (1 sellable available)'
  });
});

test('orders.cancel restores each reserved order item to stock exactly once', function () {
  var p = product({ stock: 5, reserved: 0 });
  var item = lineItem(p, 1);
  var db = {
    products: [p],
    orders: [{ id: 101, status: 'pending', paymentMode: 'cash', items: [item] }]
  };

  inventory.reserve(db.products, [item]);
  assert.equal(p.stock, 4);
  assert.equal(orders.cancel(db, 101).ok, true);
  assert.equal(p.stock, 5);
  assert.deepEqual(orders.cancel(db, 101), {
    ok: false,
    error: 'Order #101 is already cancelled'
  });
  assert.equal(p.stock, 5);
});
