var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function rice(stock, reserved) {
  return { id: 1, sku: 'RICE', name: 'Rice', hsn: '1006', price: 120, stock: stock, reserved: reserved };
}

function orderLine(product, qty) {
  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    hsn: product.hsn,
    price: product.price,
    qty: qty
  };
}

function stockCounts(product) {
  return { stock: product.stock, reserved: product.reserved };
}

test('CURRENT BEHAVIOUR: one unit is accepted when one unit is sellable', function () {
  var product = rice(1, 0);
  assert.deepEqual(inventory.check([product], [orderLine(product, 1)]), { ok: true });
});

test('CURRENT BEHAVIOUR: two units are rejected when one unit is sellable', function () {
  var product = rice(1, 0);
  assert.deepEqual(inventory.check([product], [orderLine(product, 2)]), {
    ok: false,
    msg: 'Rice is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: the stock check accepts a zero quantity', function () {
  var product = rice(1, 0);
  assert.deepEqual(inventory.check([product], [orderLine(product, 0)]), { ok: true });
  assert.deepEqual(stockCounts(product), { stock: 1, reserved: 0 });
});

test('CURRENT BEHAVIOUR: three reserved units leave one unit available for sale', function () {
  var product = rice(4, 3);
  assert.equal(inventory.getSellableStock(product), 1);
  assert.deepEqual(inventory.check([product], [orderLine(product, 1)]), { ok: true });
  assert.deepEqual(stockCounts(product), { stock: 4, reserved: 3 });
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores physical stock', function () {
  var product = rice(4, 3);
  var order = { id: 1001, status: 'pending', paymentMode: 'cash', items: [orderLine(product, 1)] };
  var db = { products: [product], orders: [order] };

  assert.deepEqual(stockCounts(product), { stock: 4, reserved: 3 });
  inventory.reserve(db.products, order.items);
  assert.deepEqual(stockCounts(product), { stock: 3, reserved: 3 });

  var cancelled = orders.cancel(db, order.id, 'Test cancellation');
  assert.equal(cancelled.ok, true);
  assert.equal(cancelled.order.status, 'cancelled');
  assert.equal(cancelled.order.cancelReason, 'Test cancellation');
  assert.deepEqual(stockCounts(product), { stock: 4, reserved: 3 });
});

test('a customer can buy exactly the sellable quantity while held units remain reserved', function () {
  var product = rice(4, 3);
  var items = [orderLine(product, 1)];

  assert.equal(inventory.check([product], items).ok, true);
  inventory.reserve([product], items);
  assert.deepEqual(stockCounts(product), { stock: 3, reserved: 3 });
  assert.equal(inventory.getSellableStock(product), 0);
  assert.equal(inventory.check([product], items).ok, false);
});

test('repeated product lines cannot exceed the combined sellable quantity', function () {
  var product = rice(5, 3);
  var line = orderLine(product, 1);

  assert.equal(inventory.check([product], [line, line]).ok, true);
  assert.equal(inventory.check([product], [line, line, line]).ok, false);
  assert.deepEqual(stockCounts(product), { stock: 5, reserved: 3 });
});

test('cancellation restores physical stock exactly once and preserves reserved units', function () {
  var product = rice(4, 3);
  var order = { id: 1002, status: 'pending', paymentMode: 'cash', items: [orderLine(product, 1)] };
  var db = { products: [product], orders: [order] };

  inventory.reserve(db.products, order.items);
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.deepEqual(stockCounts(product), { stock: 4, reserved: 3 });
  assert.equal(inventory.getSellableStock(product), 1);
  assert.deepEqual(orders.cancel(db, order.id), {
    ok: false,
    error: 'Order #1002 is already cancelled'
  });
  assert.deepEqual(stockCounts(product), { stock: 4, reserved: 3 });
});
