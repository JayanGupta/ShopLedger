const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

test('selling exactly the sellable quantity is allowed', () => {
  const products = [
    { id: 6, name: 'A2 Gir Cow Ghee 500ml', stock: 1, reserved: 0 },
    { id: 11, name: 'Byadgi Chilli Powder', stock: 4, reserved: 3 }
  ];

  assert.deepEqual(inventory.check(products, [{ id: 6, qty: 1 }]), { ok: true });
  assert.deepEqual(inventory.check(products, [{ id: 11, qty: 1 }]), { ok: true });
  assert.equal(inventory.check(products, [{ id: 11, qty: 2 }]).ok, false);
});

test('duplicate cart lines are checked against their combined quantity', () => {
  const products = [{ id: 2, name: 'Toor Dal', stock: 28, reserved: 0 }];
  const result = inventory.check(products, [{ id: 2, qty: 16 }, { id: 2, qty: 16 }]);

  assert.equal(result.ok, false);
  assert.match(result.msg, /28 sellable available/);
});

test('cancelling a pending order restores physical stock once', () => {
  const db = {
    products: [
      { id: 6, name: 'A2 Gir Cow Ghee 500ml', stock: 1, reserved: 0 },
      { id: 4, name: 'Cold-Pressed Sunflower Oil 1L', stock: 22, reserved: 4 }
    ],
    orders: [{
      id: 1007,
      status: 'pending',
      paymentMode: 'cash',
      items: [{ id: 6, qty: 2 }, { id: 4, qty: 2 }],
      total: 1407
    }]
  };

  const cancelled = orders.cancel(db, 1007, 'Test cancellation');
  assert.equal(cancelled.ok, true);
  assert.equal(cancelled.order.status, 'cancelled');
  assert.deepEqual(db.products.map(product => product.stock), [3, 24]);
  assert.deepEqual(db.products.map(product => product.reserved), [0, 4]);

  const repeated = orders.cancel(db, 1007, 'Repeated cancellation');
  assert.equal(repeated.ok, false);
  assert.deepEqual(db.products.map(product => product.stock), [3, 24]);
});
