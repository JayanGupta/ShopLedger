'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, sku: 'P-001', name: 'Rice', hsn: '1006', price: 100, stock, reserved };
}

function lineItem(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty };
}

test('CURRENT BEHAVIOUR: check permits the last unit and rejects quantities above it', function () {
  for (const p of [product(1, 0), product(4, 3)]) {
    assert.equal(inventory.getSellableStock(p), 1);
    assert.equal(inventory.check([p], [lineItem(p, 1)]).ok, true);
    assert.equal(inventory.check([p], [lineItem(p, 2)]).ok, false);
    assert.equal(inventory.check([p], [lineItem(p, 0)]).ok, true);
  }
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores stock once', function () {
  const p = product(4, 3);
  const items = [lineItem(p, 1)];
  const db = { products: [p], orders: [{ id: 1, status: 'pending', items }] };
  const states = [];
  function record() { states.push([p.stock, p.reserved]); }

  record();
  inventory.reserve(db.products, items);
  record();
  assert.equal(orders.cancel(db, 1, 'test').ok, true);
  record();
  assert.deepEqual(states, [[4, 3], [3, 3], [4, 3]]);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.equal(orders.cancel(db, 1, 'again').ok, false);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
});

test('CORRECT BEHAVIOUR: check permits exactly the sellable stock and rejects excess', function () {
  for (const p of [product(1, 0), product(4, 3)]) {
    assert.equal(inventory.check([p], [lineItem(p, 1)]).ok, true);
    assert.equal(inventory.check([p], [lineItem(p, 2)]).ok, false);
    assert.equal(inventory.check([p], [lineItem(p, 1), lineItem(p, 1)]).ok, false);
  }
});

test('CORRECT BEHAVIOUR: cancellation restores physical stock exactly once', function () {
  const p = product(4, 3);
  const items = [lineItem(p, 1)];
  const db = { products: [p], orders: [{ id: 1, status: 'pending', items }] };
  inventory.reserve(db.products, items);
  assert.deepEqual([p.stock, p.reserved], [3, 3]);
  assert.equal(orders.cancel(db, 1).ok, true);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
  assert.equal(orders.cancel(db, 1).ok, false);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
});
