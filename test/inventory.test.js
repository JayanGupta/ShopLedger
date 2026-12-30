var test = require('node:test');
var assert = require('node:assert');

var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

test('selling exactly all remaining sellable stock succeeds', function () {
  var products = [{ id: 1, name: 'Ghee', stock: 1, reserved: 0 }];
  assert.deepStrictEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
});

test('reserved stock stays unavailable and duplicate lines are summed', function () {
  var products = [{ id: 1, name: 'Ghee', stock: 4, reserved: 3 }];
  assert.deepStrictEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
  assert.strictEqual(inventory.check(products, [{ id: 1, qty: 1 }, { id: 1, qty: 1 }]).ok, false);
  assert.strictEqual(inventory.check(products, [{ id: 1, qty: 2 }]).ok, false);
});

test('cancelling a Khata order restores stock and reverses debit once', function () {
  var db = {
    products: [{ id: 1, stock: 4, reserved: 2 }],
    orders: [{ id: 1001, status: 'pending', items: [{ id: 1, qty: 2 }], paymentMode: 'khata', customerId: 9, total: 80 }],
    customers: [{ id: 9, openingBalance: 10, totalBilled: 80, totalSettled: 0, balance: 90 }]
  };
  var first = orders.cancel(db, 1001, 'test');
  assert.strictEqual(first.ok, true);
  assert.strictEqual(db.products[0].stock, 6);
  assert.strictEqual(db.products[0].reserved, 2);
  assert.strictEqual(db.customers[0].totalBilled, 0);
  assert.strictEqual(db.customers[0].balance, 10);

  var second = orders.cancel(db, 1001, 'test');
  assert.strictEqual(second.ok, false);
  assert.strictEqual(db.products[0].stock, 6);
});
