var test = require('node:test');
var assert = require('node:assert/strict');

var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function product(overrides) {
  return Object.assign({
    id: 7,
    sku: 'STK-007',
    name: 'Sample stock item',
    category: 'General',
    unit: 'unit',
    hsn: '1006',
    price: 100,
    stock: 1,
    reserved: 0,
    reorderLevel: 1
  }, overrides || {});
}

function orderLine(p, qty) {
  // Match routes/orders.js: id, sku, name, hsn, price, qty.
  return {
    id: p.id,
    sku: p.sku,
    name: p.name,
    hsn: p.hsn,
    price: p.price,
    qty: qty
  };
}

test('CURRENT BEHAVIOUR: inventory.check allows qty 1 when sellable stock is 1', function () {
  var p = product({ stock: 1, reserved: 0 });
  assert.deepEqual(inventory.check([p], [orderLine(p, 1)]), { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects quantities over sellable stock, including duplicate lines', function () {
  var p = product({ stock: 1, reserved: 0 });
  assert.deepEqual(inventory.check([p], [orderLine(p, 2)]), {
    ok: false,
    msg: 'Sample stock item is out of stock (1 sellable available)'
  });
  assert.deepEqual(inventory.check([p], [orderLine(p, 1), orderLine(p, 1)]), {
    ok: false,
    msg: 'Sample stock item is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: inventory.check accepts qty 0 when sellable stock is 1', function () {
  var p = product({ stock: 1, reserved: 0 });
  assert.deepEqual(inventory.check([p], [orderLine(p, 0)]), { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check sees stock 4 reserved 3 as one sellable and allows qty 1', function () {
  var p = product({ stock: 4, reserved: 3 });
  assert.equal(inventory.getSellableStock(p), 1);
  assert.deepEqual(inventory.check([p], [orderLine(p, 1)]), { ok: true });
});

test('CURRENT BEHAVIOUR: reserve then cancel pending order restores stock and leaves reserved unchanged', function () {
  var p = product({ stock: 8, reserved: 2 });
  var line = orderLine(p, 2);
  var db = {
    products: [p],
    orders: [{
      id: 1001,
      date: '01/01/2026',
      customer: 'Walk-in',
      customerId: null,
      paymentMode: 'cash',
      status: 'pending',
      items: [line],
      coupon: '',
      subtotal: 200,
      discount: 0,
      tax: 10,
      total: 210
    }]
  };

  var before = { stock: p.stock, reserved: p.reserved };
  inventory.reserve(db.products, db.orders[0].items);
  var afterReserve = { stock: p.stock, reserved: p.reserved };
  var cancelled = orders.cancel(db, 1001, 'Characterization test');
  var afterCancel = { stock: p.stock, reserved: p.reserved };

  assert.deepEqual(before, { stock: 8, reserved: 2 });
  assert.deepEqual(afterReserve, { stock: 6, reserved: 2 });
  assert.equal(cancelled.ok, true);
  assert.equal(cancelled.order.status, 'cancelled');
  assert.deepEqual(afterCancel, { stock: 8, reserved: 2 });
});

test('CORRECT BEHAVIOUR: inventory.check allows exactly the remaining sellable quantity and rejects more', function () {
  var p = product({ stock: 4, reserved: 3 });
  assert.deepEqual(inventory.check([p], [orderLine(p, 1)]), { ok: true });
  assert.deepEqual(inventory.check([p], [orderLine(p, 2)]), {
    ok: false,
    msg: 'Sample stock item is out of stock (1 sellable available)'
  });
  assert.deepEqual(inventory.check([p], [orderLine(p, 1), orderLine(p, 1)]), {
    ok: false,
    msg: 'Sample stock item is out of stock (1 sellable available)'
  });
});

test('CORRECT BEHAVIOUR: cancelling a reserved pending order restores stock exactly once', function () {
  var p = product({ stock: 8, reserved: 2 });
  var db = {
    products: [p],
    orders: [{
      id: 1002,
      date: '01/01/2026',
      customer: 'Walk-in',
      customerId: null,
      paymentMode: 'cash',
      status: 'pending',
      items: [orderLine(p, 2)],
      coupon: '',
      subtotal: 200,
      discount: 0,
      tax: 10,
      total: 210
    }]
  };

  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 6, reserved: 2 });

  var cancelled = orders.cancel(db, 1002, 'Correct behavior test');
  assert.equal(cancelled.ok, true);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 8, reserved: 2 });

  var secondCancel = orders.cancel(db, 1002, 'Duplicate cancel');
  assert.equal(secondCancel.ok, false);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 8, reserved: 2 });
});
