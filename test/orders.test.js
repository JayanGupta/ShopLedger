const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');

const stored = [
  '28/12/2021', '05/01/2022', '14/01/2022', '30/01/2022',
  '02/02/2022', '18/02/2022', '04/03/2022', '15/03/2022'
];

function ids(filters) {
  const db = { orders: stored.map((date, i) => ({
    id: 1001 + i, date, customer: i === 2 ? 'Meera Joshi' : 'Walk-in',
    status: i === 2 || i === 5 ? 'pending' : 'completed'
  })) };
  return orders.list(db, filters).map(order => order.id);
}

test('date keys', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
});

test('default order', () => {
  assert.deepEqual(ids(), [1008, 1007, 1006, 1005, 1004, 1003, 1002, 1001]);
});

test('February', () => {
  assert.deepEqual(ids({ from: '2022-02-01', to: '2022-02-28' }), [1006, 1005]);
});

test('January to February', () => {
  assert.deepEqual(ids({ from: '14/01/2022', to: '18/02/2022' }), [1006, 1005, 1004, 1003]);
});

test('December to January', () => {
  assert.deepEqual(ids({ from: '2021-12-28', to: '2022-01-30' }), [1004, 1003, 1002, 1001]);
});

test('from only', () => {
  assert.deepEqual(ids({ from: '2022-03-04' }), [1008, 1007]);
});

test('to only', () => {
  assert.deepEqual(ids({ to: '05/01/2022' }), [1002, 1001]);
});

test('inclusive boundaries', () => {
  assert.deepEqual(ids({ from: '2022-01-14', to: '14/01/2022' }), [1003]);
});

test('search and status', () => {
  assert.deepEqual(ids({ search: ' meERA ', status: 'pending' }), [1003]);
  assert.deepEqual(ids({ search: '1003', status: 'completed' }), []);
  assert.deepEqual(ids({ search: '1008', status: 'all' }), [1008]);
});

test('empty history', () => {
  assert.deepEqual(orders.list({ orders: [] }), []);
});

test('fiscal years', () => {
  for (const date of ['31/03/2022', '2022-03-31']) assert.equal(dates.getFiscalYear(date), 'FY21-22');
  for (const date of ['01/04/2022', '2022-04-01']) assert.equal(dates.getFiscalYear(date), 'FY22-23');
  assert.equal(dates.getFiscalYear(''), 'FY21-22');
});

test('mixed date formats sort chronologically without rewriting orders', () => {
  const db = { orders: [
    { id: 1001, date: '28/12/2021' },
    { id: 1008, date: '2022-03-15' },
    { id: 1004, date: '30/01/2022' }
  ] };
  const original = structuredClone(db);
  const rows = orders.list(db, { from: '28/12/2021', to: '2022-03-15' });
  assert.deepEqual(rows.map(row => row.id), [1008, 1004, 1001]);
  assert.deepEqual(db, original);
});
