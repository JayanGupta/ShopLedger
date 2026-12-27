const assert = require('node:assert/strict');
const test = require('node:test');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

test('inventory check allows selling the final sellable unit', () => {
  const products = [
    { id: 6, name: 'A2 Gir Cow Ghee 500ml', stock: 1, reserved: 0 },
    { id: 11, name: 'Byadgi Chilli Powder 500g', stock: 4, reserved: 3 }
  ];

  assert.deepEqual(inventory.check(products, [
    { id: 6, qty: 1 },
    { id: 11, qty: 1 }
  ]), { ok: true });
});

test('inventory check still rejects quantities above sellable stock', () => {
  const products = [{ id: 6, name: 'A2 Gir Cow Ghee 500ml', stock: 1, reserved: 0 }];

  assert.deepEqual(inventory.check(products, [{ id: 6, qty: 2 }]), {
    ok: false,
    msg: 'A2 Gir Cow Ghee 500ml is out of stock (1 sellable available)'
  });
});

test('cancelling pending order #1007 restores physical stock and reverses Khata debit once', () => {
  const db = {
    products: [
      { id: 6, name: 'A2 Gir Cow Ghee 500ml', stock: 0, reserved: 0 },
      { id: 4, name: 'Cold-Pressed Sunflower Oil 1L', stock: 18, reserved: 3 }
    ],
    customers: [
      { id: 4, name: 'Suresh Deshmukh', openingBalance: 1200, totalBilled: 1407, totalSettled: 1000 }
    ],
    orders: [{
      id: 1007,
      status: 'pending',
      paymentMode: 'khata',
      customerId: 4,
      total: 1407,
      items: [{ id: 6, qty: 2 }, { id: 4, qty: 2 }]
    }]
  };

  const result = orders.cancel(db, 1007, 'Test cancellation');

  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.equal(db.products[0].stock, 2);
  assert.equal(db.products[1].stock, 20);
  assert.equal(db.products[1].reserved, 3);
  assert.equal(db.customers[0].totalBilled, 0);
  assert.equal(db.customers[0].balance, 200);

  const secondCancel = orders.cancel(db, 1007, 'Repeated cancellation');
  assert.equal(secondCancel.ok, false);
  assert.equal(db.products[0].stock, 2);
  assert.equal(db.products[1].stock, 20);
});
