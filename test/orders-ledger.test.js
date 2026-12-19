const assert = require('node:assert/strict');
const { test } = require('node:test');

const dates = require('../lib/dates');
const ledger = require('../lib/ledger');
const orders = require('../lib/orders');

const history = {
  orders: [
    { id: 1001, date: '28/12/2021' },
    { id: 1003, date: '15/03/2022' },
    { id: 1002, date: '30/01/2022' }
  ]
};

function meeraLedger() {
  return {
    customers: [{
      id: 1,
      name: 'Meera',
      openingBalance: 500,
      totalBilled: 1932.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('CURRENT BEHAVIOUR: order history sorts by year, month, and day', () => {
  assert.deepEqual(orders.list(history).map(order => order.date), [
    '15/03/2022', '30/01/2022', '28/12/2021'
  ]);
});

test('CURRENT BEHAVIOUR: ISO from and to filters include the correct date boundaries', () => {
  assert.deepEqual(orders.list(history, { from: '2022-01-30' }).map(order => order.id), [1003, 1002]);
  assert.deepEqual(orders.list(history, { to: '2022-01-30' }).map(order => order.id), [1002, 1001]);
  assert.deepEqual(orders.list(history, {
    from: '2022-01-01', to: '2022-02-28'
  }).map(order => order.id), [1002]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns year-first strings', () => {
  assert.equal(dates.normalizeDateKey('30/01/2022'), '2022-01-30');
  assert.equal(dates.normalizeDateKey(' 2022-01-30 '), '2022-01-30');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric ₹500 settlement leaves ₹732.01 due', () => {
  const db = meeraLedger();
  const result = ledger.recordSettlement(db, 1, 500, 'upi');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.deepEqual(db.settlements, [result.settlement]);
  assert.equal(db.nextSettlementId, 502);
});

test('CURRENT BEHAVIOUR: string ₹500 settlement leaves ₹732.01 due', () => {
  const db = meeraLedger();
  const result = ledger.recordSettlement(db, 1, '500', 'upi');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.deepEqual(db.settlements, [result.settlement]);
});

for (const [label, amount] of [['zero', 0], ['negative', -500]]) {
  test(`CURRENT BEHAVIOUR: ${label} settlement is rejected without changing the ledger`, () => {
    const db = meeraLedger();
    const result = ledger.recordSettlement(db, 1, amount, 'upi');

    assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
    assert.deepEqual(db, meeraLedger());
  });
}

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected without changing the ledger', () => {
  const db = meeraLedger();
  const result = ledger.recordSettlement(db, 1, 'invalid', 'upi');

  assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
  assert.deepEqual(db, meeraLedger());
});

test('order history returns an inclusive newest-first range across years', () => {
  const results = orders.list(history, { from: '2021-12-28', to: '2022-03-15' });

  assert.deepEqual(results.map(order => order.id), [1003, 1002, 1001]);
});

test('Khata treats a string payment as a number and rejects invalid amounts', () => {
  const db = meeraLedger();
  const payment = ledger.recordSettlement(db, 1, '500', 'upi');

  assert.equal(payment.ok, true);
  assert.equal(payment.customer.totalSettled, 1700);
  assert.equal(payment.customer.balance, 732.01);
  assert.equal(payment.settlement.amount, 500);

  const paidLedger = structuredClone(db);
  for (const amount of [true, [500], Infinity, 'Infinity', 'invalid']) {
    const result = ledger.recordSettlement(db, 1, amount, 'upi');

    assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
    assert.deepEqual(db, paidLedger);
  }
});
