const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock = 1, reserved = 0) {
  return { id: 1, sku: 'RICE', name: 'Rice', hsn: '1006', price: 100, stock, reserved };
}

function line(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty };
}

function counts(p) {
  return { stock: p.stock, reserved: p.reserved };
}

for (const [stock, reserved] of [[1, 0], [4, 3]]) {
  for (const [qty, expected] of [[1, true], [2, false], [0, true]]) {
    test(`CURRENT BEHAVIOUR: stock ${stock}, reserved ${reserved}, qty ${qty}`, () => {
      const p = product(stock, reserved);
      assert.equal(inventory.getSellableStock(p), 1);
      assert.equal(inventory.check([p], [line(p, qty)]).ok, expected);
    });
  }
}

test('CURRENT BEHAVIOUR: cancelling a pending order restores stock once', () => {
  const p = product(4, 3);
  const items = [line(p, 1)];
  const order = { id: 1001, status: 'pending', items };
  const db = { products: [p], orders: [order] };
  assert.deepEqual(counts(p), { stock: 4, reserved: 3 });
  inventory.reserve(db.products, items);
  assert.deepEqual(counts(p), { stock: 3, reserved: 3 });
  const result = orders.cancel(db, 1001);
  assert.equal(result.ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual(counts(p), { stock: 4, reserved: 3 });
  assert.equal(orders.cancel(db, 1001).ok, false);
  assert.deepEqual(counts(p), { stock: 4, reserved: 3 });
});

test('A customer can buy exactly the remaining sellable stock but no more', () => {
  const p = product(4, 3);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('Duplicate lines cannot exceed the sellable quantity together', () => {
  const p = product(4, 2);
  assert.equal(inventory.check([p], [line(p, 1), line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 1)]).ok, false);
});

test('Cancelling an order restores physical stock exactly once', () => {
  const p = product(4, 3);
  const items = [line(p, 1)];
  const db = { products: [p], orders: [{ id: 1001, status: 'pending', items }] };
  inventory.reserve(db.products, items);
  assert.deepEqual(counts(p), { stock: 3, reserved: 3 });
  assert.equal(orders.cancel(db, 1001).ok, true);
  assert.deepEqual(counts(p), { stock: 4, reserved: 3 });
  assert.equal(orders.cancel(db, 1001).ok, false);
  assert.deepEqual(counts(p), { stock: 4, reserved: 3 });
});
