const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderData() {
  return { orders: [
    { id: 1008, date: '15/03/2022' },
    { id: 1004, date: '30/01/2022' },
    { id: 1001, date: '28/12/2021' }
  ] };
}

function orderIds(list) {
  return list.map(function (order) { return order.id; });
}

function customerData() {
  return {
    customers: [{ id: 1, name: 'Meera Joshi', openingBalance: 450,
      totalBilled: 1982.01, totalSettled: 1200, balance: 1232.01 }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('CURRENT BEHAVIOUR: list sorts orders by newest date first', function () {
  assert.deepEqual(orderIds(orders.list(orderData())), [1008, 1004, 1001]);
});

test('CURRENT BEHAVIOUR: date picker filters compare dates chronologically', function () {
  assert.deepEqual(orderIds(orders.list(orderData(), { from: '2022-01-30', to: '2022-03-15' })), [1008, 1004]);
  assert.deepEqual(orderIds(orders.list(orderData(), { from: '2022-02-01' })), [1008]);
  assert.deepEqual(orderIds(orders.list(orderData(), { to: '2022-01-30' })), [1004, 1001]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns sortable keys and rejects malformed dates', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '2022-03-15');
  assert.equal(dates.normalizeDateKey('2022-99-42'), '');
  assert.equal(dates.normalizeDateKey('not a date'), '');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement updates the balance', function () {
  const db = customerData();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(db.settlements[0], result.settlement);
  assert.equal(db.nextSettlementId, 502);
});

test('CURRENT BEHAVIOUR: string settlement updates totalSettled numerically', function () {
  const db = customerData();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected without changes', function () {
  [0, -500].forEach(function (amount) {
    const db = customerData();
    assert.deepEqual(ledger.recordSettlement(db, 1, amount), {
      ok: false, error: 'Settlement amount must be greater than zero'
    });
    assert.deepEqual(db, customerData());
  });
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected without changes', function () {
  const db = customerData();
  const result = ledger.recordSettlement(db, 1, 'abc');
  assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
  assert.deepEqual(db, customerData());
});

test('Correct behaviour: orders sort by date and include both date-range boundaries', function () {
  assert.deepEqual(orderIds(orders.list(orderData())), [1008, 1004, 1001]);
  assert.deepEqual(orderIds(orders.list(orderData(), { from: '2022-01-30', to: '2022-03-15' })), [1008, 1004]);
  assert.deepEqual(orderIds(orders.list(orderData(), { from: '2022-02-01' })), [1008]);
  assert.deepEqual(orderIds(orders.list(orderData(), { to: '2022-01-30' })), [1004, 1001]);
});

test('Correct behaviour: numeric and string settlements update the balance numerically', function () {
  [500, '500'].forEach(function (amount) {
    const db = customerData();
    const result = ledger.recordSettlement(db, 1, amount);
    assert.equal(result.ok, true);
    assert.equal(db.customers[0].totalSettled, 1700);
    assert.equal(db.customers[0].balance, 732.01);
    assert.equal(result.settlement.amount, 500);
  });
});

test('Correct behaviour: invalid settlements leave the ledger unchanged', function () {
  [0, -500, 'abc', Infinity].forEach(function (amount) {
    const db = customerData();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, customerData());
  });
});
