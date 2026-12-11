'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(overrides) {
  return Object.assign({
    id: 6,
    sku: 'DRY-001',
    name: 'A2 Gir Cow Ghee 500ml',
    hsn: '0405',
    price: 450,
    stock: 1,
    reserved: 0
  }, overrides || {});
}

function routeOrderLine(p, qty) {
  return {
    id: p.id,
    sku: p.sku,
    name: p.name,
    hsn: p.hsn,
    price: p.price,
    qty: qty
  };
}

test('CURRENT BEHAVIOUR: inventory.check accepts qty 1 when one unit is sellable', function () {
  const p = product();
  const result = inventory.check([p], [routeOrderLine(p, 1)]);

  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects qty 2 when one unit is sellable', function () {
  const p = product();
  const result = inventory.check([p], [routeOrderLine(p, 2)]);

  assert.equal(result.ok, false);
  assert.match(result.msg, /1 sellable available/);
});

test('CURRENT BEHAVIOUR: inventory.check accepts qty 0 when one unit is sellable', function () {
  const p = product();
  const result = inventory.check([p], [routeOrderLine(p, 0)]);

  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check accepts the last unreserved unit when stock 4 has 3 reserved', function () {
  const p = product({ sku: 'SPC-001', name: 'Byadgi Chilli Powder', stock: 4, reserved: 3 });
  const result = inventory.check([p], [routeOrderLine(p, 1)]);

  assert.equal(inventory.getSellableStock(p), 1);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores physical stock for route-shaped lines once', function () {
  const p = product({ stock: 5, reserved: 1 });
  const line = routeOrderLine(p, 2);
  const db = {
    products: [p],
    orders: [{ id: 1007, date: '04/03/2022', status: 'pending', paymentMode: 'cash', items: [line] }]
  };

  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 5, reserved: 1 });
  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 3, reserved: 1 });

  const result = orders.cancel(db, 1007, 'test cancellation');
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 5, reserved: 1 });

  const secondResult = orders.cancel(db, 1007, 'repeat cancellation');
  assert.equal(secondResult.ok, false);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 5, reserved: 1 });
});

test('REGRESSION: inventory.check accepts exactly the sellable quantity but rejects more', function () {
  const p = product({ stock: 4, reserved: 3 });

  assert.deepEqual(inventory.check([p], [routeOrderLine(p, 1)]), { ok: true });
  assert.equal(inventory.check([p], [routeOrderLine(p, 2)]).ok, false);
});

test('REGRESSION: cancelling a pending order restores stock exactly once', function () {
  const p = product({ stock: 5, reserved: 1 });
  const line = routeOrderLine(p, 2);
  const db = {
    products: [p],
    orders: [{ id: 1007, date: '04/03/2022', status: 'pending', paymentMode: 'cash', items: [line] }]
  };

  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 3, reserved: 1 });

  const result = orders.cancel(db, 1007, 'test cancellation');
  assert.equal(result.ok, true);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 5, reserved: 1 });

  const secondResult = orders.cancel(db, 1007, 'repeat cancellation');
  assert.equal(secondResult.ok, false);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 5, reserved: 1 });
});
