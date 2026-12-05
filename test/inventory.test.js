var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function product(stock, reserved) {
  return {
    id: 1,
    sku: 'DRY-001',
    name: 'A2 Gir Cow Ghee 500ml',
    stock: stock,
    reserved: reserved
  };
}

test('Ticket 3: exact remaining sellable quantity is accepted, but excess is rejected', function () {
  var oneLeft = product(1, 0);
  assert.deepEqual(inventory.check([oneLeft], [{ id: 1, qty: 1 }]), { ok: true });
  assert.equal(inventory.check([oneLeft], [{ id: 1, qty: 2 }]).ok, false);
  assert.deepEqual(inventory.check([oneLeft], [{ id: 1, qty: 0 }]), { ok: true });

  var oneLeftAfterReservation = product(4, 3);
  assert.deepEqual(inventory.check([oneLeftAfterReservation], [{ id: 1, qty: 1 }]), { ok: true });
  assert.equal(inventory.check([oneLeftAfterReservation], [{ id: 1, qty: 2 }]).ok, false);
});

test('Ticket 3: cancelling a pending order restores physical stock exactly once', function () {
  var item = {
    id: 1,
    sku: 'DRY-001',
    name: 'A2 Gir Cow Ghee 500ml',
    hsn: '0405',
    price: 520,
    qty: 1
  };
  var productInDb = product(4, 3);
  var pendingOrder = {
    id: 1007,
    status: 'pending',
    paymentMode: 'cash',
    customerId: null,
    total: 520,
    items: [item]
  };
  var db = { products: [productInDb], orders: [pendingOrder], customers: [] };

  assert.deepEqual({ stock: productInDb.stock, reserved: productInDb.reserved }, { stock: 4, reserved: 3 });
  inventory.reserve(db.products, pendingOrder.items);
  assert.deepEqual({ stock: productInDb.stock, reserved: productInDb.reserved }, { stock: 3, reserved: 3 });

  var cancelled = orders.cancel(db, 1007, 'customer request');
  assert.equal(cancelled.ok, true);
  assert.equal(cancelled.order.status, 'cancelled');
  assert.deepEqual({ stock: productInDb.stock, reserved: productInDb.reserved }, { stock: 4, reserved: 3 });

  var repeatedCancel = orders.cancel(db, 1007, 'repeat request');
  assert.equal(repeatedCancel.ok, false);
  assert.deepEqual({ stock: productInDb.stock, reserved: productInDb.reserved }, { stock: 4, reserved: 3 });
});
