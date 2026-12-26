'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved = 0) {
  return { id: 7, name: 'Spice', sku: 'SPC-001', price: 80, hsn: '0904', stock, reserved };
}

function line(qty) {
  const { id, sku, name, hsn, price } = product(1);
  return { id, sku, name, hsn, price, qty };
}

for (const p of [product(1), product(4, 3)]) {
  test('Allow exactly one sellable unit with ' + p.reserved + ' reserved', () => {
    assert.equal(inventory.getSellableStock(p), 1);
    assert.equal(inventory.check([p], [line(1)]).ok, true);
    assert.equal(inventory.check([p], [line(2)]).ok, false);
    assert.equal(inventory.check([p], [line(0)]).ok, false);
  });
}

test('Pending order stock before, after reserve and after cancel', () => {
  const p = product(6, 3);
  const items = [line(2)];
  const db = { products: [p], orders: [{ id: 1007, status: 'pending', items }] };
  assert.deepEqual(p, product(6, 3));
  inventory.reserve(db.products, items);
  assert.deepEqual(p, product(4, 3));
  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.deepEqual(p, product(6, 3));
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.deepEqual(p, product(6, 3));
});

test('Regression: quantities across repeated lines cannot consume wholesale holds', () => {
  const p = product(6, 3);
  assert.equal(inventory.check([p], [line(3)]).ok, true);
  assert.equal(inventory.check([p], [line(2), line(1)]).ok, true);
  assert.equal(inventory.check([p], [line(2), line(2)]).ok, false);
  assert.deepEqual(p, product(6, 3));
});

test('Regression: cancellation restores every SKU and reverses a Khata debit only once', () => {
  const products = [product(5, 1), { ...product(4, 3), id: 8 }];
  const before = structuredClone(products);
  const items = [line(2), { ...line(1), id: 8 }];
  const db = {
    products, customers: [{ id: 1, totalBilled: 300, balance: 300 }],
    orders: [{ id: 1, status: 'pending', items, paymentMode: 'khata', customerId: 1, total: 240 }]
  };
  inventory.reserve(products, items);
  assert.deepEqual(products.map(p => p.stock), [3, 3]);
  assert.equal(orders.cancel(db, 1).ok, true);
  assert.deepEqual(products, before);
  assert.equal(db.customers[0].balance, 60);
  const after = structuredClone(db);
  assert.equal(orders.cancel(db, 1).ok, false);
  assert.deepEqual(db, after);
});

test('Unavailable, unknown and invalid lines cannot pass stock checks', () => {
  assert.equal(inventory.check([product(3, 3)], [line(1)]).ok, false);
  assert.equal(inventory.check([], [line(1)]).ok, false);
  for (const qty of [-1, 0.5, NaN, Infinity, undefined]) {
    assert.equal(inventory.check([product(3)], [line(qty)]).ok, false);
  }
});
