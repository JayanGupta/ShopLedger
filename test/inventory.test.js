const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

for (const reserved of [0, 3]) {
  test('Sell the last unit with ' + reserved + ' reserved', () => {
    const product = { id: 1, stock: reserved + 1, reserved };
    const items = [{ id: 1, qty: 1 }];
    assert.equal(inventory.check([product], items).ok, true);
    inventory.reserve([product], items);
    assert.equal(product.stock, reserved);
    assert.equal(product.reserved, reserved);
    assert.equal(inventory.check([product], items).ok, false);
  });
}

test('Repeated lines share the same sellable quantity', () => {
  const products = [{ id: 1, stock: 5, reserved: 2 }];
  const items = [{ id: 1, qty: 2 }, { id: '1', qty: 2 }];
  assert.equal(inventory.check(products, items).ok, false);
  items[1].qty = 1;
  assert.equal(inventory.check(products, items).ok, true);
});

test('Cancelling a pending Khata order restores stock and credit exactly once', () => {
  const products = [{ id: 6, stock: 1, reserved: 0 }, { id: 4, stock: 4, reserved: 3 }];
  const customer = { id: 1, totalBilled: 1507, balance: 1507 };
  const order = { id: 1007, status: 'pending', paymentMode: 'khata',
    customerId: 1, total: 1407, items: [{ id: 6, qty: 2 }, { id: 4, qty: 2 }] };
  const db = { products, customers: [customer], orders: [order] };
  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.equal(order.status, 'cancelled');
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.deepEqual(products.map(p => p.stock), [3, 6]);
  assert.deepEqual(products.map(p => p.reserved), [0, 3]);
  assert.deepEqual(products.map(inventory.getSellableStock), [3, 3]);
  assert.equal(customer.balance, 100);
});
