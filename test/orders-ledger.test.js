const assert = require('node:assert/strict');
const test = require('node:test');

const dates = require('../lib/dates');
const ledger = require('../lib/ledger');
const orders = require('../lib/orders');

function orderHistory() {
  return {
    orders: [
      { id: 1, date: '28/12/2021' },
      { id: 2, date: '30/01/2022' },
      { id: 3, date: '15/03/2022' },
    ],
  };
}

function khataLedger() {
  return {
    customers: [{
      id: 1,
      name: 'Test Customer',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01,
    }],
    settlements: [],
    nextSettlementId: 501,
  };
}

test('CURRENT BEHAVIOUR: order history sorts DD/MM/YYYY dates newest first', () => {
  const result = orders.list(orderHistory());

  assert.deepEqual(result.map((order) => order.date), [
    '15/03/2022',
    '30/01/2022',
    '28/12/2021',
  ]);
});

test('CURRENT BEHAVIOUR: ISO date filters include orders on both range endpoints', () => {
  const db = orderHistory();
  const from = '2022-01-30';
  const to = '2022-03-15';

  assert.deepEqual(orders.list(db, { from }).map((order) => order.date), ['15/03/2022', '30/01/2022']);
  assert.deepEqual(orders.list(db, { to }).map((order) => order.date), ['15/03/2022', '30/01/2022', '28/12/2021']);
  assert.deepEqual(orders.list(db, { from, to }).map((order) => order.date), ['15/03/2022', '30/01/2022']);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns a year-first key for both date formats', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(' 30/01/2022 '), '2022-01-30');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: a numeric settlement reduces the Khata balance', () => {
  const db = khataLedger();
  const result = ledger.recordSettlement(db, 1, 500);

  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.id, 501);
  assert.equal(result.settlement.amount, 500);
  assert.deepEqual(db.settlements, [result.settlement]);
  assert.equal(db.nextSettlementId, 502);
});

test('CURRENT BEHAVIOUR: a numeric string settlement reduces the Khata balance', () => {
  const db = khataLedger();
  const result = ledger.recordSettlement(db, 1, '500');

  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.deepEqual(db.settlements, [result.settlement]);
});

test('order history uses chronological dates and a JSON string payment settles ₹500', () => {
  const db = khataLedger();
  const payment = ledger.recordSettlement(db, 1, '500');
  const invalid = ledger.recordSettlement(db, 1, 'invalid');

  assert.deepEqual({
    dates: orders.list(orderHistory(), {
      from: '2022-01-30',
      to: '2022-03-15',
    }).map((order) => order.date),
    paid: payment.ok,
    invalidAccepted: invalid.ok,
    totalSettled: db.customers[0].totalSettled,
    balance: db.customers[0].balance,
    amounts: db.settlements.map((settlement) => settlement.amount),
  }, {
    dates: ['15/03/2022', '30/01/2022'],
    paid: true,
    invalidAccepted: false,
    totalSettled: 1700,
    balance: 732.01,
    amounts: [500],
  });

  const fractional = khataLedger();
  const rounded = ledger.recordSettlement(fractional, 1, '10.004');
  assert.equal(rounded.settlement.amount, 10);
  assert.equal(fractional.customers[0].totalSettled, 1210);
  assert.equal(fractional.customers[0].balance, 1222.01);

  const oversized = khataLedger();
  assert.equal(ledger.recordSettlement(oversized, 1, Number.MAX_VALUE).ok, false);
  assert.deepEqual(oversized, khataLedger());

  const corrupt = khataLedger();
  corrupt.customers[0].totalSettled = '1200invalid';
  const before = structuredClone(corrupt);
  assert.equal(ledger.recordSettlement(corrupt, 1, 500).ok, false);
  assert.deepEqual(corrupt, before);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected without changes', () => {
  for (const amount of [0, -500]) {
    const db = khataLedger();
    const result = ledger.recordSettlement(db, 1, amount);

    assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
    assert.deepEqual(db, khataLedger());
  }
});

test('CURRENT BEHAVIOUR: a non-numeric string settlement is rejected without changes', () => {
  const db = khataLedger();
  const result = ledger.recordSettlement(db, 1, 'invalid');

  assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
  assert.deepEqual(db, khataLedger());
});
