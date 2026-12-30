var test = require('node:test');
var assert = require('node:assert');

var orderInput = require('../lib/order-input');

var PRODUCTS = [
  { id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006', price: 640, stock: 10, reserved: 2 }
];

test('order quantities accept positive whole numbers and numeric strings', function () {
  assert.strictEqual(orderInput.parseQuantity(2), 2);
  assert.strictEqual(orderInput.parseQuantity(' 3 '), 3);
  assert.strictEqual(orderInput.parseQuantity('001'), 1);
});

test('order quantities reject zero, negative, fractional and nonnumeric values', function () {
  [0, -1, 1.5, '0', '-1', '1.5', 'invalid', '', null, true].forEach(function (quantity) {
    assert.strictEqual(orderInput.parseQuantity(quantity), null, String(quantity));
  });
});

test('invalid quantities reject the complete order before changing products', function () {
  var before = JSON.stringify(PRODUCTS);
  [0, -1, 1.5, 'invalid'].forEach(function (quantity) {
    var result = orderInput.validate(PRODUCTS, { items: [{ id: 1, qty: quantity }] });
    assert.strictEqual(result.ok, false);
    assert.match(result.error, /positive integer/);
    assert.strictEqual(JSON.stringify(PRODUCTS), before);
  });
});

test('only pending and completed orders are accepted; omitted status defaults to completed', function () {
  var items = [{ id: 1, qty: 1 }];
  assert.strictEqual(orderInput.validate(PRODUCTS, { items: items }).status, 'completed');
  assert.strictEqual(orderInput.validate(PRODUCTS, { items: items, status: 'pending' }).status, 'pending');
  assert.strictEqual(orderInput.validate(PRODUCTS, { items: items, status: 'completed' }).status, 'completed');

  var before = JSON.stringify(PRODUCTS);
  var result = orderInput.validate(PRODUCTS, { items: items, status: 'cancelled' });
  assert.strictEqual(result.ok, false);
  assert.strictEqual(JSON.stringify(PRODUCTS), before);
});

test('validated orders preserve product fields and normalize quantity', function () {
  var result = orderInput.validate(PRODUCTS, { items: [{ id: 1, qty: '2' }], status: 'pending' });
  assert.deepStrictEqual(result, {
    ok: true,
    status: 'pending',
    items: [{ id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006', price: 640, qty: 2 }]
  });
});
