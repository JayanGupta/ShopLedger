'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const dates = require('../lib/dates');
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');

function orderDb(dateStrings) {
  return {
    orders: dateStrings.map((date, index) => ({
      date,
      fixtureKey: 'order-fixture-' + index
    }))
  };
}

function listedKeys(dateStrings, filters) {
  return orders.list(orderDb(dateStrings), filters).map((order) => order.fixtureKey);
}

function settlementDb() {
  const customerId = Symbol('synthetic-customer');
  return {
    customerId,
    nextSettlementId: 1,
    customers: [{
      id: customerId,
      name: 'Synthetic Customer',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: []
  };
}

test('REGRESSION: sorts newest-first for dates within the same month', () => {
  const keys = listedKeys([
    '02/05/2022',
    '18/05/2022',
    '09/05/2022'
  ]);

  assert.deepEqual(keys, ['order-fixture-1', 'order-fixture-2', 'order-fixture-0']);
});

test('REGRESSION: sorts dates chronologically across months', () => {
  const keys = listedKeys([
    '28/01/2022',
    '15/03/2022',
    '20/02/2022'
  ]);

  assert.deepEqual(keys, ['order-fixture-1', 'order-fixture-2', 'order-fixture-0']);
});

test('REGRESSION: sorts dates chronologically across years', () => {
  const keys = listedKeys([
    '28/12/2021',
    '15/03/2022',
    '30/01/2022'
  ]);

  assert.deepEqual(keys, ['order-fixture-1', 'order-fixture-2', 'order-fixture-0']);
});

test('REGRESSION: equal dates compare equally and preserve input order', () => {
  const keys = listedKeys([
    '15/03/2022',
    '15/03/2022',
    '15/03/2022'
  ]);

  assert.deepEqual(keys, ['order-fixture-0', 'order-fixture-1', 'order-fixture-2']);
});

test('REGRESSION: mixed-date history is consistently newest-first', () => {
  const keys = listedKeys([
    '28/01/2022',
    '15/03/2022',
    '20/02/2022',
    '31/12/2021'
  ]);

  assert.deepEqual(keys, [
    'order-fixture-1',
    'order-fixture-2',
    'order-fixture-0',
    'order-fixture-3'
  ]);
});

test('REGRESSION: from-date filtering includes the start-date boundary', () => {
  const keys = listedKeys([
    '14/03/2022',
    '15/03/2022',
    '16/03/2022'
  ], { from: '2022-03-15' });

  assert.deepEqual(keys, ['order-fixture-2', 'order-fixture-1']);
});

test('REGRESSION: to-date filtering includes the end-date boundary', () => {
  const keys = listedKeys([
    '14/03/2022',
    '15/03/2022',
    '16/03/2022'
  ], { to: '2022-03-15' });

  assert.deepEqual(keys, ['order-fixture-1', 'order-fixture-0']);
});

test('REGRESSION: date range spanning months includes both boundaries', () => {
  const keys = listedKeys([
    '30/01/2022',
    '31/01/2022',
    '01/02/2022',
    '05/02/2022',
    '06/02/2022'
  ], { from: '2022-01-30', to: '2022-02-05' });

  assert.deepEqual(keys, [
    'order-fixture-3',
    'order-fixture-2',
    'order-fixture-1',
    'order-fixture-0'
  ]);
});

test('REGRESSION: date range spanning years includes both boundaries', () => {
  const keys = listedKeys([
    '30/12/2021',
    '31/12/2021',
    '01/01/2022',
    '02/01/2022',
    '03/01/2022'
  ], { from: '2021-12-30', to: '2022-01-02' });

  assert.deepEqual(keys, [
    'order-fixture-3',
    'order-fixture-2',
    'order-fixture-1',
    'order-fixture-0'
  ]);
});

test('REGRESSION: ISO input filters stored DD/MM/YYYY dates chronologically', () => {
  const keys = listedKeys([
    '28/02/2022',
    '01/03/2022',
    '15/03/2022',
    '31/03/2022',
    '01/04/2022'
  ], { from: '2022-03-01', to: '2022-03-31' });

  assert.deepEqual(keys, ['order-fixture-3', 'order-fixture-2', 'order-fixture-1']);
});

test('REGRESSION: parser accepts stored and HTML date formats as the same date', () => {
  assert.equal(dates.parseDate('7/3/2022'), dates.parseDate('2022-03-07'));
});

test('REGRESSION: invalid calendar dates are rejected by the date parser', () => {
  assert.equal(dates.parseDate('31/02/2022'), null);
  assert.equal(dates.parseDate('2022-13-01'), null);
});

test('REGRESSION: string settlement amounts add numerically and update balance', () => {
  const db = settlementDb();
  const result = ledger.recordSettlement(db, db.customerId, '500');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(typeof result.settlement.amount, 'number');
  assert.equal(result.settlement.amount, 500);
  assert.equal(db.settlements.length, 1);
});

test('REGRESSION: invalid settlement amounts reject without changing ledger totals', () => {
  const invalidAmounts = ['', '   ', 'not-a-number', 'Infinity', 0, -1, Infinity, NaN];

  for (const amount of invalidAmounts) {
    const db = settlementDb();
    const customer = db.customers[0];
    const priorTotalSettled = customer.totalSettled;
    const priorBalance = customer.balance;
    const priorNextSettlementId = db.nextSettlementId;
    const result = ledger.recordSettlement(db, db.customerId, amount);

    assert.equal(result.ok, false, 'should reject amount ' + String(amount));
    assert.equal(customer.totalSettled, priorTotalSettled);
    assert.equal(customer.balance, priorBalance);
    assert.equal(ledger.listCustomers(db)[0].balance, priorBalance);
    assert.equal(db.settlements.length, 0);
    assert.equal(db.nextSettlementId, priorNextSettlementId);
  }
});
