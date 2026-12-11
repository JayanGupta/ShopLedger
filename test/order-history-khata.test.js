var assert = require('node:assert/strict');
var once = require('node:events').once;
var fs = require('node:fs');
var path = require('node:path');
var test = require('node:test');
var app = require('../server');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');
var orders = require('../lib/orders');
var store = require('../lib/store');

function seedCopy() {
  return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'db.json'), 'utf8'));
}

async function startApi(t) {
  var db = seedCopy();
  t.mock.method(store, 'read', function () { return structuredClone(db); });
  t.mock.method(store, 'write', function (updated) { db = structuredClone(updated); });

  var server = app.listen(0, '127.0.0.1');
  t.after(function () { return new Promise(function (resolve) { server.close(resolve); }); });
  await once(server, 'listening');
  var base = 'http://127.0.0.1:' + server.address().port + '/api';

  return async function (route, payload) {
    var options = payload === undefined ? undefined : {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    };
    var response = await fetch(base + route, options);
    return { status: response.status, body: await response.json() };
  };
}

function orderIds(list) {
  return list.map(function (order) { return order.id; });
}

test('order history keeps case-insensitive search and status filters', async function (t) {
  var request = await startApi(t);
  var byName = await request('/orders?status=pending&search=SURESH');
  assert.equal(byName.status, 200);
  assert.deepEqual(orderIds(byName.body), [1007]);
  assert.deepEqual((await request('/orders?status=completed&search=SURESH')).body, []);
  assert.deepEqual(orderIds((await request('/orders?search=1004')).body), [1004]);
  assert.deepEqual(orderIds((await request('/orders?search=save10')).body).sort(), [1002, 1004]);
});

test('date helpers preserve fiscal-year boundaries for both date formats', function () {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
  assert.equal(dates.getFiscalYear(''), 'FY21-22');
});

test('Khata accepts numeric payments and preserves overpayments and API defaults', async function (t) {
  var request = await startApi(t);
  var result = await request('/customers/1/settle', { amount: 1500.25 });
  assert.equal(result.status, 201);
  assert.equal(result.body.ok, true);
  assert.equal(result.body.customer.totalSettled, 2700.25);
  assert.equal(result.body.customer.balance, -268.24);
  assert.equal(result.body.settlement.amount, 1500.25);
  assert.equal(result.body.settlement.mode, 'upi');
  assert.equal(result.body.settlement.note, 'Khata settlement');
  assert.deepEqual(await request('/customers/99999/settle', { amount: 1 }), {
    status: 400, body: { error: 'Customer not found' }
  });
});

test('order history lists all eight seed orders newest first', async function (t) {
  var request = await startApi(t);
  var result = await request('/orders');
  assert.equal(result.status, 200);
  assert.deepEqual(orderIds(result.body), [1008, 1007, 1006, 1005, 1004, 1003, 1002, 1001]);
  assert.equal(result.body[0].date, '15/03/2022');
});

test('the January 2022 API filter returns only the three January seed orders', async function (t) {
  var request = await startApi(t);
  var result = await request('/orders?from=2022-01-01&to=2022-01-31');
  assert.equal(result.status, 200);
  assert.deepEqual(orderIds(result.body), [1004, 1003, 1002]);
});

test('date filters include both boundaries across a year change', function () {
  var db = { orders: [
    { id: 1, date: '30/12/2021' },
    { id: 2, date: '31/12/2021' },
    { id: 3, date: '01/01/2022' },
    { id: 4, date: '02/01/2022' }
  ] };
  assert.deepEqual(orderIds(orders.list(db, { from: '2021-12-31', to: '01/01/2022' })), [3, 2]);
  assert.deepEqual(orderIds(orders.list(db, { from: '2022-01-01' })), [4, 3]);
  assert.deepEqual(orderIds(orders.list(db, { to: '2021-12-31' })), [2, 1]);
  assert.deepEqual(orderIds(orders.list(db, { from: '2022-01-01', to: '2022-01-01' })), [3]);
});

test('Meera’s ₹500 form payment persists numeric totals and the correct balance', async function (t) {
  var request = await startApi(t);
  var before = (await request('/customers')).body.customers.find(function (customer) { return customer.id === 1; });
  assert.equal(before.name, 'Meera Joshi');
  assert.equal(before.totalSettled, 1200);
  assert.equal(before.balance, 1232.01);

  var result = await request('/customers/1/settle', { amount: '500', mode: 'cash', note: 'Counter payment' });
  assert.equal(result.status, 201);
  assert.equal(result.body.settlement.amount, 500);
  assert.equal(result.body.settlement.mode, 'cash');
  assert.equal(result.body.settlement.note, 'Counter payment');
  assert.equal(result.body.customer.totalSettled, 1700);
  assert.equal(result.body.customer.balance, 732.01);

  var after = (await request('/customers')).body;
  var meera = after.customers.find(function (customer) { return customer.id === 1; });
  assert.equal(meera.totalSettled, 1700);
  assert.equal(meera.balance, 732.01);
  assert.deepEqual(after.settlements[0], result.body.settlement);
});

test('settlement arithmetic keeps paisa precision', function () {
  var customer = { id: 1, openingBalance: 1, totalSettled: 0.1 };
  var db = { customers: [customer], nextSettlementId: 1 };
  var result = ledger.recordSettlement(db, 1, ' 0.20 ');
  assert.equal(result.ok, true);
  assert.equal(result.settlement.amount, 0.2);
  assert.equal(customer.totalSettled, 0.3);
  assert.equal(customer.balance, 0.7);
});

test('rejects invalid, non-finite, zero, and negative payments without data changes', function () {
  var invalidAmounts = ['not a number', '500 rupees', '0x10', 'Infinity', '1e309', Infinity, NaN,
    undefined, null, true, [500], {}, '', ' ', 0, '0', -500, '-500'];
  var accepted = [];
  invalidAmounts.forEach(function (amount, index) {
    var db = seedCopy();
    var original = structuredClone(db);
    var result = ledger.recordSettlement(db, 1, amount);
    if (result.ok) {
      accepted.push(index);
    } else {
      assert.equal(result.error, 'Settlement amount must be greater than zero');
      assert.deepEqual(db, original);
    }
  });
  assert.deepEqual(accepted.map(function (index) { return invalidAmounts[index]; }), []);
});

test('invalid settlement input returns HTTP 400 and does not add a settlement', async function (t) {
  var request = await startApi(t);
  var before = await request('/customers');
  assert.deepEqual(await request('/customers/1/settle', { amount: '500 rupees' }), {
    status: 400, body: { error: 'Settlement amount must be greater than zero' }
  });
  assert.deepEqual(await request('/customers'), before);
});
