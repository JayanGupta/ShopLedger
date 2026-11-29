const test = require('node:test');
const assert = require('node:assert');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(overrides) {
  return Object.assign({
    id: 1,
    sku: 'TEST-001',
    name: 'Test Product',
    hsn: '1006',
    price: 100,
    stock: 1,
    reserved: 0
  }, overrides || {});
}

test('CORRECT BEHAVIOUR: exact sellable quantity is accepted and cancellation restores it once', function () {
  var p = product({ id: 2, stock: 4, reserved: 3 });
  var order = {
    id: 9002,
    date: '29/11/2026',
    customer: 'Walk-in',
    customerId: null,
    paymentMode: 'cash',
    status: 'pending',
    items: [{
      id: p.id,
      sku: p.sku,
      name: p.name,
      hsn: p.hsn,
      price: p.price,
      qty: 1
    }],
    coupon: '',
    subtotal: 100,
    discount: 0,
    tax: 5,
    total: 105
  };
  var db = { products: [p], orders: [order] };

  assert.deepStrictEqual(inventory.check(db.products, order.items), { ok: true });

  inventory.reserve(db.products, order.items);
  assert.strictEqual(p.stock, 3);
  assert.strictEqual(p.reserved, 3);

  var cancelled = orders.cancel(db, order.id, 'correctness test');
  assert.strictEqual(cancelled.ok, true);
  assert.strictEqual(p.stock, 4);
  assert.strictEqual(p.reserved, 3);

  var cancelledAgain = orders.cancel(db, order.id, 'correctness test again');
  assert.strictEqual(cancelledAgain.ok, false);
  assert.strictEqual(p.stock, 4);
  assert.strictEqual(p.reserved, 3);
});

test('CORRECT BEHAVIOUR: qty 1 is accepted when sellable stock is 1', function () {
  var result = inventory.check([product({ stock: 1, reserved: 0 })], [{ id: 1, qty: 1 }]);

  assert.deepStrictEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: qty 2 is rejected when sellable stock is 1', function () {
  var result = inventory.check([product({ stock: 1, reserved: 0 })], [{ id: 1, qty: 2 }]);

  assert.strictEqual(result.ok, false);
  assert.strictEqual(result.msg, 'Test Product is out of stock (1 sellable available)');
});

test('CURRENT BEHAVIOUR: qty 0 is accepted when sellable stock is 1', function () {
  var result = inventory.check([product({ stock: 1, reserved: 0 })], [{ id: 1, qty: 0 }]);

  assert.deepStrictEqual(result, { ok: true });
});

test('CORRECT BEHAVIOUR: stock 4 with reserved 3 accepts qty 1', function () {
  var result = inventory.check([product({ stock: 4, reserved: 3 })], [{ id: 1, qty: 1 }]);

  assert.deepStrictEqual(result, { ok: true });
});

test('CORRECT BEHAVIOUR: cancelling a pending order restores stock once', function () {
  var p = product({ stock: 4, reserved: 3 });
  var order = {
    id: 9001,
    date: '29/11/2026',
    customer: 'Walk-in',
    customerId: null,
    paymentMode: 'cash',
    status: 'pending',
    items: [{
      id: p.id,
      sku: p.sku,
      name: p.name,
      hsn: p.hsn,
      price: p.price,
      qty: 1
    }],
    coupon: '',
    subtotal: 100,
    discount: 0,
    tax: 5,
    total: 105
  };
  var db = { products: [p], orders: [order] };
  var snapshots = {
    before: { stock: p.stock, reserved: p.reserved }
  };

  inventory.reserve(db.products, order.items);
  snapshots.afterReserve = { stock: p.stock, reserved: p.reserved };

  var result = orders.cancel(db, order.id, 'characterization test');
  snapshots.afterCancel = { stock: p.stock, reserved: p.reserved };

  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.order.status, 'cancelled');
  assert.deepStrictEqual(snapshots, {
    before: { stock: 4, reserved: 3 },
    afterReserve: { stock: 3, reserved: 3 },
    afterCancel: { stock: 4, reserved: 3 }
  });
});
