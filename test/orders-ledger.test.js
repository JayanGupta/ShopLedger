const test = require('node:test');
const assert = require('node:assert/strict');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');
const orders = require('../lib/orders');

function orderDates(filters) {
  const db = {
    orders: [
      { id: 1, date: '15/03/2022' },
      { id: 2, date: '30/01/2022' },
      { id: 3, date: '28/12/2021' }
    ]
  };
  return orders.list(db, filters).map(order => order.date);
}

function meeraLedger() {
  return {
    customers: [{
      id: 1,
      name: 'Meera',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('CURRENT BEHAVIOUR: orders sort newest first across months and years', () => {
  assert.deepEqual(orderDates(), ['15/03/2022', '30/01/2022', '28/12/2021']);
});

test('CURRENT BEHAVIOUR: ISO filters apply inclusive chronological bounds', () => {
  assert.deepEqual(orderDates({ from: '2022-01-30' }), ['15/03/2022', '30/01/2022']);
  assert.deepEqual(orderDates({ to: '2022-03-15' }), ['15/03/2022', '30/01/2022', '28/12/2021']);
  assert.deepEqual(orderDates({ from: '2022-01-30', to: '2022-03-15' }), ['15/03/2022', '30/01/2022']);
});

test('CURRENT BEHAVIOUR: date normalization returns year-first keys', () => {
  assert.equal(dates.normalizeDateKey(' 2022-03-15 '), '2022-03-15');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '2022-03-15');
  assert.equal(dates.normalizeDateKey('9/1/2022'), '2022-01-09');
});

test('CURRENT BEHAVIOUR: date normalization handles blank input and preserves plain text', () => {
  assert.equal(dates.normalizeDateKey(undefined), '');
  assert.equal(dates.normalizeDateKey('   '), '');
  assert.equal(dates.normalizeDateKey(' unknown '), 'unknown');
});

test('CURRENT BEHAVIOUR: numeric settlement reduces the balance to 732.01', () => {
  const db = meeraLedger();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.deepEqual(db.settlements, [result.settlement]);
  assert.equal(db.nextSettlementId, 502);
});

test('CURRENT BEHAVIOUR: string settlement reduces the balance to 732.01', () => {
  const db = meeraLedger();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.deepEqual(db.settlements, [result.settlement]);
  assert.equal(db.nextSettlementId, 502);
});

for (const amount of [0, -500]) {
  test(`CURRENT BEHAVIOUR: settlement rejects ${amount} without mutation`, () => {
    const db = meeraLedger();
    assert.deepEqual(ledger.recordSettlement(db, 1, amount), {
      ok: false,
      error: 'Settlement amount must be greater than zero'
    });
    assert.deepEqual(db, meeraLedger());
  });
}

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected without mutation', () => {
  const db = meeraLedger();
  assert.deepEqual(ledger.recordSettlement(db, 1, 'invalid'), {
    ok: false,
    error: 'Settlement amount must be greater than zero'
  });
  assert.deepEqual(db, meeraLedger());
});

test('order history filters a calendar month and sorts it newest first', () => {
  assert.deepEqual(orderDates({ from: '2022-03-01', to: '2022-03-31' }), ['15/03/2022']);
});

test('Khata accepts a decimal string payment and rejects invalid values without mutation', () => {
  const db = meeraLedger();
  const result = ledger.recordSettlement(db, 1, '500.25');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700.25);
  assert.equal(result.customer.balance, 731.76);
  assert.equal(result.settlement.amount, 500.25);

  const afterPayment = structuredClone(db);
  for (const amount of ['invalid', Infinity, 'Infinity', true, [500]]) {
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, afterPayment);
  }
});

test('fiscal years still start in April for either date format', () => {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});
