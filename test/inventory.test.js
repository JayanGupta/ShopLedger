var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

test('all sellable units can be sold without consuming wholesale reservations', function () {
  var products = [{ id: 1, name: 'Rice', stock: 10, reserved: 2 }];
  var items = [{ id: 1, qty: 8 }];
  assert.equal(inventory.check(products, items).ok, true);
  inventory.reserve(products, items);
  assert.equal(products[0].stock, 2);
  assert.equal(products[0].reserved, 2);
  assert.equal(inventory.getSellableStock(products[0]), 0);
  assert.equal(inventory.check(products, [{ id: 1, qty: 1 }]).ok, false);
});

test('duplicate product lines count toward the same availability limit', function () {
  var products = [{ id: 1, name: 'Rice', stock: 7, reserved: 2 }];
  assert.equal(inventory.check(products, [{ id: 1, qty: 3 }, { id: '1', qty: 3 }]).ok, false);
  assert.equal(inventory.check(products, [{ id: 1, qty: 2 }, { id: '1', qty: 3 }]).ok, true);
  assert.equal(products[0].stock, 7);
});

test('unknown products and invalid quantities fail stock validation', function () {
  var products = [{ id: 1, name: 'Rice', stock: 10, reserved: 0 }];
  assert.equal(inventory.check(products, [{ id: 99, qty: 1 }]).ok, false);
  [0, -1, 1.5, NaN, Infinity, 'bad'].forEach(function (qty) {
    assert.equal(inventory.check(products, [{ id: 1, qty: qty }]).ok, false);
  });
});

['completed', 'pending'].forEach(function (status) {
  test('cancelling a ' + status + ' Khata order restores stock and reverses debit only once', function () {
    var items = [{ id: 1, qty: 2 }, { id: 1, qty: 1 }];
    var db = {
      products: [{ id: 1, name: 'Rice', stock: 10, reserved: 2 }],
      orders: [{ id: 1001, status: status, items: items, paymentMode: 'khata', customerId: 1, total: 150 }],
      customers: [{ id: 1, openingBalance: 20, totalBilled: 150, totalSettled: 10, balance: 160 }]
    };
    inventory.reserve(db.products, items);
    assert.equal(db.products[0].stock, 7);
    var result = orders.cancel(db, 1001, 'Customer request');
    assert.equal(result.ok, true);
    assert.equal(result.order.status, 'cancelled');
    assert.equal(result.order.cancelReason, 'Customer request');
    assert.match(result.order.cancelledAt, /^\d{2}\/\d{2}\/\d{4}$/);
    assert.equal(db.products[0].stock, 10);
    assert.equal(db.products[0].reserved, 2);
    assert.equal(db.customers[0].totalBilled, 0);
    assert.equal(db.customers[0].balance, 10);
    assert.equal(orders.cancel(db, 1001).ok, false);
    assert.equal(db.products[0].stock, 10);
    assert.equal(db.customers[0].balance, 10);
  });
});
