const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

test('the last sellable unit can be sold without consuming quote holds', () => {
  const products = [
    { id: 6, sku: 'DRY-001', name: 'Ghee', stock: 1, reserved: 0 },
    { id: 11, sku: 'SPC-001', name: 'Chilli', stock: 4, reserved: 3 }
  ];
  const items = [{ id: 6, qty: 1 }, { id: 11, qty: 1 }];
  assert.equal(inventory.check(products, items).ok, true);
  inventory.reserve(products, items);
  assert.deepEqual(products.map(p => [p.stock, p.reserved]), [[0, 0], [3, 3]]);
  assert.equal(inventory.check(products, items).ok, false);
});

test('duplicate lines cannot exceed sellable stock', () => {
  const products = [{ id: 1, name: 'Item', stock: 4, reserved: 2 }];
  assert.equal(inventory.check(products, [{ id: 1, qty: 1 }, { id: 1, qty: 2 }]).ok, false);
  assert.equal(inventory.check(products, [{ id: 1, qty: 1 }, { id: 1, qty: 1 }]).ok, true);
});

test('cancelling a pending order restores physical stock exactly once', () => {
  const items = [{ id: 6, qty: 2 }, { id: 4, qty: 2 }];
  const db = {
    products: [
      { id: 6, stock: 1, reserved: 0 },
      { id: 4, stock: 22, reserved: 4 }
    ],
    orders: [{ id: 1007, status: 'pending', items, paymentMode: 'khata',
      customerId: 4, total: 1407 }],
    customers: [{ id: 4, openingBalance: 0, totalBilled: 1407, totalSettled: 0 }]
  };
  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.deepEqual(db.products.map(p => [p.stock, p.reserved]), [[3, 0], [24, 4]]);
  assert.equal(db.customers[0].totalBilled, 0);
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.deepEqual(db.products.map(p => p.stock), [3, 24]);
});
