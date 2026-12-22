const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, sku: 'SKU-1', name: 'Rice', hsn: '1006', price: 100, stock, reserved };
}

function line(qty) {
  return { id: 1, sku: 'SKU-1', name: 'Rice', hsn: '1006', price: 100, qty };
}

function pendingOrder() {
  return {
    products: [product(4, 3)],
    orders: [{ id: 10, status: 'pending', paymentMode: 'cash', items: [line(1)] }]
  };
}

function stock(db) {
  return { stock: db.products[0].stock, reserved: db.products[0].reserved };
}

test('CURRENT BEHAVIOUR: last sellable unit is accepted', () => {
  assert.equal(inventory.check([product(1, 0)], [line(1)]).ok, true);
  assert.equal(inventory.check([product(1, 0)], [line(2)]).ok, false);
  assert.equal(inventory.check([product(1, 0)], [line(0)]).ok, true);
});

test('CURRENT BEHAVIOUR: reserved units reduce sellable stock', () => {
  const products = [product(4, 3)];
  assert.equal(inventory.getSellableStock(products[0]), 1);
  assert.equal(inventory.check(products, [line(1)]).ok, true);
  assert.equal(inventory.check(products, [line(2)]).ok, false);
  assert.equal(inventory.check(products, [line(0)]).ok, true);
});

test('CURRENT BEHAVIOUR: cancellation restores stock once', () => {
  const db = pendingOrder();
  assert.deepEqual(stock(db), { stock: 4, reserved: 3 });
  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual(stock(db), { stock: 3, reserved: 3 });
  assert.equal(orders.cancel(db, 10).ok, true);
  assert.deepEqual(stock(db), { stock: 4, reserved: 3 });
  assert.equal(db.orders[0].status, 'cancelled');
  assert.equal(orders.cancel(db, 10).ok, false);
  assert.deepEqual(stock(db), { stock: 4, reserved: 3 });
});

test('Sellable stock permits exactly the remaining quantity', () => {
  for (const p of [product(1, 0), product(4, 3)]) {
    assert.equal(inventory.check([p], [line(1)]).ok, true);
    assert.equal(inventory.check([p], [line(2)]).ok, false);
  }
});

test('Cancelling restores stock exactly once without changing reserved units', () => {
  const db = pendingOrder();
  inventory.reserve(db.products, db.orders[0].items);
  assert.equal(orders.cancel(db, 10).ok, true);
  assert.deepEqual(stock(db), { stock: 4, reserved: 3 });
  assert.equal(orders.cancel(db, 10).ok, false);
  assert.deepEqual(stock(db), { stock: 4, reserved: 3 });
});

test('Repeated product lines cannot exceed sellable stock', () => {
  assert.equal(inventory.check([product(4, 3)], [line(1), line(1)]).ok, false);
});
