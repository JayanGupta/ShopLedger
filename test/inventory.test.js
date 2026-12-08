var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

test('inventory permits exact remaining sellable quantity and rejects over-selling', function () {
  assert.equal(inventory.check([{ id: 1, name: 'Last unit', stock: 1, reserved: 0 }], [{ id: 1, qty: 1 }]).ok, true);
  assert.equal(inventory.check([{ id: 2, name: 'Reserved stock', stock: 4, reserved: 3 }], [{ id: 2, qty: 1 }]).ok, true);
  var result = inventory.check([{ id: 3, name: 'One unit', stock: 1, reserved: 0 }], [{ id: 3, qty: 2 }]);
  assert.equal(result.ok, false);
});

test('cancelling pending Khata order restores stock and reverses debit only once', function () {
  var db = {
    products: [{ id: 1, stock: 4, reserved: 0 }],
    customers: [{ id: 9, name: 'Khata customer', openingBalance: 0, totalBilled: 125, totalSettled: 0 }],
    orders: [{
      id: 44, status: 'pending', paymentMode: 'khata', customerId: 9, total: 125,
      items: [{ id: 1, qty: 2 }]
    }]
  };
  var first = orders.cancel(db, 44, 'test cancellation');
  assert.equal(first.ok, true);
  assert.equal(db.products[0].stock, 6);
  assert.equal(db.customers[0].totalBilled, 0);
  assert.equal(db.customers[0].balance, 0);
  var second = orders.cancel(db, 44, 'repeat cancellation');
  assert.equal(second.ok, false);
  assert.equal(db.products[0].stock, 6);
  assert.equal(db.customers[0].totalBilled, 0);
});
