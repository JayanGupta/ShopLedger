const test = require('node:test');
const assert = require('node:assert');

const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderDb() {
  return {
    orders: [
      { id: 1, date: '15/03/2022' },
      { id: 2, date: '30/01/2022' },
      { id: 3, date: '28/12/2021' }
    ]
  };
}

function ledgerDb() {
  return {
    nextSettlementId: 501,
    settlements: [],
    customers: [{
      id: 1,
      name: 'Test Customer',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01
    }]
  };
}

test('orders.list sorts mixed DD/MM/YYYY dates newest first by calendar date', function () {
  const result = orders.list(orderDb());
  assert.deepStrictEqual(result.map(function (order) { return order.id; }), [1, 2, 3]);
});

test('YYYY-MM-DD from/to filters select orders by calendar date', function () {
  const db = orderDb();
  const fromResult = orders.list(db, { from: '2022-03-01' });
  const rangeResult = orders.list(db, { from: '2022-03-01', to: '2022-03-31' });

  assert.deepStrictEqual(fromResult.map(function (order) { return order.id; }), [1]);
  assert.deepStrictEqual(rangeResult.map(function (order) { return order.id; }), [1]);
});

test('dates.normalizeDateKey returns sortable keys for picker and Indian dates', function () {
  assert.strictEqual(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.strictEqual(dates.normalizeDateKey(' 15/03/2022 '), '2022-03-15');
  assert.strictEqual(dates.normalizeDateKey('2022-3'), '2022-3');
  assert.strictEqual(dates.normalizeDateKey(''), '');
  assert.strictEqual(dates.getFiscalYear('15/03/2022'), 'FY21-22');
  assert.strictEqual(dates.getFiscalYear('15/04/2022'), 'FY22-23');
});

test('CURRENT BEHAVIOUR: numeric settlement amount updates settled total and balance arithmetically', function () {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, 500);

  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.customer.totalSettled, 1700);
  assert.strictEqual(result.customer.balance, 732.01);
  assert.strictEqual(result.settlement.amount, 500);
  assert.strictEqual(db.settlements.length, 1);
});

test('string settlement amount is converted before updating customer balance', function () {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, '500');

  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.customer.totalSettled, 1700);
  assert.strictEqual(result.customer.balance, 732.01);
  assert.strictEqual(result.settlement.amount, 500);
  assert.strictEqual(db.settlements.length, 1);
});

test('CURRENT BEHAVIOUR: zero and negative settlement amounts are rejected without mutation', function () {
  [0, -5].forEach(function (amount) {
    const db = ledgerDb();
    const result = ledger.recordSettlement(db, 1, amount);

    assert.strictEqual(result.ok, false);
    assert.strictEqual(result.error, 'Settlement amount must be greater than zero');
    assert.strictEqual(db.customers[0].totalSettled, 1200);
    assert.strictEqual(db.customers[0].balance, 1232.01);
    assert.strictEqual(db.settlements.length, 0);
  });
});

test('non-numeric settlement string is rejected without mutating totals', function () {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, 'abc');

  assert.strictEqual(result.ok, false);
  assert.strictEqual(result.error, 'Settlement amount must be greater than zero');
  assert.strictEqual(db.customers[0].totalSettled, 1200);
  assert.strictEqual(db.customers[0].balance, 1232.01);
  assert.strictEqual(db.settlements.length, 0);
});

test('correct behaviour: order dates are chronological, filters honor picker dates, and settlements validate numbers', function () {
  const db = orderDb();
  const chronological = orders.list(db);
  assert.deepStrictEqual(chronological.map(function (order) { return order.id; }), [1, 2, 3]);

  const january = orders.list(db, { from: '2022-01-01', to: '2022-02-01' });
  assert.deepStrictEqual(january.map(function (order) { return order.id; }), [2]);

  const march = orders.list(db, { from: '2022-03-01', to: '2022-03-31' });
  assert.deepStrictEqual(march.map(function (order) { return order.id; }), [1]);

  const meera = {
    id: 1,
    name: 'Meera Joshi',
    openingBalance: 450,
    totalBilled: 1982.01,
    totalSettled: 1200,
    balance: 1232.01
  };
  const ledgerData = { nextSettlementId: 1, settlements: [], customers: [meera] };
  const paid = ledger.recordSettlement(ledgerData, 1, '500');
  assert.strictEqual(paid.ok, true);
  assert.strictEqual(meera.totalSettled, 1700);
  assert.strictEqual(meera.balance, 732.01);
  assert.strictEqual(ledgerData.settlements[0].amount, 500);

  [0, -1, 'not-a-number'].forEach(function (amount) {
    const invalidCustomer = {
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01
    };
    const invalidDb = { nextSettlementId: 1, settlements: [], customers: [invalidCustomer] };
    const result = ledger.recordSettlement(invalidDb, 1, amount);
    assert.strictEqual(result.ok, false);
    assert.strictEqual(invalidCustomer.totalSettled, 1200);
    assert.strictEqual(invalidCustomer.balance, 1232.01);
    assert.strictEqual(invalidDb.settlements.length, 0);
  });
});
