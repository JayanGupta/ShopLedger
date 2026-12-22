const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

test('a customer can buy exactly the remaining sellable unit', () => {
  const products = [{ id: 6, name: 'Ghee', stock: 1, reserved: 0 }];
  assert.deepEqual(inventory.check(products, [{ id: 6, qty: 1 }]), { ok: true });
});

test('a customer can buy the last unreserved unit when other units are reserved', () => {
  const products = [{ id: 11, name: 'Chilli powder', stock: 4, reserved: 3 }];
  assert.deepEqual(inventory.check(products, [{ id: 11, qty: 1 }]), { ok: true });
});

test('cancelling an order restores sold quantities to physical stock', () => {
  const db = {
    products: [{ id: 6, stock: 1, reserved: 0 }, { id: 4, stock: 10, reserved: 2 }],
    orders: [{ id: 1007, status: 'pending', paymentMode: 'cash', items: [{ id: 6, qty: 2 }, { id: 4, qty: 2 }] }]
  };
  const result = orders.cancel(db, 1007, 'test');
  assert.equal(result.ok, true);
  assert.equal(db.products[0].stock, 3);
  assert.equal(db.products[1].stock, 12);
  assert.equal(db.products[1].reserved, 2);
});
