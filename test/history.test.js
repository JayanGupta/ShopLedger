const assert = require('node:assert/strict');
const test = require('node:test');

const dates = require('../lib/dates');
const orders = require('../lib/orders');

function history() {
  return { orders: [
    { id: 1001, date: '28/12/2021', status: 'completed' },
    { id: 1004, date: '30/01/2022', status: 'completed', customer: 'Kalyani Foods' },
    { id: 1007, date: '2022-03-04', status: 'pending', customer: 'Meera Joshi' },
    { id: 1008, date: '15/03/2022', coupon: 'SAVE10' }
  ] };
}

function ids(db, filters) {
  return orders.list(db, filters).map(order => order.id);
}

test('order history sorts both supported date formats newest first', () => {
  const db = history();
  assert.deepEqual(ids(db), [1008, 1007, 1004, 1001]);
  assert.deepEqual(db.orders.map(order => order.id), [1001, 1004, 1007, 1008]);
});

test('date ranges include both calendar bounds and support one-sided filters', () => {
  const db = history();
  assert.deepEqual(ids(db, { from: '2022-01-30', to: '2022-03-15' }), [1008, 1007, 1004]);
  assert.deepEqual(ids(db, { from: '04/03/2022', to: '2022-03-04' }), [1007]);
  assert.deepEqual(ids(db, { from: '2022-03-04' }), [1008, 1007]);
  assert.deepEqual(ids(db, { to: '2022-01-30' }), [1004, 1001]);
});

test('higher order IDs come first on the same day and undated records sort last', () => {
  const db = { orders: [
    { id: 1009 },
    { id: 1002, date: 'not a date' },
    { id: 1004, date: '30/01/2022' },
    { id: 1008, date: '2022-01-30' },
    { id: 1005, date: '30/01/2022' }
  ] };
  assert.deepEqual(ids(db), [1008, 1005, 1004, 1009, 1002]);
  assert.deepEqual(ids(db, { to: '2022-01-30' }), [1008, 1005, 1004]);
  assert.deepEqual(ids(db, { from: 'not a date' }), ids(db));
});

test('status and customer, coupon, or order ID search combine with date filters', () => {
  const db = history();
  assert.deepEqual(ids(db, { status: 'pending', search: ' MEERA ', from: '2022-03-01' }), [1007]);
  assert.deepEqual(ids(db, { status: 'completed', search: 'save10' }), [1008]);
  assert.deepEqual(ids(db, { search: '1004', to: '2022-01-30' }), [1004]);
  assert.deepEqual(ids(db, { status: 'pending', search: 'save10' }), []);
});

test('date keys are timezone-independent sortable calendar dates', () => {
  assert.equal(dates.normalizeDateKey(' 28/12/2021 '), '2021-12-28');
  assert.equal(dates.normalizeDateKey('2021-12-28'), '2021-12-28');
  assert.equal(dates.normalizeDateKey('4/3/2022'), '2022-03-04');
  assert.equal(dates.normalizeDateKey('29/02/2024'), '2024-02-29');
  assert.equal(dates.normalizeDateKey('29/02/2023'), '');
  assert.equal(dates.normalizeDateKey('2022-04-31'), '');
  assert.equal(dates.normalizeDateKey('2022-13-01'), '');
  assert.equal(dates.normalizeDateKey(undefined), '');
});

test('fiscal year still changes on April 1 and keeps its missing-date fallback', () => {
  assert.equal(dates.getFiscalYear('2022-03-31'), 'FY21-22');
  assert.equal(dates.getFiscalYear('01/04/2022'), 'FY22-23');
  assert.equal(dates.getFiscalYear(), 'FY21-22');
});
