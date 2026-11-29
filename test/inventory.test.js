var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

test('inventory.check allows buying the last sellable unit', function () {
  var products = [{ id: 1, name: 'Widget', stock: 1 }];

  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: check also rejects quantity above sellable stock', function () {
  var products = [{ id: 1, name: 'Widget', stock: 1 }];

  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 2 }]), {
    ok: false,
    msg: 'Widget is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: check allows quantity zero when one unit is sellable', function () {
  var products = [{ id: 1, name: 'Widget', stock: 1 }];

  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 0 }]), { ok: true });
});

test('inventory.check allows buying the last unit remaining after reservations', function () {
  var products = [{ id: 1, name: 'Widget', stock: 4, reserved: 3 }];

  assert.equal(inventory.getSellableStock(products[0]), 1);
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
});

test('cancelling a pending order restores stock once and preserves reserved units', function () {
  var product = {
    id: 7,
    sku: 'SKU-7',
    name: 'Widget',
    hsn: '1234',
    price: 25,
    stock: 5,
    reserved: 2
  };
  var item = {
    id: product.id,
    sku: product.sku,
    name: product.name,
    hsn: product.hsn,
    price: product.price,
    qty: 1
  };
  var db = {
    products: [product],
    orders: [{ id: 1001, status: 'pending', paymentMode: 'cash', items: [item], total: 25 }]
  };
  var before = { stock: product.stock, reserved: product.reserved };

  inventory.reserve(db.products, db.orders[0].items);
  var afterReserve = { stock: product.stock, reserved: product.reserved };

  assert.deepEqual(orders.cancel(db, 1001, 'test cancellation').ok, true);
  var afterCancel = { stock: product.stock, reserved: product.reserved };

  assert.deepEqual({ before: before, afterReserve: afterReserve, afterCancel: afterCancel }, {
    before: { stock: 5, reserved: 2 },
    afterReserve: { stock: 4, reserved: 2 },
    afterCancel: { stock: 5, reserved: 2 }
  });
});

test('inventory sells the remaining sellable quantity and cancellation restores stock exactly once', function () {
  var products = [{ id: 7, name: 'Widget', stock: 4, reserved: 3 }];
  var item = {
    id: 7,
    sku: 'SKU-7',
    name: 'Widget',
    hsn: '1234',
    price: 25,
    qty: 1
  };
  var db = {
    products: products,
    orders: [{ id: 1001, status: 'pending', paymentMode: 'cash', items: [item], total: 25 }]
  };

  var exactQuantityCheck = inventory.check(products, [item]);
  var overQuantityCheck = inventory.check(products, [{ id: 7, qty: 2 }]);

  inventory.reserve(products, [item]);
  var afterReserve = { stock: products[0].stock, reserved: products[0].reserved };
  var firstCancel = orders.cancel(db, 1001, 'test cancellation');
  var afterFirstCancel = { stock: products[0].stock, reserved: products[0].reserved };
  var secondCancel = orders.cancel(db, 1001, 'repeat cancellation');
  var afterSecondCancel = { stock: products[0].stock, reserved: products[0].reserved };

  assert.deepEqual({
    exactQuantityCheck: exactQuantityCheck,
    overQuantityCheck: overQuantityCheck,
    afterReserve: afterReserve,
    firstCancelOk: firstCancel.ok,
    afterFirstCancel: afterFirstCancel,
    secondCancelOk: secondCancel.ok,
    afterSecondCancel: afterSecondCancel
  }, {
    exactQuantityCheck: { ok: true },
    overQuantityCheck: {
      ok: false,
      msg: 'Widget is out of stock (1 sellable available)'
    },
    afterReserve: { stock: 3, reserved: 3 },
    firstCancelOk: true,
    afterFirstCancel: { stock: 4, reserved: 3 },
    secondCancelOk: false,
    afterSecondCancel: { stock: 4, reserved: 3 }
  });
});
