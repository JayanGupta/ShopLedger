const test = require('node:test');
const assert = require('node:assert').strict;
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

const history = {
  orders: ['15/03/2022', '30/01/2022', '28/12/2021'].map(date => ({ date }))
};

function listedDates(filters) {
  return orders.list(history, filters).map(order => order.date);
}

function fixture() {
  return {
    customers: [{
      id: 1, name: 'Meera', openingBalance: 0, totalBilled: 2432.01,
      totalSettled: 1200, balance: 1232.01
    }],
    nextSettlementId: 1,
    settlements: []
  };
}

test('CURRENT BEHAVIOUR: default history sorts newest date first', () => {
  assert.deepEqual(listedDates(), ['15/03/2022', '30/01/2022', '28/12/2021']);
});

test('CURRENT BEHAVIOUR: January boundaries exclude other months', () => {
  assert.deepEqual(listedDates({ from: '2022-01-01', to: '2022-01-31' }),
    ['30/01/2022']);
});

test('CURRENT BEHAVIOUR: normalizeDateKey preserves day-first format', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 30/01/2022 '), '30/01/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement reduces the balance', () => {
  const db = fixture();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement reduces the balance', () => {
  const db = fixture();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

for (const amount of [0, -10]) {
  test('CURRENT BEHAVIOUR: rejects settlement amount ' + amount, () => {
    const db = fixture();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, fixture());
  });
}

test('CURRENT BEHAVIOUR: rejects non-numeric settlement text', () => {
  const db = fixture();
  const result = ledger.recordSettlement(db, 1, 'oops');
  assert.equal(result.ok, false);
  assert.deepEqual(db, fixture());
});

test('order history and Khata settlements use calendar dates and numeric amounts', () => {
  assert.deepEqual(listedDates(), ['15/03/2022', '30/01/2022', '28/12/2021']);
  assert.deepEqual(listedDates({ from: '2022-01-30' }), ['15/03/2022', '30/01/2022']);
  assert.deepEqual(listedDates({ to: '2022-01-30' }), ['30/01/2022', '28/12/2021']);
  assert.deepEqual(listedDates({ from: '2022-01-30', to: '2022-01-30' }), ['30/01/2022']);
  const db = fixture();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  for (const amount of ['oops', Infinity, true, [500]]) {
    const invalidDb = fixture();
    assert.equal(ledger.recordSettlement(invalidDb, 1, amount).ok, false);
    assert.deepEqual(invalidDb, fixture());
  }
});

test('settlements require whole paise and accept one paisa', () => {
  const db = fixture();
  for (const amount of [0.001, '0.009', 1.005]) {
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, fixture());
  }
  assert.equal(ledger.recordSettlement(db, 1, '0.01').customer.balance, 1232);
});
