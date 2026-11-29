var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function makeProduct(stock, reserved) {
  return {
    id: 1,
    sku: 'RICE-001',
    name: 'Rice',
    hsn: '1006',
    price: 100,
    stock: stock,
    reserved: reserved
  };
}

function makeLineItem(product, qty) {
  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    hsn: product.hsn,
    price: product.price,
    qty: qty
  };
}

test('CURRENT BEHAVIOUR: check accepts qty 1 when sellable stock is 1', function () {
  var product = makeProduct(1, 0);

  assert.deepEqual(inventory.check([product], [makeLineItem(product, 1)]), {
    ok: true
  });
});

test('CURRENT BEHAVIOUR: check rejects qty 2 when sellable stock is 1', function () {
  var product = makeProduct(1, 0);

  assert.deepEqual(inventory.check([product], [makeLineItem(product, 2)]), {
    ok: false,
    msg: 'Rice is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: check accepts qty 0 when sellable stock is 1', function () {
  var product = makeProduct(1, 0);

  assert.deepEqual(inventory.check([product], [makeLineItem(product, 0)]), {
    ok: true
  });
});

test('CURRENT BEHAVIOUR: check accepts qty 1 with stock 4 and reserved 3', function () {
  var product = makeProduct(4, 3);

  assert.equal(inventory.getSellableStock(product), 1);
  assert.deepEqual(inventory.check([product], [makeLineItem(product, 1)]), {
    ok: true
  });
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores physical stock', function () {
  var product = makeProduct(4, 2);
  var order = {
    id: 1001,
    status: 'pending',
    paymentMode: 'cash',
    items: [makeLineItem(product, 1)]
  };
  var db = { products: [product], orders: [order] };
  var beforeOrder = { stock: product.stock, reserved: product.reserved };

  assert.deepEqual(inventory.check(db.products, order.items), { ok: true });
  inventory.reserve(db.products, order.items);
  var afterReserve = { stock: product.stock, reserved: product.reserved };

  var result = orders.cancel(db, order.id, 'Cancelled at the till');
  var afterCancel = { stock: product.stock, reserved: product.reserved };

  assert.equal(result.ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual({ beforeOrder, afterReserve, afterCancel }, {
    beforeOrder: { stock: 4, reserved: 2 },
    afterReserve: { stock: 3, reserved: 2 },
    afterCancel: { stock: 4, reserved: 2 }
  });
});

test('buying the last sellable units and cancelling restores physical stock exactly once', function () {
  var product = makeProduct(4, 2);
  var line = makeLineItem(product, 1);
  var order = {
    id: 1001,
    status: 'pending',
    paymentMode: 'cash',
    items: [line, makeLineItem(product, 1)]
  };
  var db = { products: [product], orders: [order] };

  assert.deepEqual(inventory.check(db.products, [makeLineItem(product, 2)]), { ok: true });
  assert.deepEqual(inventory.check(db.products, order.items), { ok: true });
  assert.equal(inventory.check(db.products, [line, makeLineItem(product, 2)]).ok, false);

  inventory.reserve(db.products, order.items);
  assert.equal(product.stock, 2);
  assert.equal(product.reserved, 2);
  assert.equal(inventory.check(db.products, [line]).ok, false);

  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.equal(product.stock, 4);
  assert.equal(product.reserved, 2);

  assert.equal(orders.cancel(db, order.id).ok, false);
  assert.equal(product.stock, 4);
  assert.equal(product.reserved, 2);
});
