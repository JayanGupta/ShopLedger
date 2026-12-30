const test = require('node:test');
const assert = require('node:assert/strict');

const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

const mixedDateOrders = [
  { id: 1008, date: '15/03/2022', status: 'completed' },
  { id: 1004, date: '30/01/2022', status: 'completed' },
  { id: 1001, date: '28/12/2021', status: 'completed' }
];

function makeLedgerDb() {
  return {
    nextSettlementId: 900,
    settlements: [],
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01,
      creditLimit: 5000
    }]
  };
}

test('REGRESSION: orders.list sorts mixed DD/MM/YYYY dates newest first', () => {
  const result = orders.list({ orders: mixedDateOrders }, {});

  assert.deepEqual(result.map((order) => order.id), [1008, 1004, 1001]);
});

test('REGRESSION: from filter with YYYY-MM-DD includes only dates on or after the boundary', () => {
  const result = orders.list({ orders: mixedDateOrders }, { from: '2022-02-01' });

  assert.deepEqual(result.map((order) => order.id), [1008]);
});

test('REGRESSION: to filter with YYYY-MM-DD includes only dates on or before the boundary', () => {
  const result = orders.list({ orders: mixedDateOrders }, { to: '2022-02-01' });

  assert.deepEqual(result.map((order) => order.id), [1004, 1001]);
});

test('REGRESSION: dates.normalizeDateKey returns chronological keys for both formats', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
  assert.equal(dates.getFiscalYear('15/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-03-15'), 'FY21-22');
});

test('CURRENT BEHAVIOUR: numeric settlement updates Meera balance arithmetically', () => {
  const db = makeLedgerDb();
  const result = ledger.recordSettlement(db, 1, 500, 'cash', 'test payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('REGRESSION: string settlement is normalized before updating totals', () => {
  const db = makeLedgerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'cash', 'test payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(typeof result.customer.totalSettled, 'number');
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero settlement is rejected', () => {
  const db = makeLedgerDb();
  const result = ledger.recordSettlement(db, 1, 0, 'cash', 'test payment');

  assert.equal(result.ok, false);
  assert.equal(result.customer, undefined);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.settlements.length, 0);
});

test('CURRENT BEHAVIOUR: negative settlement is rejected', () => {
  const db = makeLedgerDb();
  const result = ledger.recordSettlement(db, 1, -500, 'cash', 'test payment');

  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.settlements.length, 0);
});

test('REGRESSION: non-numeric settlement is rejected without mutating the customer', () => {
  const db = makeLedgerDb();
  const result = ledger.recordSettlement(db, 1, 'not-a-number', 'cash', 'test payment');

  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});
