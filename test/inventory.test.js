var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function products() {
  return [
    { id: 6, sku: 'DRY-001', stock: 1, reserved: 0 },
    { id: 11, sku: 'SPC-001', stock: 4, reserved: 3 },
    { id: 4, sku: 'OIL-001', stock: 22, reserved: 4 }
  ];
}

[6, 11].forEach(function (id) {
  test('product ' + id + ' can sell its last unit without touching reservations', function () {
    var catalog = products();
    var item = [{ id: id, qty: 1 }];
    var product = inventory.find(catalog, id);
    var reserved = product.reserved;
    assert.equal(inventory.check(catalog, [{ id: id, qty: 2 }]).ok, false);
    assert.equal(inventory.check(catalog, item).ok, true);
    inventory.reserve(catalog, item);
    assert.equal(product.stock, reserved);
    assert.equal(product.reserved, reserved);
    assert.equal(inventory.check(catalog, item).ok, false);
  });
});

test('split lines cannot consume wholesale reservations', function () {
  var items = [{ id: 11, qty: 1 }, { id: 11, qty: 1 }];
  assert.equal(inventory.check(products(), items).ok, false);
});

test('cancelling pending order 1007 restores physical stock and credit exactly once', function () {
  var db = {
    products: products(),
    customers: [{ id: 1, totalBilled: 1407, balance: 1407 }],
    orders: [{ id: 1007, status: 'pending', paymentMode: 'khata', customerId: 1,
      total: 1407, items: [{ id: 6, qty: 2 }, { id: 4, qty: 2 }] }]
  };
  assert.equal(orders.cancel(db, '1007').ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.equal(db.customers[0].balance, 0);
  var expected = products();
  expected[0].stock = 3;
  expected[2].stock = 24;
  assert.deepEqual(db.products, expected);
  var after = structuredClone(db);
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.deepEqual(db, after);
});
