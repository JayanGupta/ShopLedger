const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderData() {
  return { orders: [
    { id: 1, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '28/12/2021' }
  ] };
}

function customerData() {
  return {
    customers: [{ id: 1, name: 'Meera', openingBalance: 0,
      totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01 }],
    settlements: [], nextSettlementId: 501
  };
}

test('CURRENT BEHAVIOUR: default order list sorts by calendar date', () => {
  assert.deepEqual(orders.list(orderData()).map(o => o.id), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: date picker filters compare calendar dates', () => {
  const db = orderData();
  assert.deepEqual(orders.list(db, { from: '2022-02-01' }).map(o => o.id), [1]);
  assert.deepEqual(orders.list(db, { to: '2022-02-28' }).map(o => o.id), [2, 3]);
  assert.deepEqual(orders.list(db, { from: '2022-02-01', to: '2022-03-31' }).map(o => o.id), [1]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey converts ISO to day-first without validation', () => {
  assert.equal(dates.normalizeDateKey(' 2022-03-15 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey('2022-99-99'), '99/99/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement updates balance', () => {
  const db = customerData();
  const result = ledger.recordSettlement(db, 1, 500, 'cash', 'payment');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(result.settlement.id, 501);
  assert.equal(db.nextSettlementId, 502);
  assert.equal(db.settlements[0], result.settlement);
});

test('CURRENT BEHAVIOUR: string settlement updates the numeric total', () => {
  const db = customerData();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

for (const amount of [0, -500]) {
  test('CURRENT BEHAVIOUR: settlement rejects ' + amount, () => {
    const db = customerData();
    const before = structuredClone(db);
    const result = ledger.recordSettlement(db, 1, amount);
    assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
    assert.deepEqual(db, before);
  });
}

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected', () => {
  const db = customerData();
  const before = structuredClone(db);
  const result = ledger.recordSettlement(db, 1, 'oops');
  assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
  assert.deepEqual(db, before);
});
test('Correct order history sorts and filters by calendar date', () => {
  const db = orderData();
  assert.deepEqual(orders.list(db).map(o => o.id), [1, 2, 3]);
  assert.deepEqual(orders.list({ orders: db.orders.slice().reverse() }).map(o => o.id), [1, 2, 3]);
  assert.deepEqual(orders.list(db, { from: '2022-02-01', to: '2022-03-31' }).map(o => o.id), [1]);
  assert.deepEqual(orders.list(db, { from: '2022-01-01', to: '2022-01-30' }).map(o => o.id), [2]);
});

test('Correct settlement converts numeric strings before updating balance', () => {
  const db = customerData();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('Correct settlement rejects invalid amounts without mutation', () => {
  for (const amount of [0, -500, 'oops', '', null, true, Infinity, NaN]) {
    const db = customerData();
    const before = structuredClone(db);
    const result = ledger.recordSettlement(db, 1, amount);
    assert.equal(result.ok, false, String(amount));
    assert.deepEqual(db, before);
  }
});

test('Correct order history ignores dateless records in to-filter and trims empty bounds', () => {
  const db = { orders: [
    { id: 1, date: '15/03/2022' },
    { id: 2, date: '' },
    { id: 3, date: '28/12/2021' }
  ] };
  assert.deepEqual(orders.list(db, { to: '2022-02-28' }).map(o => o.id), [3]);
  assert.deepEqual(orders.list(db, { from: '   ', to: '   ' }).map(o => o.id), [1, 3, 2]);
});