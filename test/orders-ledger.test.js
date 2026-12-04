const test = require('node:test');
const assert = require('node:assert/strict');

const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function order(id, date) {
  return { id, date, customer: `Customer ${id}`, status: 'completed' };
}

function ordersDb() {
  return {
    orders: [
      order(1, '15/03/2022'),
      order(2, '30/01/2022'),
      order(3, '28/12/2021')
    ]
  };
}

function ledgerDb(amount = 500) {
  return {
    nextSettlementId: 505,
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: [],
    amount
  };
}

test('CURRENT BEHAVIOUR: orders.list sorts DD/MM/YYYY dates chronologically', () => {
  const result = orders.list(ordersDb(), {});
  assert.deepEqual(result.map((item) => item.id), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: orders.list YYYY-MM-DD from filter uses real dates', () => {
  const result = orders.list(ordersDb(), { from: '2022-01-01' });
  assert.deepEqual(result.map((item) => item.id), [1, 2]);
});

test('CURRENT BEHAVIOUR: orders.list YYYY-MM-DD to filter uses real dates', () => {
  const result = orders.list(ordersDb(), { to: '2022-02-01' });
  assert.deepEqual(result.map((item) => item.id), [2, 3]);
});

test('CURRENT BEHAVIOUR: orders.list combined date filters use real dates', () => {
  const result = orders.list(ordersDb(), { from: '2022-01-01', to: '2022-02-01' });
  assert.deepEqual(result.map((item) => item.id), [2]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts picker dates and preserves stored dates', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 2022-01-30 '), '30/01/2022');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement reduces Meera balance to ₹732.01', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, 500, 'cash', 'Part payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement is converted to a number', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'cash', 'Part payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero settlement is rejected', () => {
  const result = ledger.recordSettlement(ledgerDb(), 1, 0, 'cash', 'Invalid');
  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
});

test('CURRENT BEHAVIOUR: negative settlement is rejected', () => {
  const result = ledger.recordSettlement(ledgerDb(), 1, -25, 'cash', 'Invalid');
  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected', () => {
  const result = ledger.recordSettlement(ledgerDb(), 1, 'not-a-number', 'cash', 'Invalid');

  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
});

test('CORRECT BEHAVIOUR: orders use chronological filters and settlements use validated numbers', () => {
  assert.deepEqual(
    orders.list(ordersDb(), {}).map((item) => item.id),
    [1, 2, 3]
  );
  assert.deepEqual(
    orders.list(ordersDb(), { from: '2022-01-01' }).map((item) => item.id),
    [1, 2]
  );
  assert.deepEqual(
    orders.list(ordersDb(), { to: '2022-02-01' }).map((item) => item.id),
    [2, 3]
  );
  assert.deepEqual(
    orders.list(ordersDb(), { from: '2022-01-01', to: '2022-02-01' }).map((item) => item.id),
    [2]
  );

  const stringSettlementDb = ledgerDb();
  const stringSettlement = ledger.recordSettlement(stringSettlementDb, 1, '500', 'cash', 'Part payment');
  assert.equal(stringSettlement.ok, true);
  assert.equal(stringSettlement.customer.totalSettled, 1700);
  assert.equal(stringSettlement.customer.balance, 732.01);
  assert.equal(stringSettlement.settlement.amount, 500);

  for (const amount of [0, -25, 'not-a-number']) {
    const invalid = ledger.recordSettlement(ledgerDb(), 1, amount, 'cash', 'Invalid');
    assert.equal(invalid.ok, false);
    assert.equal(invalid.error, 'Settlement amount must be greater than zero');
  }
});
