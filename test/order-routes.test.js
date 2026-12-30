var test = require('node:test');
var assert = require('node:assert');
var Module = require('module');

var handlers = {};
var originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'express') {
    return {
      Router: function () {
        return {
          get: function (path, handler) { handlers['GET ' + path] = handler; return this; },
          post: function (path, handler) { handlers['POST ' + path] = handler; return this; }
        };
      }
    };
  }
  return originalLoad.call(this, request, parent, isMain);
};
require('../routes/orders');
Module._load = originalLoad;

var store = require('../lib/store');
var createOrder = handlers['POST /orders'];

function makeDb() {
  return {
    nextOrderId: 1009,
    products: [{ id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006', price: 100, stock: 10, reserved: 2 }],
    orders: [],
    customers: [{ id: 2, name: 'Meera', creditLimit: 5000, openingBalance: 0, totalBilled: 0, totalSettled: 0, balance: 0 }],
    settlements: [],
    auditLog: []
  };
}

function invoke(body, db) {
  var originalRead = store.read;
  var originalWrite = store.write;
  var originalAudit = store.appendAudit;
  var writes = 0;
  store.read = function () { return db; };
  store.write = function () { writes++; };
  store.appendAudit = function () {};

  var response = {
    statusCode: 200,
    body: null,
    status: function (code) { this.statusCode = code; return this; },
    json: function (value) { this.body = value; return this; }
  };
  try {
    createOrder({ body: body }, response);
  } finally {
    store.read = originalRead;
    store.write = originalWrite;
    store.appendAudit = originalAudit;
  }
  return { response: response, writes: writes };
}

test('invalid quantities return HTTP 400 without changing stock, Khata, orders or storage', function () {
  [0, -1, 1.5, 'invalid'].forEach(function (quantity) {
    var db = makeDb();
    var before = JSON.stringify(db);
    var result = invoke({
      items: [{ id: 1, qty: quantity }],
      paymentMode: 'khata',
      customerId: 2
    }, db);
    assert.strictEqual(result.response.statusCode, 400, String(quantity));
    assert.strictEqual(JSON.stringify(db), before, String(quantity));
    assert.strictEqual(result.writes, 0, String(quantity));
  });
});

test('cancelled order status returns HTTP 400 before stock or Khata changes', function () {
  var db = makeDb();
  var before = JSON.stringify(db);
  var result = invoke({
    items: [{ id: 1, qty: 1 }],
    paymentMode: 'khata',
    customerId: 2,
    status: 'cancelled'
  }, db);
  assert.strictEqual(result.response.statusCode, 400);
  assert.strictEqual(JSON.stringify(db), before);
  assert.strictEqual(result.writes, 0);
});

test('pending, completed and omitted order statuses create valid orders', function () {
  [
    { supplied: false, expected: 'completed' },
    { supplied: true, status: 'pending', expected: 'pending' },
    { supplied: true, status: 'completed', expected: 'completed' }
  ].forEach(function (testCase) {
    var db = makeDb();
    var body = { items: [{ id: 1, qty: 1 }], paymentMode: 'khata', customerId: 2 };
    if (testCase.supplied) body.status = testCase.status;
    var result = invoke(body, db);
    assert.strictEqual(result.response.statusCode, 201);
    assert.strictEqual(result.response.body.status, testCase.expected);
    assert.strictEqual(db.products[0].stock, 9);
    assert.strictEqual(db.customers[0].totalBilled, 105);
    assert.strictEqual(db.orders.length, 1);
    assert.strictEqual(result.writes, 1);
  });
});
