'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved = 0, id = 1) {
  return { id, sku: 'TEST-' + id, name: 'Test product ' + id, hsn: '1006', price: 50, stock, reserved };
}

function line({ id, sku, name, hsn, price }, qty) {
  return { id, sku, name, hsn, price, qty };
}

function levels(p) {
  return { stock: p.stock, reserved: p.reserved, sellable: inventory.getSellableStock(p) };
}

for (const [name, stock, reserved, qty, ok] of [
  ['one left, request one', 1, 0, 1, true],
  ['one left, request two', 1, 0, 2, false],
  ['one left, request zero', 1, 0, 0, true],
  ['four in stock, three reserved, request one', 4, 3, 1, true],
  ['request all three sellable units', 5, 2, 3, true],
  ['request four of three sellable units', 5, 2, 4, false]
]) {
  test('CURRENT BEHAVIOUR: ' + name, () => {
    const p = product(stock, reserved);
    assert.equal(inventory.getSellableStock(p), stock - reserved);
    assert.equal(inventory.check([p], [line(p, qty)]).ok, ok);
  });
}

test('CURRENT BEHAVIOUR: pending order cancellation restores stock once', () => {
  const p = product(7, 2);
  const order = { id: 1007, status: 'pending', paymentMode: 'cash', items: [line(p, 2)] };
  const db = { products: [p], orders: [order] };
  const before = { stock: 7, reserved: 2, sellable: 5 };
  assert.deepEqual(levels(p), before);

  inventory.reserve(db.products, order.items);
  assert.deepEqual(levels(p), { stock: 5, reserved: 2, sellable: 3 });

  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual(levels(p), before);

  assert.equal(orders.cancel(db, order.id).ok, false);
  assert.deepEqual(levels(p), before);
});

test('the last available unit can be sold', () => {
  const p = product(1);
  const items = [line(p, 1)];
  assert.equal(inventory.check([p], items).ok, true);
  inventory.reserve([p], items);
  assert.deepEqual(levels(p), { stock: 0, reserved: 0, sellable: 0 });
});

test('an order can use the exact available quantity', () => {
  const p = product(6);
  assert.equal(inventory.check([p], [line(p, 6)]).ok, true);
});

test('a sale cannot use units held for wholesale', () => {
  const p = product(4, 3);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
  assert.deepEqual(levels(p), { stock: 4, reserved: 3, sellable: 1 });
});

test('positive sales fail when no stock is sellable', () => {
  for (const p of [product(0), product(3, 3), product(2, 3)]) {
    assert.equal(inventory.check([p], [line(p, 1)]).ok, false);
  }
});

test('selling the last unreserved unit leaves wholesale stock intact', () => {
  const p = product(4, 3);
  const items = [line(p, 1)];
  assert.equal(inventory.check([p], items).ok, true);
  inventory.reserve([p], items);
  assert.deepEqual(levels(p), { stock: 3, reserved: 3, sellable: 0 });
  assert.equal(inventory.check([p], items).ok, false);
});

test('duplicate lines cannot exceed the combined sellable quantity', () => {
  const p = product(5, 2);
  const other = product(8, 0, 2);
  const items = [line(p, 2), line(other, 1), line(p, 2)];
  assert.equal(inventory.check([p, other], items).ok, false);
  assert.deepEqual(levels(p), { stock: 5, reserved: 2, sellable: 3 });
});

test('duplicate lines may use exactly the sellable quantity per product', () => {
  const p = product(5, 2);
  const other = product(3, 0, 2);
  const items = [line(p, 2), line(other, 2), line(p, 1)];
  assert.equal(inventory.check([p, other], items).ok, true);
  inventory.reserve([p, other], items);
  assert.deepEqual(levels(p), { stock: 2, reserved: 2, sellable: 0 });
  assert.deepEqual(levels(other), { stock: 1, reserved: 0, sellable: 1 });
});

test('cancelling a completed order restores every line once and preserves reservations', () => {
  const p = product(8, 2);
  const other = product(4, 1, 2);
  const items = [line(p, 1), line(other, 2), line(p, 3)];
  const order = { id: 1010, status: 'completed', paymentMode: 'cash', items };
  const db = { products: [p, other], orders: [order] };
  const before = db.products.map(levels);

  inventory.reserve(db.products, items);
  assert.deepEqual(db.products.map(levels), [
    { stock: 4, reserved: 2, sellable: 2 },
    { stock: 2, reserved: 1, sellable: 1 }
  ]);
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.deepEqual(db.products.map(levels), before);
  assert.equal(orders.cancel(db, order.id).ok, false);
  assert.deepEqual(db.products.map(levels), before);
});
