const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

test('sale deductions and wholesale quote releases affect different stock fields', () => {
  const products = [{ id: 1, stock: 6, reserved: 2 }];
  const items = [{ id: 1, qty: 2 }];
  assert.equal(inventory.check(products, items).ok, true);
  inventory.reserve(products, items);
  assert.deepEqual(products[0], { id: 1, stock: 4, reserved: 2 });
  inventory.release(products, [{ productId: 1, qty: 1 }]);
  assert.deepEqual(products[0], { id: 1, stock: 4, reserved: 1 });
});

test('all sellable units can be bought, but duplicate lines cannot consume reserved stock', () => {
  const products = [{ id: 1, name: 'Sample', stock: 6, reserved: 2 }];
  assert.equal(inventory.check(products, [{ id: 1, qty: 4 }]).ok, true);
  assert.equal(inventory.check(products, [{ id: 1, qty: 5 }]).ok, false);
  assert.equal(inventory.check(products, [{ id: 1, qty: 3 }, { id: '1', qty: 2 }]).ok, false);
  assert.equal(inventory.check(products, [{ id: 2, qty: 1 }]).ok, false);
});

test('cancelling once restores physical stock and reverses the khata debit once', () => {
  const db = {
    products: [{ id: 1, stock: 6, reserved: 2 }, { id: 2, stock: 1, reserved: 0 }],
    customers: [{ id: 1, totalBilled: 105, totalSettled: 0 }],
    orders: [], nextOrderId: 1
  };
  const original = structuredClone(db.products);
  const items = [{ id: 1, qty: 4 }, { id: 2, qty: 1 }];
  inventory.reserve(db.products, items);
  const order = orders.add(db, { items, customerId: 1, paymentMode: 'khata', total: 105 });
  assert.equal(orders.cancel(db, order.id, 'Returned').ok, true);
  assert.equal(orders.cancel(db, order.id).ok, false);
  assert.deepEqual(db.products, original);
  assert.equal(db.customers[0].totalBilled, 0);
  assert.equal(order.status, 'cancelled');
  assert.equal(order.cancelReason, 'Returned');
});
