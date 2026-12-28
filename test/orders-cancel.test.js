const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');
const dates = require('../lib/dates');

function fixture() {
  const items = [
    { id: 1, sku: 'RICE', name: 'Rice', hsn: '1006', price: 50, qty: 2 },
    { id: 2, sku: 'DAL', name: 'Dal', hsn: '0713', price: 100, qty: 3 }
  ];
  return {
    products: [
      { id: 1, stock: 8, reserved: 2 },
      { id: 2, stock: 4, reserved: 1 }
    ],
    orders: [{ id: 1007, status: 'pending', paymentMode: 'cash', items, total: 420 }]
  };
}

test('pending cancellation records status, date and reason', () => {
  const db = fixture();
  const result = orders.cancel(db, '1007', 'Duplicate');
  assert.equal(result.ok, true);
  assert.equal(result.order, db.orders[0]);
  assert.equal(result.order.status, 'cancelled');
  assert.equal(result.order.cancelledAt, dates.today());
  assert.equal(result.order.cancelReason, 'Duplicate');
});

test('cancellation restores both lines', () => {
  const db = fixture();
  assert.deepEqual(db.products.map(p => [p.stock, p.reserved]), [[8, 2], [4, 1]]);
  orders.cancel(db, 1007);
  assert.deepEqual(db.products.map(p => [p.stock, p.reserved]), [[10, 2], [7, 1]]);
});

test('release undoes both deductions', () => {
  const db = fixture();
  const items = db.orders[0].items;
  inventory.reserve(db.products, items);
  assert.deepEqual(db.products.map(p => [p.stock, p.reserved]), [[6, 2], [1, 1]]);
  inventory.release(db.products, items);
  assert.deepEqual(db.products.map(p => [p.stock, p.reserved]), [[8, 2], [4, 1]]);
});

test('repeat cancellation preserves first result', () => {
  const db = fixture();
  orders.cancel(db, 1007, 'Duplicate');
  const after = structuredClone(db);
  assert.deepEqual(orders.cancel(db, 1007, 'Other'), { ok: false, error: 'Order #1007 is already cancelled' });
  assert.deepEqual(db, after);
});

test('unknown order changes nothing', () => {
  const db = fixture();
  assert.deepEqual(orders.cancel(db, 999), { ok: false, error: 'Order not found' });
  assert.deepEqual(db, fixture());
});

test('Khata debit reverses once', () => {
  const db = fixture();
  Object.assign(db.orders[0], { paymentMode: 'khata', customerId: 5 });
  const customer = { id: 5, openingBalance: 50, totalBilled: 500, totalSettled: 20, balance: 530 };
  db.customers = [customer];
  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.equal(customer.totalBilled, 80);
  assert.equal(customer.balance, 110);
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.equal(customer.totalBilled, 80);
  assert.equal(customer.balance, 110);
});
