var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function fixture() {
  return {
    products: [
      { id: 6, sku: 'DRY-001', name: 'Ghee', stock: 1, reserved: 0 },
      { id: 11, sku: 'SPC-001', name: 'Chilli', stock: 4, reserved: 3 },
      { id: 4, sku: 'OIL-001', name: 'Oil', stock: 22, reserved: 4 }
    ],
    orders: [{ id: 1007, status: 'pending', paymentMode: 'khata', customerId: 4,
      total: 1407, items: [{ id: 6, qty: 2 }, { id: 4, qty: 2 }] }],
    customers: [{ id: 4, openingBalance: 1200, totalBilled: 1407,
      totalSettled: 1000, balance: 1607 }],
    nextOrderId: 1009
  };
}

function counts(db) {
  return db.products.map(function (p) {
    return [p.stock, p.reserved, inventory.getSellableStock(p)];
  });
}

test('sellable units exclude wholesale holds and never go below zero', function () {
  assert.deepEqual(counts(fixture()), [[1, 0, 1], [4, 3, 1], [22, 4, 18]]);
  assert.equal(inventory.getSellableStock({ stock: 1, reserved: 2 }), 0);
});

test('ordinary purchase deducts physical stock only after a read-only check', function () {
  var db = fixture();
  var items = [{ id: 4, qty: 3 }];
  assert.deepEqual(inventory.check(db.products, items), { ok: true });
  assert.deepEqual(db, fixture());
  inventory.reserve(db.products, items);
  assert.deepEqual(counts(db)[2], [19, 4, 15]);
});

test('excess, zero sellable and unknown product fail validation', function () {
  var db = fixture();
  assert.equal(inventory.check(db.products, [{ id: 11, qty: 2 }]).ok, false);
  assert.equal(inventory.check(db.products, [{ id: 99, qty: 1 }]).ok, false);
  db.products[1].stock = 3;
  assert.equal(inventory.check(db.products, [{ id: 11, qty: 1 }]).ok, false);
});

test('missing or already cancelled orders leave stock and Khata untouched', function () {
  var db = fixture();
  db.orders[0].status = 'cancelled';
  var before = structuredClone(db);
  assert.equal(orders.cancel(db, 999).ok, false);
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.deepEqual(db, before);
});

test('pending Khata cancellation records the reason and reverses the debit once', function () {
  var db = fixture();
  var result = orders.cancel(db, '1007', 'Requested');
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.equal(result.order.cancelReason, 'Requested');
  assert.match(result.order.cancelledAt, /^\d{2}\/\d{2}\/\d{4}$/);
  assert.deepEqual(db.customers[0], { id: 4, openingBalance: 1200,
    totalBilled: 0, totalSettled: 1000, balance: 200 });
  var once = structuredClone(db);
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.deepEqual(db, once);
});

test('completed cash and UPI orders remain cancellable without a Khata reversal', function () {
  ['cash', 'upi'].forEach(function (mode) {
    var db = fixture();
    db.orders[0].paymentMode = mode;
    db.orders[0].status = 'completed';
    assert.equal(orders.cancel(db, 1007).ok, true);
    assert.deepEqual(db.customers, fixture().customers);
  });
});

test('last ghee unit, last unreserved chilli and exact oil stock can sell together', function () {
  var db = fixture();
  var items = [{ id: 6, qty: 1 }, { id: 11, qty: 1 }, { id: 4, qty: 18 }];
  assert.equal(inventory.check(db.products, items).ok, true);
  inventory.reserve(db.products, items);
  assert.deepEqual(counts(db), [[0, 0, 0], [3, 3, 0], [4, 4, 0]]);
  assert.equal(inventory.check(db.products, items).ok, false);
});

test('repeated product IDs cannot jointly exceed sellable stock', function () {
  var db = fixture();
  var items = [{ id: 4, qty: 12 }, { id: '4', qty: 12 }];
  assert.equal(inventory.check(db.products, items).ok, false);
  inventory.reserve(db.products, items);
  assert.deepEqual(db, fixture());
});

test('invalid quantities never change inventory', function () {
  [0, -1, 1.5, '', '0', '1abc', true, null, undefined, NaN, Infinity, [1]].forEach(function (qty) {
    var db = fixture();
    var items = [{ id: 4, qty: qty }];
    assert.equal(inventory.check(db.products, items).ok, false, String(qty));
    inventory.reserve(db.products, items);
    assert.deepEqual(db, fixture());
  });
});

test('a bad second item cannot cause partial deductions', function () {
  [{ id: 11, qty: 2 }, { id: 99, qty: 1 }, { id: 6, qty: 0 }].forEach(function (line) {
    var db = fixture();
    inventory.reserve(db.products, [{ id: 4, qty: 3 }, line]);
    assert.deepEqual(db, fixture());
  });
});

test('cancelling #1007 returns both lines to physical stock exactly once', function () {
  var db = fixture();
  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.deepEqual(counts(db), [[3, 0, 3], [4, 3, 1], [24, 4, 20]]);
  var once = structuredClone(db);
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.deepEqual(db, once);
});

test('purchase and cancellation balance repeated lines and preserve all holds', function () {
  var db = fixture();
  var items = [{ id: 4, qty: '10' }, { id: 4, qty: 8 }, { id: 11, qty: 1 }];
  assert.equal(inventory.check(db.products, items).ok, true);
  inventory.reserve(db.products, items);
  var order = orders.add(db, { items: items, status: 'pending', paymentMode: 'cash' });
  assert.deepEqual(counts(db), [[1, 0, 1], [3, 3, 0], [4, 4, 0]]);
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.deepEqual(db.products, fixture().products);
  assert.deepEqual(db.customers, fixture().customers);
});

test('missing product or invalid saved line prevents any cancellation changes', function () {
  [{ id: 99, qty: 2 }, { id: 4, qty: -1 }, { id: 4, qty: 0 }, null].forEach(function (line) {
    var db = fixture();
    db.orders[0].items[1] = line;
    var before = structuredClone(db);
    assert.equal(orders.cancel(db, 1007).ok, false);
    assert.deepEqual(db, before);
  });
});

test('missing Khata account prevents cancellation before stock changes', function () {
  var db = fixture();
  db.customers = [];
  var before = structuredClone(db);
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.deepEqual(db, before);
});

test('legacy productId lines restore physical stock without touching reserved units', function () {
  var db = fixture();
  db.orders[0].items = [{ productId: 4, qty: 2 }];
  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.deepEqual(counts(db)[2], [24, 4, 20]);
});
