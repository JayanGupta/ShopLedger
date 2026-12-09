var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

test('CURRENT BEHAVIOUR: inventory.check allows buying exactly the last sellable unit', function () {
  var products = [{ id: 1, name: 'Widget', stock: 1, reserved: 0 }];
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects buying more than sellable stock', function () {
  var products = [{ id: 1, name: 'Widget', stock: 1, reserved: 0 }];
  assert.equal(inventory.check(products, [{ id: 1, qty: 2 }]).ok, false);
});

test('CURRENT BEHAVIOUR: inventory.check accepts zero quantity', function () {
  var products = [{ id: 1, name: 'Widget', stock: 1, reserved: 0 }];
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 0 }]), { ok: true });
});

test('inventory.check enforces the sellable limit across lines for the same product', function () {
  var products = [{ id: 1, name: 'Widget', stock: 4, reserved: 2 }];
  var items = [{ id: 1, qty: 1 }, { id: '1', qty: 1 }];
  assert.deepEqual(inventory.check(products, items), { ok: true });

  items.push({ id: 1, qty: 1 });
  assert.deepEqual(inventory.check(products, items), {
    ok: false,
    msg: 'Widget is out of stock (2 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: inventory.check allows exactly one unreserved unit', function () {
  var products = [{ id: 1, name: 'Widget', stock: 4, reserved: 3 }];
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
  assert.equal(inventory.check(products, [{ id: 1, qty: 2 }]).ok, false);
});

test('CURRENT BEHAVIOUR: reserve lowers stock and cancel restores stock without changing reserved', function () {
  var db = {
    products: [{ id: 7, sku: 'SKU-7', name: 'Widget', hsn: '', price: 12, stock: 5, reserved: 2 }],
    orders: [{
      id: 1001,
      status: 'pending',
      paymentMode: 'cash',
      total: 12,
      items: [{ id: 7, sku: 'SKU-7', name: 'Widget', hsn: '', price: 12, qty: 1 }]
    }]
  };
  var product = db.products[0];
  var before = { stock: product.stock, reserved: product.reserved };

  inventory.reserve(db.products, db.orders[0].items);
  var afterReserve = { stock: product.stock, reserved: product.reserved };
  var cancelled = orders.cancel(db, 1001, 'test');
  var afterCancel = { stock: product.stock, reserved: product.reserved };

  assert.deepEqual(before, { stock: 5, reserved: 2 });
  assert.deepEqual(afterReserve, { stock: 4, reserved: 2 });
  assert.equal(cancelled.ok, true);
  assert.deepEqual(afterCancel, { stock: 5, reserved: 2 });
});

test('FIXED BEHAVIOUR: allow exactly sellable stock and cancellation restores stock once', function () {
  var products = [{ id: 1, name: 'Widget', stock: 1, reserved: 0 }];
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
  assert.equal(inventory.check(products, [{ id: 1, qty: 2 }]).ok, false);

  var db = {
    products: [{ id: 7, sku: 'SKU-7', name: 'Widget', hsn: '', price: 12, stock: 2, reserved: 0 }],
    orders: [{
      id: 1001,
      status: 'pending',
      paymentMode: 'cash',
      total: 12,
      items: [{ id: 7, sku: 'SKU-7', name: 'Widget', hsn: '', price: 12, qty: 1 }]
    }]
  };
  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual({ stock: db.products[0].stock, reserved: db.products[0].reserved }, { stock: 1, reserved: 0 });
  assert.equal(orders.cancel(db, 1001, 'test').ok, true);
  assert.deepEqual({ stock: db.products[0].stock, reserved: db.products[0].reserved }, { stock: 2, reserved: 0 });
  assert.equal(orders.cancel(db, 1001, 'again').ok, false);
  assert.deepEqual({ stock: db.products[0].stock, reserved: db.products[0].reserved }, { stock: 2, reserved: 0 });
});
