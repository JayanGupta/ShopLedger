var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var ledger = require('../lib/ledger');
var store = require('../lib/store');
var Module = require('node:module');

function order(id, date) {
  return { id: id, date: date, customer: 'Customer ' + id, items: [], status: 'completed' };
}

test('order history sorts DD/MM/YYYY dates newest first and filters inclusive ranges', function () {
  var db = { orders: [order(1001, '28/12/2021'), order(1004, '30/01/2022'), order(1008, '15/03/2022')] };
  assert.deepEqual(orders.list(db, {}).map(function (o) { return o.id; }), [1008, 1004, 1001]);
  assert.deepEqual(orders.list(db, { from: '2022-01-01', to: '2022-02-01' }).map(function (o) { return o.id; }), [1004]);
});

test('Khata settlement accepts numeric strings and keeps balances numeric', function () {
  var customer = { id: 1, name: 'Meera', openingBalance: 0, totalBilled: 2000, totalSettled: 1200 };
  var db = { customers: [customer], settlements: [], nextSettlementId: 501 };
  var result = ledger.recordSettlement(db, 1, '500', 'cash', 'part payment');
  assert.equal(result.ok, true);
  assert.equal(customer.totalSettled, 1700);
  assert.equal(typeof customer.totalSettled, 'number');
  assert.equal(customer.balance, 300);
  assert.equal(typeof customer.balance, 'number');
  assert.equal(result.settlement.amount, 500);
  assert.equal(ledger.listCustomers(db)[0].balance, 300);
});

test('customer settlement route records normalized amount and returns Balance Due', function () {
  var customer = { id: 1, name: 'Meera', openingBalance: 0, totalBilled: 2000, totalSettled: 1200 };
  var db = {
    customers: [customer], settlements: [], auditLog: [], nextSettlementId: 501,
    orders: [order(1001, '28/12/2021'), order(1004, '30/01/2022'), order(1008, '15/03/2022')]
  };
  var handlers = {};
  var originalLoad = Module._load;
  var oldRead = store.read;
  var oldWrite = store.write;
  Module._load = function (request, parent, isMain) {
    if (request === 'express') {
      return {
        Router: function () {
          return {
            get: function () {},
            post: function (path, handler) { handlers[path] = handler; }
          };
        }
      };
    }
    return originalLoad.call(this, request, parent, isMain);
  };

  var response = {
    statusCode: 200,
    body: null,
    status: function (code) { this.statusCode = code; return this; },
    json: function (body) { this.body = body; return this; }
  };
  try {
    delete require.cache[require.resolve('../routes/customers')];
    require('../routes/customers');
    store.read = function () { return db; };
    store.write = function () {};
    assert.equal(typeof handlers['/customers/:id/settle'], 'function');
    handlers['/customers/:id/settle']({
      params: { id: '1' },
      body: { amount: '500', mode: 'cash' }
    }, response);
  } finally {
    Module._load = originalLoad;
    store.read = oldRead;
    store.write = oldWrite;
    delete require.cache[require.resolve('../routes/customers')];
  }

  assert.equal(response.statusCode, 201);
  assert.equal(response.body.customer.balance, 300);
  assert.equal(typeof response.body.customer.totalSettled, 'number');
  assert.equal(response.body.customer.totalSettled, 1700);
  assert.equal(response.body.settlement.amount, 500);
  assert.equal(db.settlements[0].amount, 500);
});
