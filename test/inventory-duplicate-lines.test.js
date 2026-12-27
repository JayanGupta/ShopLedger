const assert = require('node:assert/strict');
const test = require('node:test');

const inventory = require('../lib/inventory');

test('inventory check aggregates duplicate product lines before comparing with sellable stock', () => {
  const products = [{ id: 1, name: 'Rice', stock: 10, reserved: 7 }];

  assert.deepEqual(inventory.check(products, [
    { id: 1, qty: 2 },
    { id: 1, qty: 2 }
  ]), {
    ok: false,
    msg: 'Rice is out of stock (3 sellable available)'
  });
});
