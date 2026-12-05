'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function lineItem(product, qty) {
  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    hsn: product.hsn,
    price: product.price,
    qty: qty
  };
}

test('inventory.check allows buying exact sellable stock and rejects zero or excess qty', function () {
  var lastUnit = { id: 1, name: 'A2 Gir Cow Ghee 500ml', stock: 1, reserved: 0 };
  var withReserved = { id: 11, name: 'Byadgi Chilli Powder', stock: 4, reserved: 3 };

  assert.deepEqual(inventory.check([lastUnit], [lineItem(lastUnit, 1)]), { ok: true });
  assert.deepEqual(inventory.check([withReserved], [lineItem(withReserved, 1)]), { ok: true });
  assert.equal(inventory.check([lastUnit], [lineItem(lastUnit, 2)]).ok, false);
  assert.equal(inventory.check([lastUnit], [lineItem(lastUnit, 0)]).ok, false);
  assert.equal(inventory.check([lastUnit], [lineItem(lastUnit, -1)]).ok, false);
});

test('orders.cancel restores reserved stock back to product.stock exactly once', function () {
  var product = {
    id: 6,
    sku: 'DRY-001',
    name: 'A2 Gir Cow Ghee 500ml',
    hsn: '0405',
    price: 450,
    stock: 5,
    reserved: 2
  };
  var items = [lineItem(product, 1)];
  var db = {
    products: [product],
    customers: [],
    orders: [{ id: 1007, status: 'pending', paymentMode: 'cash', items: items, total: 450 }]
  };

  inventory.reserve(db.products, items);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, { stock: 4, reserved: 2 });

  var cancelled = orders.cancel(db, 1007, 'test cancellation');
  assert.equal(cancelled.ok, true);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, { stock: 5, reserved: 2 });

  var repeatedCancel = orders.cancel(db, 1007, 'repeat');
  assert.equal(repeatedCancel.ok, false);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, { stock: 5, reserved: 2 });
});
