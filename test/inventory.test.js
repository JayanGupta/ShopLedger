const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 11, sku: 'SPC-001', name: 'Chilli powder', hsn: '0904', price: 220, stock, reserved };
}

function orderLine(product, qty) {
  const { id, sku, name, hsn, price } = product;
  return { id, sku, name, hsn, price, qty };
}

function check(stock, reserved, qty) {
  const item = product(stock, reserved);
  assert.equal(inventory.getSellableStock(item), 1);
  return inventory.check([item], [orderLine(item, qty)]).ok;
}

test('Last sellable unit can be sold', () => {
  assert.equal(check(1, 0, 1), true);
  assert.equal(check(4, 3, 1), true);
});

test('Two units exceed one sellable unit', () => {
  assert.equal(check(1, 0, 2), false);
  assert.equal(check(4, 3, 2), false);
});

test('Zero units pass the stock availability check', () => {
  assert.equal(check(1, 0, 0), true);
});

test('Cancellation returns physical stock and preserves reservations', () => {
  const item = product(7, 3);
  const lines = [orderLine(item, 2)];
  const db = { products: [item], orders: [{ id: 1007, status: 'pending', items: lines }] };
  assert.deepEqual([item.stock, item.reserved], [7, 3]);
  inventory.reserve(db.products, lines);
  assert.deepEqual([item.stock, item.reserved], [5, 3]);
  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.deepEqual([item.stock, item.reserved], [7, 3]);
});

test('Combined lines cannot exceed the sellable stock', () => {
  const item = product(7, 3);
  assert.equal(inventory.check([item], [orderLine(item, 3), orderLine(item, 2)]).ok, false);
  assert.equal(inventory.check([item], [orderLine(item, 2), orderLine(item, 2)]).ok, true);
});

test('Selling the last unit and cancelling twice restores it once', () => {
  const item = product(4, 3);
  const lines = [orderLine(item, 1)];
  const db = { products: [item], orders: [{ id: 1, status: 'pending', items: lines }] };
  assert.equal(inventory.check(db.products, lines).ok, true);
  inventory.reserve(db.products, lines);
  assert.equal(inventory.getSellableStock(item), 0);
  assert.equal(orders.cancel(db, 1).ok, true);
  assert.deepEqual([item.stock, item.reserved], [4, 3]);
  assert.equal(orders.cancel(db, 1).ok, false);
  assert.deepEqual([item.stock, item.reserved], [4, 3]);
});
