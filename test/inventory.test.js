'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 7, sku: 'SKU-7', name: 'Tea', hsn: '0902', price: 12, stock: stock, reserved: reserved };
}

test('CURRENT BEHAVIOUR: check rejects buying exactly the last sellable unit', function () {
  var result = inventory.check([product(1, 0)], [{ id: 7, qty: 1 }]);
  assert.deepEqual(result, { ok: false, msg: 'Tea is out of stock (1 sellable available)' });
});

test('CURRENT BEHAVIOUR: check rejects quantity above available and accepts zero quantity', function () {
  var products = [product(1, 0)];
  assert.equal(inventory.check(products, [{ id: 7, qty: 2 }]).ok, false);
  assert.deepEqual(inventory.check(products, [{ id: 7, qty: 0 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: reserved stock is excluded and equality with sellable stock is rejected', function () {
  var result = inventory.check([product(4, 3)], [{ id: 7, qty: 1 }]);
  assert.deepEqual(result, { ok: false, msg: 'Tea is out of stock (1 sellable available)' });
});

test('CURRENT BEHAVIOUR: cancel leaves reserved unchanged and does not restore reserved order stock', function () {
  var db = {
    products: [product(5, 2)],
    orders: [],
    nextOrderId: 1001,
    customers: [],
    settlements: [],
    auditLog: []
  };
  var items = [{ id: 7, sku: 'SKU-7', name: 'Tea', hsn: '0902', price: 12, qty: 1 }];
  var before = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  inventory.reserve(db.products, items);
  var afterReserve = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  var order = orders.add(db, { status: 'pending', paymentMode: 'cash', items: items, total: 12 });
  var cancelled = orders.cancel(db, order.id, 'test');
  var afterCancel = { stock: db.products[0].stock, reserved: db.products[0].reserved };

  assert.deepEqual(before, { stock: 5, reserved: 2 });
  assert.deepEqual(afterReserve, { stock: 4, reserved: 2 });
  assert.equal(cancelled.ok, true);
  assert.deepEqual(afterCancel, { stock: 4, reserved: 2 });
});
