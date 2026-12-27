const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return {
    id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006',
    price: 640, stock: stock, reserved: reserved
  };
}

function line(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty: qty };
}

test('CURRENT BEHAVIOUR: one sellable unit accepts qty 1', () => {
  const p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
});

test('CURRENT BEHAVIOUR: one sellable unit rejects qty 2', () => {
  const p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: qty 0 passes the stock check', () => {
  const p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 0)]).ok, true);
});

test('CURRENT BEHAVIOUR: reserved stock leaves one sellable unit', () => {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: cancellation restores stock without changing reservations', () => {
  const p = product(4, 3);
  const items = [line(p, 1)];
  const db = {
    products: [p],
    orders: [{ id: 1001, status: 'pending', paymentMode: 'cash', items: items }]
  };
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
  inventory.reserve(db.products, items);
  assert.deepEqual([p.stock, p.reserved], [3, 3]);
  assert.equal(orders.cancel(db, 1001).ok, true);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
  assert.equal(orders.cancel(db, 1001).ok, false);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
});

test('Stock checks allow the last sellable unit without overselling', () => {
  const p = product(4, 3);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
  assert.equal(inventory.check([p], [line(p, 1), line(p, 1)]).ok, false);
});

test('Cancellation restores physical stock exactly once', () => {
  const p = product(4, 3);
  const items = [line(p, 1)];
  const db = {
    products: [p],
    orders: [{ id: 1001, status: 'pending', paymentMode: 'cash', items: items }]
  };
  inventory.reserve(db.products, items);
  assert.deepEqual([p.stock, p.reserved], [3, 3]);
  assert.equal(orders.cancel(db, 1001).ok, true);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
  assert.equal(orders.cancel(db, 1001).ok, false);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
});
