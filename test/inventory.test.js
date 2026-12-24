const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

const product = { id: 11, sku: 'SPC-001', name: 'Byadgi Chilli Powder',
  hsn: '0904', price: 120 };

test('CURRENT BEHAVIOUR: sellable boundary', () => {
  for (const reserved of [0, 3]) {
    const products = [{ ...product, stock: reserved + 1, reserved }];
    const allowed = qty => inventory.check(products, [{ ...product, qty }]).ok;
    assert.equal(allowed(1), true);
    assert.equal(allowed(2), false);
  }
});

test('CURRENT BEHAVIOUR: zero quantity', () => {
  const products = [{ ...product, stock: 1, reserved: 0 }];
  assert.equal(inventory.check(products, [{ ...product, qty: 0 }]).ok, true);
});

test('CURRENT BEHAVIOUR: pending cancellation', () => {
  const p = { ...product, stock: 4, reserved: 3 };
  const items = [{ ...product, qty: 1 }];
  const db = { products: [p], orders: [{ id: 1, status: 'pending', items }] };
  const counts = () => [p.stock, p.reserved];
  assert.deepEqual(counts(), [4, 3]);
  inventory.reserve(db.products, items);
  assert.deepEqual(counts(), [3, 3]);
  assert.equal(orders.cancel(db, 1).ok, true);
  assert.deepEqual(counts(), [4, 3]);
  assert.equal(orders.cancel(db, 1).ok, false);
  assert.deepEqual(counts(), [4, 3]);
});

test('repeated lines cannot oversell the last unit', () => {
  const products = [{ ...product, stock: 4, reserved: 3 }];
  const item = { ...product, qty: 1 };
  assert.equal(inventory.check(products, [item, item]).ok, false);
  assert.equal(inventory.check(products, [item]).ok, true);
});

test('a cancelled last unit can be sold again exactly once', () => {
  const products = [{ ...product, stock: 1, reserved: 0 }];
  const items = [{ ...product, qty: 1 }];
  const db = { products, orders: [{ id: 7, status: 'pending', items }] };
  inventory.reserve(products, items);
  orders.cancel(db, 7);
  orders.cancel(db, 7);
  assert.equal(products[0].stock, 1);
  assert.equal(inventory.check(products, items).ok, true);
});
