const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const inventory = require('../lib/inventory');
const dates = require('../lib/dates');

function fixture(status = 'pending') {
  const products = [
    { id: 1, sku: 'A', name: 'Rice', hsn: '1006', price: 100, stock: 6, reserved: 2 },
    { id: 2, sku: 'B', name: 'Tea', hsn: '0902', price: 50, stock: 4, reserved: 1 }
  ];
  const items = products.map(({ id, sku, name, hsn, price }, index) =>
    ({ id, sku, name, hsn, price, qty: index + 2 }));
  return {
    products,
    orders: [{ id: 1007, status, items, paymentMode: 'cash' }],
    customers: [{ id: 1, totalBilled: 500, totalSettled: 100, balance: 400 }]
  };
}

function stock(db) {
  return db.products.map(p => [p.stock, p.reserved]);
}

for (const status of ['pending', 'completed']) {
  test('cancel ' + status, () => {
    const db = fixture(status);
    assert.deepEqual(stock(db), [[6, 2], [4, 1]]);
    const result = orders.cancel(db, '1007', 'Returned');
    assert.equal(result.ok, true);
    assert.equal(result.order.status, 'cancelled');
    assert.equal(result.order.cancelledAt, dates.today());
    assert.equal(result.order.cancelReason, 'Returned');
    assert.deepEqual(stock(db), [[8, 2], [7, 1]]);
  });
}

test('repeated lines on cancellation', () => {
  const db = fixture();
  db.orders[0].items.push({ ...db.orders[0].items[0], qty: 1 });
  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.deepEqual(stock(db), [[9, 2], [7, 1]]);
});

test('reserve then release', () => {
  const db = fixture();
  const items = db.orders[0].items;
  inventory.reserve(db.products, items);
  assert.deepEqual(stock(db), [[4, 2], [1, 1]]);
  inventory.release(db.products, items);
  assert.deepEqual(stock(db), [[6, 2], [4, 1]]);
});

test('Khata reversal happens once', () => {
  const db = fixture();
  Object.assign(db.orders[0], { paymentMode: 'khata', customerId: 1, total: 387 });
  assert.equal(orders.cancel(db, 1007, 'First').ok, true);
  assert.deepEqual(db.customers[0], { id: 1, totalBilled: 113, totalSettled: 100, balance: 13 });
  const once = structuredClone(db);
  assert.equal(orders.cancel(db, 1007, 'Second').ok, false);
  assert.deepEqual(db, once);
});

test('unknown cancellation changes nothing', () => {
  const db = fixture();
  assert.deepEqual(orders.cancel(db, 999), { ok: false, error: 'Order not found' });
  assert.deepEqual(db, fixture());
});
