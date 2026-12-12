// Changes made by RCninjax: Characterize existing inventory and cancellation behavior for ticket 3.
var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function makeDb() {
  return {
    products: [{ id: 1, name: 'Test stock', stock: 5, reserved: 1 }],
    orders: [{
      id: 7,
      date: '01/03/2022',
      status: 'pending',
      paymentMode: 'cash',
      items: [{ id: 1, qty: 2 }]
    }],
    customers: [],
    settlements: []
  };
}

test('characterization: sellable stock subtracts wholesale reserved units', function () {
  assert.equal(inventory.getSellableStock({ stock: 4, reserved: 3 }), 1);
});

test('characterization: checking a quantity below available stock succeeds', function () {
  var db = makeDb();
  assert.deepEqual(inventory.check(db.products, [{ id: 1, qty: 1 }]), { ok: true });
});

test('characterization: cancellation records status and prevents a second cancellation', function () {
  var db = makeDb();
  var cancelled = orders.cancel(db, 7, 'Test cancellation');

  assert.equal(cancelled.ok, true);
  assert.equal(cancelled.order.status, 'cancelled');
  assert.equal(cancelled.order.cancelReason, 'Test cancellation');
  assert.match(cancelled.order.cancelledAt, /^\d{2}\/\d{2}\/\d{4}$/);
  assert.deepEqual(orders.cancel(db, 7), { ok: false, error: 'Order #7 is already cancelled' });
});

// Changes made by RCninjax: Regress equal-to-available stock sales for both reported products.
test('regression: the last sellable unit can be sold', function () {
  var products = [
    { id: 6, name: 'A2 Gir Cow Ghee 500ml', stock: 1, reserved: 0 },
    { id: 11, name: 'Byadgi Chilli Powder', stock: 4, reserved: 3 }
  ];

  assert.deepEqual(inventory.check(products, [
    { id: 6, qty: 1 },
    { id: 11, qty: 1 }
  ]), { ok: true });
});

// Changes made by RCninjax: Verify cancellation restores physical stock once per ordered unit.
test('regression: cancelling an order returns its items to physical stock', function () {
  var db = makeDb();
  db.products.push({ id: 2, name: 'Reserved product', stock: 4, reserved: 3 });
  db.orders[0].items.push({ id: 2, qty: 1 });

  var result = orders.cancel(db, 7, 'Test cancellation');

  assert.equal(result.ok, true);
  assert.equal(db.products[0].stock, 7);
  assert.equal(db.products[1].stock, 5);
  assert.equal(db.products[0].reserved, 1);
  assert.equal(db.products[1].reserved, 3);
});
