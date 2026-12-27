'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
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

function customerDb() {
  return {
    nextSettlementId: 501,
    settlements: [],
    customers: [{
      id: 1,
      name: 'Test Customer',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01
    }]
  };
}

test('CORRECT BEHAVIOUR: orders.list sorts mixed DD/MM/YYYY dates newest first', () => {
  const result = orders.list(orderDb(), {});
  assert.deepEqual(result.map((order) => order.date), [
    '15/03/2022', '30/01/2022', '28/12/2021'
  ]);
});

test('CORRECT BEHAVIOUR: orders.list from YYYY-MM-DD keeps dates on or after the boundary', () => {
  const result = orders.list(orderDb(), { from: '2022-01-01' });
  assert.deepEqual(result.map((order) => order.date), [
    '15/03/2022', '30/01/2022'
  ]);
});

test('CORRECT BEHAVIOUR: orders.list to YYYY-MM-DD keeps dates on or before the boundary', () => {
  const result = orders.list(orderDb(), { to: '2022-02-01' });
  assert.deepEqual(result.map((order) => order.date), [
    '30/01/2022', '28/12/2021'
  ]);
});

test('CORRECT BEHAVIOUR: orders.list YYYY-MM-DD range is inclusive', () => {
  const result = orders.list(orderDb(), {
    from: '2022-01-01',
    to: '2022-02-01'
  });
  assert.deepEqual(result.map((order) => order.date), ['30/01/2022']);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey normalizes ISO and passes DD/MM/YYYY through', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
});

test('CURRENT BEHAVIOUR: dates.getFiscalYear gives the same fiscal year for both date formats', () => {
  assert.equal(dates.getFiscalYear('2022-03-15'), 'FY21-22');
  assert.equal(dates.getFiscalYear('15/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
  assert.equal(dates.getFiscalYear('01/04/2022'), 'FY22-23');
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement with numeric 500 updates totals numerically', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CORRECT BEHAVIOUR: ledger.recordSettlement with string 500 updates totals numerically', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(typeof result.settlement.amount, 'number');
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement rejects zero without changing customer', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 0);
  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement rejects negative amount without changing customer', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, -1);
  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('CORRECT BEHAVIOUR: ledger.recordSettlement rejects non-numeric string without mutation', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 'not-a-number');
  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
  assert.equal(db.nextSettlementId, 501);
});

function fullOrderDb() {
  return {
    orders: [
      { id: 301, date: '14/01/2022' },
      { id: 120, date: '28/12/2021' },
      { id: 405, date: '04/03/2022' },
      { id: 202, date: '02/02/2022' },
      { id: 101, date: '05/01/2022' },
      { id: 501, date: '15/03/2022' },
      { id: 404, date: '04/03/2022' },
      { id: 218, date: '18/02/2022' },
      { id: 130, date: '30/01/2022' }
    ]
  };
}

test('CORRECT BEHAVIOUR: orders.list sorts all real dates newest first and same-date IDs descending', () => {
  const result = orders.list(fullOrderDb(), {});
  assert.deepEqual(result.map((order) => order.id), [
    501, 405, 404, 218, 202, 130, 301, 101, 120
  ]);
});

test('CORRECT BEHAVIOUR: orders.list includes both ends of a year-crossing YYYY-MM-DD range', () => {
  const result = orders.list(fullOrderDb(), {
    from: '2021-12-01',
    to: '2022-01-31'
  });
  assert.deepEqual(result.map((order) => order.id), [130, 301, 101, 120]);
});

test('CORRECT BEHAVIOUR: orders.list applies an inclusive from-only YYYY-MM-DD filter', () => {
  const result = orders.list(fullOrderDb(), { from: '2022-02-01' });
  assert.deepEqual(result.map((order) => order.id), [501, 405, 404, 218, 202]);
});

test('CORRECT BEHAVIOUR: orders.list applies an inclusive to-only YYYY-MM-DD filter', () => {
  const result = orders.list(fullOrderDb(), { to: '2022-01-14' });
  assert.deepEqual(result.map((order) => order.id), [301, 101, 120]);
});

test('CORRECT BEHAVIOUR: dates.getFiscalYear handles both formats around April 1', () => {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-03-31'), 'FY21-22');
  assert.equal(dates.getFiscalYear('01/04/2022'), 'FY22-23');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('CORRECT BEHAVIOUR: ledger.recordSettlement treats numeric 500 as a number', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(typeof result.settlement.amount, 'number');
  assert.equal(result.settlement.amount, 500);
});

test('CORRECT BEHAVIOUR: ledger.recordSettlement converts string 500 to a number', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(typeof result.settlement.amount, 'number');
  assert.equal(result.settlement.amount, 500);
});

test('CORRECT BEHAVIOUR: ledger.recordSettlement adds decimal string amounts as numbers', () => {
  const db = customerDb();
  db.customers[0].totalSettled = 1200.20;
  const result = ledger.recordSettlement(db, 1, '0.10');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1200.3);
  assert.equal(typeof result.settlement.amount, 'number');
  assert.equal(result.settlement.amount, 0.1);
});

const invalidSettlementAmounts = [
  ['number zero', 0],
  ['sub-paise amount', 0.001],
  ['string zero', '0'],
  ['negative number', -5],
  ['negative string', '-5'],
  ['alphabetic string', 'abc'],
  ['empty string', ''],
  ['null', null],
  ['undefined', undefined],
  ['NaN', NaN],
  ['Infinity', Infinity],
  ['numeric prefix string', '500abc'],
  ['boolean', true],
  ['array', [500]]
];

for (const [label, amount] of invalidSettlementAmounts) {
  test(`CORRECT BEHAVIOUR: ledger.recordSettlement rejects ${label} without mutation`, () => {
    const db = customerDb();
    const customerBefore = { ...db.customers[0] };
    const settlementsBefore = db.settlements.map((entry) => ({ ...entry }));
    const nextSettlementIdBefore = db.nextSettlementId;
    const result = ledger.recordSettlement(db, 1, amount);
    assert.equal(result.ok, false);
    assert.deepEqual(db.customers[0], customerBefore);
    assert.deepEqual(db.settlements, settlementsBefore);
    assert.equal(db.nextSettlementId, nextSettlementIdBefore);
  });
}
