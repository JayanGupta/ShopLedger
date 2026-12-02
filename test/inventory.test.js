const test = require('node:test');
const assert = require('node:assert/strict');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

test('selling exactly the sellable stock and cancelling restores it once', () => {
  const product = { id: 5, name: 'Groundnut oil', stock: 9, reserved: 1 };
  const items = [{ id: 5, qty: 8 }];
  const db = {
    products: [product],
    orders: [{ id: 1009, status: 'completed', paymentMode: 'cash', items }]
  };

  assert.equal(inventory.check(db.products, items).ok, true);
  assert.equal(inventory.check(db.products, [{ id: 5, qty: 9 }]).ok, false);
  assert.equal(inventory.check(db.products, [{ id: 5, qty: 4 }, { id: 5, qty: 5 }]).ok, false);

  inventory.reserve(db.products, items);
  assert.equal(product.stock, 1);
  assert.equal(product.reserved, 1);

  assert.equal(orders.cancel(db, 1009, 'Customer request').ok, true);
  assert.equal(product.stock, 9);
  assert.equal(product.reserved, 1);

  assert.equal(orders.cancel(db, 1009, 'Repeated request').ok, false);
  assert.equal(product.stock, 9);
});
