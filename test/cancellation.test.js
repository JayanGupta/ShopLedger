var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');

function fixture() {
  return {
    products: [
      { id: 6, stock: 1, reserved: 0 },
      { id: 4, stock: 22, reserved: 4 }
    ],
    orders: [{
      id: 1007, status: 'pending', paymentMode: 'khata', customerId: 1,
      total: 1407, items: [{ id: 6, qty: 2 }, { id: 4, qty: 2 }]
    }],
    customers: [{
      id: 1, openingBalance: 100, totalBilled: 3407, totalSettled: 50, balance: 3457
    }]
  };
}

test('CURRENT BEHAVIOUR cancellation reverses the Khata debit', function () {
  var db = fixture();
  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.equal(db.customers[0].totalBilled, 2000);
  assert.equal(db.customers[0].balance, 2050);
});

test('CURRENT BEHAVIOUR cancellation returns purchased units to physical stock', function () {
  var db = fixture();
  orders.cancel(db, 1007);
  assert.equal(db.products[0].stock, 3);
});

test('cancelling #1007 restores both items and preserves wholesale holds', function () {
  var db = fixture();
  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.deepEqual(db.products, [
    { id: 6, stock: 3, reserved: 0 },
    { id: 4, stock: 24, reserved: 4 }
  ]);
});

test('repeat cancellation cannot restock or reverse the debit twice', function () {
  var db = fixture();
  assert.equal(orders.cancel(db, 1007, 'First').ok, true);
  var after = structuredClone(db);
  assert.equal(orders.cancel(db, 1007, 'Second').ok, false);
  assert.deepEqual(db, after);
});
