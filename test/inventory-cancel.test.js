const test = require('node:test');
const assert = require('node:assert/strict');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

test('the last sellable unit can be sold for unreserved products', () => {
  const products = [
    { id: 6, name: 'A2 Gir Cow Ghee 500ml', stock: 1, reserved: 0 },
    { id: 11, name: 'Byadgi Chilli Powder', stock: 4, reserved: 3 }
  ];
  const items = [{ id: 6, qty: 1 }, { id: 11, qty: 1 }];

  assert.deepEqual(inventory.check(products, items), { ok: true });
});

test('stock checks still reject quantities above sellable stock', () => {
  const products = [{ id: 6, name: 'A2 Gir Cow Ghee 500ml', stock: 1, reserved: 0 }];

  assert.equal(inventory.check(products, [{ id: 6, qty: 2 }]).ok, false);
});

test('cancelling a pending order restores its id-based line items to physical stock', () => {
  const db = {
    products: [
      { id: 6, name: 'A2 Gir Cow Ghee 500ml', stock: 0, reserved: 0 },
      { id: 11, name: 'Byadgi Chilli Powder', stock: 3, reserved: 3 }
    ],
    orders: [{
      id: 1007,
      status: 'pending',
      paymentMode: 'cash',
      items: [{ id: 6, qty: 1 }, { id: 11, qty: 1 }]
    }]
  };

  const result = orders.cancel(db, 1007, 'Cancelled by operator');

  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.equal(db.products[0].stock, 1);
  assert.equal(db.products[0].reserved, 0);
  assert.equal(db.products[1].stock, 4);
  assert.equal(db.products[1].reserved, 3);
});
