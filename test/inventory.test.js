const test = require('node:test');
const assert = require('node:assert/strict');
const seed = require('../data/db.json');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

for (const sku of ['DRY-001', 'SPC-001']) {
  test(sku + ' can sell exactly the available stock once', () => {
    const products = structuredClone(seed.products);
    const p = products.find(p => p.sku === sku);
    const items = [{ id: p.id, qty: 1 }];
    assert.equal(inventory.getSellableStock(p), 1);
    assert.equal(inventory.check(products, items).ok, true);
    assert.equal(inventory.check(products, items.concat(items)).ok, false);
    inventory.reserve(products, items);
    assert.equal(p.stock, p.reserved);
    assert.equal(inventory.check(products, items).ok, false);
    inventory.release(products, items);
    assert.deepEqual(products, seed.products);
  });
}

test('cancelling #1007 restores physical stock and reverses Khata once', () => {
  const db = structuredClone(seed);
  const expected = structuredClone(seed.products);
  for (const id of [6,4]) inventory.find(expected, id).stock += 2;
  const customer = db.customers.find(c => c.id === 4);
  const billed = customer.totalBilled;
  assert.equal(orders.cancel(db, '1007').ok, true);
  assert.equal(orders.get(db, 1007).status, 'cancelled');
  assert.deepEqual(db.products, expected);
  assert.equal(customer.totalBilled, Number((billed - 1407).toFixed(2)));
  const once = structuredClone(db);
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.deepEqual(db, once);
});
