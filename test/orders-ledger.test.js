const test = require('node:test');
const assert = require('node:assert').strict;
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function historyDates(filters) {
  const db = { orders: [
    { id: 1, date: '28/12/2021' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '15/03/2022' }
  ] };
  return orders.list(db, filters).map(order => order.date);
}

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

test('history sorts newest first across months and years', () => {
  assert.deepEqual(historyDates(), ['15/03/2022', '30/01/2022', '28/12/2021']);
});

test('picker bounds include orders on each boundary', () => {
  assert.deepEqual(historyDates({ from: '2022-01-30' }), ['15/03/2022', '30/01/2022']);
  assert.deepEqual(historyDates({ to: '2022-01-30' }), ['30/01/2022', '28/12/2021']);
  assert.deepEqual(historyDates({ from: '2022-01-30', to: '2022-03-15' }), ['15/03/2022', '30/01/2022']);
});

test('both date formats normalize to YYYY-MM-DD', () => {
  assert.equal(dates.normalizeDateKey(' 2022-03-15 '), '2022-03-15');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: fiscal years roll over in April', () => {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('CURRENT BEHAVIOUR: numeric 500 leaves Meera owing 732.01', () => {
  const db = meeraLedger();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(result.settlement.id, 501);
  assert.deepEqual(db.settlements, [result.settlement]);
  assert.equal(db.nextSettlementId, 502);
});

test('text 500 leaves Meera owing 732.01', () => {
  const db = meeraLedger();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.deepEqual(db.settlements, [result.settlement]);
});

test('CURRENT BEHAVIOUR: zero, negative and empty amounts are rejected', () => {
  for (const amount of [0, '0', -5, '-5', '', '   ', null, undefined, NaN]) {
    const db = meeraLedger();
    const result = ledger.recordSettlement(db, 1, amount);
    assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
    assert.deepEqual(db, meeraLedger());
  }
});

test('non-numeric text is rejected without using a settlement ID', () => {
  const db = meeraLedger();
  const result = ledger.recordSettlement(db, 1, 'abc');
  assert.equal(result.ok, false);
  assert.deepEqual(db, meeraLedger());
});

test('New Year range includes both endpoints and excludes adjacent days', () => {
  const db = { orders: [
    { id: 1, date: '30/12/2021' },
    { id: 2, date: '31/12/2021' },
    { id: 3, date: '01/01/2022' },
    { id: 4, date: '02/01/2022' }
  ] };
  const rows = orders.list(db, { from: '2021-12-31', to: '2022-01-01' });
  assert.deepEqual(rows.map(order => order.id), [3, 2]);
});

test('successive text and numeric payments add to one settled total', () => {
  const db = meeraLedger();
  assert.equal(ledger.recordSettlement(db, 1, '500').ok, true);
  assert.equal(ledger.recordSettlement(db, 1, 32.01).ok, true);
  assert.equal(db.customers[0].totalSettled, 1732.01);
  assert.equal(db.customers[0].balance, 700);
  assert.deepEqual(db.settlements.map(entry => entry.amount), [32.01, 500]);
});

test('non-finite and non-scalar amounts leave the ledger untouched', () => {
  for (const amount of [Infinity, 'Infinity', 'NaN', true, [500], { amount: 500 }]) {
    const db = meeraLedger();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false, String(amount));
    assert.deepEqual(db, meeraLedger());
  }
});

test('same-day orders use the newest numeric order ID first', () => {
  const db = { orders: [
    { id: 99, date: '15/03/2022' }, { id: 101, date: '14/03/2022' }, { id: 100, date: '15/03/2022' }
  ] };
  assert.deepEqual(orders.list(db).map(o => o.id), [100, 99, 101]);
});

test('repeated ten-paise payments keep exact settled and outstanding amounts', () => {
  const db = meeraLedger();
  for (const amount of ['500', '0.10', 0.10]) {
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, true);
  }
  assert.equal(db.customers[0].totalSettled, 1700.20);
  assert.equal(db.customers[0].balance, 731.81);
  assert.deepEqual(db.settlements.map(entry => entry.amount), [0.10, 0.10, 500]);
});

test('a sub-paisa payment is rejected without changing the customer or entries', () => {
  const db = meeraLedger();
  assert.equal(ledger.recordSettlement(db, 1, '0.001').ok, false);
  assert.deepEqual(db, meeraLedger());
});
