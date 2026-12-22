const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function history(filters) {
  const db = { orders: [
    { id: 1, date: '28/12/2021' },
    { id: 3, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' }
  ] };
  return orders.list(db, filters).map(order => order.date);
}

test('history lists the newest calendar date first', () => {
  assert.deepEqual(history(), ['15/03/2022', '30/01/2022', '28/12/2021']);
});

test('from January 30 includes January 30 and March 15', () => {
  assert.deepEqual(history({ from: '2022-01-30' }), ['15/03/2022', '30/01/2022']);
});

test('through January 30 excludes March 15', () => {
  assert.deepEqual(history({ to: '2022-01-30' }), ['30/01/2022', '28/12/2021']);
});

test('January 30 through March 15 includes both endpoints', () => {
  assert.deepEqual(history({ from: '2022-01-30', to: '2022-03-15' }), ['15/03/2022', '30/01/2022']);
});

test('normalizeDateKey produces year-first keys for both formats', () => {
  assert.equal(dates.normalizeDateKey(' 2022-03-15 '), '2022-03-15');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
});

function meeraLedger() {
  return {
    customers: [{
      id: 1, name: 'Meera', openingBalance: 450, totalBilled: 1982.01,
      totalSettled: 1200, balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('numeric 500 leaves Meera owing 732.01', () => {
  const db = meeraLedger();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
  assert.equal(db.nextSettlementId, 502);
});

test('string "500" leaves Meera owing 732.01', () => {
  const db = meeraLedger();
  const result = ledger.recordSettlement(db, '1', '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('zero and negative payments leave the ledger unchanged', () => {
  for (const amount of [0, '0', -500, '-500']) {
    const db = meeraLedger();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, meeraLedger());
  }
});

test('non-numeric text is rejected without recording a settlement', () => {
  const db = meeraLedger();
  assert.equal(ledger.recordSettlement(db, 1, 'oops').ok, false);
  assert.deepEqual(db, meeraLedger());
});

test('a year-crossing range keeps both endpoints and preserves equal-date order', () => {
  const db = { orders: [
    { id: 1, date: '31/12/2021' },
    { id: 2, date: '01/01/2022' },
    { id: 3, date: '01/01/2022' },
    { id: 4, date: '02/01/2022' }
  ] };
  const result = orders.list(db, { from: '2021-12-31', to: '2022-01-01' });
  assert.deepEqual(result.map(order => order.id), [2, 3, 1]);
  assert.deepEqual(db.orders.map(order => order.id), [1, 2, 3, 4]);
});

test('fiscal year changes on April 1 for both input formats', () => {
  assert.equal(dates.getFiscalYear('31/03/2024'), 'FY23-24');
  assert.equal(dates.getFiscalYear('2024-04-01'), 'FY24-25');
});

test('string and numeric payments accumulate as money', () => {
  const db = meeraLedger();
  ledger.recordSettlement(db, '1', '500.00');
  ledger.recordSettlement(db, '1', 0.01);
  assert.equal(db.customers[0].totalSettled, 1700.01);
  assert.equal(db.customers[0].balance, 732);
  assert.deepEqual(db.settlements.map(entry => entry.amount), [0.01, 500]);
});

test('invalid payment types and non-finite values cannot mutate the ledger', () => {
  for (const amount of [true, [500], {}, null, undefined, ' ', '500abc', 'Infinity', Infinity, NaN]) {
    const db = meeraLedger();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false, String(amount));
    assert.deepEqual(db, meeraLedger());
  }
});

test('payments must be decimal amounts representable in paise', () => {
  for (const amount of ['0x20', '0.001', 0.001, '1e308', 1e308]) {
    const db = meeraLedger();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false, String(amount));
    assert.deepEqual(db, meeraLedger());
  }
});
