const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');
const product = reserved => ({ id: 1, name: 'Ghee', stock: reserved + 1, reserved });
const item = qty => ({ id: 1, sku: 'DRY-001', name: 'Ghee', hsn: '0405', price: 450, qty });
const counts = p => [p.stock, p.reserved];

test('CURRENT BEHAVIOUR: stock and reservation boundaries', () => {
  for (const reserved of [0, 3]) {
    const products = [product(reserved)];
    assert.equal(inventory.check(products, [item(1)]).ok, false);
    assert.equal(inventory.check(products, [item(2)]).ok, false);
    assert.equal(inventory.check(products, [item(0)]).ok, true);
  }
});
test('CURRENT BEHAVIOUR: order reserve and cancellation', () => {
  const p = product(3);
  const db = { products: [p], orders: [{ id: 1007, status: 'pending', items: [item(1)] }] };
  assert.deepEqual(counts(p), [4, 3]);
  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual(counts(p), [3, 3]);
  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.deepEqual(counts(p), [3, 3]);
});
