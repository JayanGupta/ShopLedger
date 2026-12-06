'use strict';

const test = require('node:test');
const assert = require('node:assert');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderDb() {
  return {
    orders: [
      { id: 1008, date: '15/03/2022' },
      { id: 1004, date: '30/01/2022' },
      { id: 1001, date: '28/12/2021' }
    ]
  };
}

function ledgerDb() {
  return {
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01,
      creditLimit: 5000
    }],
    nextSettlementId: 501,
    settlements: []
  };
}

test('FIXED BEHAVIOUR: orders.list default ordering is newest first by date', () => {
  const result = orders.list(orderDb(), {});
  assert.deepStrictEqual(result.map(order => order.date), [
    '15/03/2022',
    '30/01/2022',
    '28/12/2021'
  ]);
});

test('FIXED BEHAVIOUR: orders.list applies ISO date filters by calendar date', () => {
  const result = orders.list(orderDb(), {
    from: '2022-01-01',
    to: '2022-01-31'
  });
  assert.deepStrictEqual(result.map(order => order.date), ['30/01/2022']);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts ISO text to DD/MM/YYYY text', () => {
  assert.strictEqual(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.strictEqual(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
});

test('CURRENT BEHAVIOUR: numeric settlement of 500 updates Meera balance arithmetically', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, 500, 'upi', 'Counter payment');

  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.customer.totalSettled, 1700);
  assert.strictEqual(result.customer.balance, 732.01);
  assert.strictEqual(result.settlement.amount, 500);
});

test('FIXED BEHAVIOUR: string settlement of "500" is added numerically', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', 'JSON string amount');

  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.customer.totalSettled, 1700);
  assert.strictEqual(result.customer.balance, 732.01);
  assert.strictEqual(result.settlement.amount, 500);
});

for (const amount of [0, -500]) {
  test(`CURRENT BEHAVIOUR: settlement amount ${amount} is rejected`, () => {
    const db = ledgerDb();
    const result = ledger.recordSettlement(db, 1, amount, 'upi', 'Invalid amount');

    assert.strictEqual(result.ok, false);
    assert.strictEqual(result.error, 'Settlement amount must be greater than zero');
    assert.strictEqual(db.customers[0].totalSettled, 1200);
    assert.strictEqual(db.customers[0].balance, 1232.01);
    assert.strictEqual(db.settlements.length, 0);
  });
}

test('FIXED BEHAVIOUR: non-numeric settlement string is rejected without changing the ledger', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, 'banana', 'upi', 'Invalid text');

  assert.strictEqual(result.ok, false);
  assert.strictEqual(result.customer, undefined);
  assert.strictEqual(db.customers[0].totalSettled, 1200);
  assert.strictEqual(db.customers[0].balance, 1232.01);
  assert.strictEqual(db.settlements.length, 0);
  assert.strictEqual(db.nextSettlementId, 501);
});

const correctOrderDates = [
  { id: 1008, date: '15/03/2022' },
  { id: 1004, date: '30/01/2022' },
  { id: 1001, date: '28/12/2021' }
];

test('CORRECT BEHAVIOUR: orders.list sorts newest first by real date', () => {
  const result = orders.list({ orders: correctOrderDates }, {});
  assert.deepStrictEqual(result.map(order => order.date), [
    '15/03/2022',
    '30/01/2022',
    '28/12/2021'
  ]);
});

test('CORRECT BEHAVIOUR: ISO from/to filters include only dates in range', () => {
  const result = orders.list({ orders: correctOrderDates }, {
    from: '2022-01-01',
    to: '2022-01-31'
  });
  assert.deepStrictEqual(result.map(order => order.date), ['30/01/2022']);
});

test('CORRECT BEHAVIOUR: string settlement amount is converted before balance arithmetic', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', 'JSON string amount');

  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.customer.totalSettled, 1700);
  assert.strictEqual(result.customer.balance, 732.01);
  assert.strictEqual(result.settlement.amount, 500);
});

test('CORRECT BEHAVIOUR: non-numeric settlement amount is rejected without mutation', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, 'banana', 'upi', 'Invalid text');

  assert.strictEqual(result.ok, false);
  assert.strictEqual(result.customer, undefined);
  assert.strictEqual(db.customers[0].totalSettled, 1200);
  assert.strictEqual(db.customers[0].balance, 1232.01);
  assert.strictEqual(db.settlements.length, 0);
  assert.strictEqual(db.nextSettlementId, 501);
});
