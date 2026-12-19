const { test } = require('node:test');
const assert = require('node:assert/strict');
const { list } = require('../lib/orders');

function ids(db, filters) {
  return list(db, filters).map(order => order.id);
}

test('CURRENT BEHAVIOUR: history sorts dates by year, month and day', () => {
  const db = { orders: [
    { id: 1001, date: '28/12/2021' },
    { id: 1002, date: '05/01/2022' },
    { id: 1003, date: '02/02/2022' },
    { id: 1004, date: '30/01/2022' }
  ] };

  assert.deepEqual(ids(db), [1003, 1004, 1002, 1001]);
  assert.deepEqual(db.orders.map(order => order.id), [1001, 1002, 1003, 1004]);
});

test('CURRENT BEHAVIOUR: cross-year range includes both endpoints', () => {
  const db = { orders: [
    { id: 1001, date: '28/12/2021' },
    { id: 1002, date: '05/01/2022' }
  ] };

  assert.deepEqual(ids(db, { from: '2021-12-28', to: '2022-01-05' }), [1002, 1001]);
  assert.deepEqual(ids(db, { from: '2022-01-05', to: '2022-01-05' }), [1002]);
});

test('CURRENT BEHAVIOUR: equal-date orders use descending order ID', () => {
  const first = { id: 1001, date: '05/01/2022' };
  const second = { id: 1002, date: '05/01/2022' };

  assert.deepEqual(ids({ orders: [first, second] }), [1002, 1001]);
  assert.deepEqual(ids({ orders: [second, first] }), [1002, 1001]);
});

test('CURRENT BEHAVIOUR: status and trimmed case-insensitive search combine', () => {
  const db = { orders: [
    { id: 1001, date: '01/01/2022', customer: 'Meera Joshi' },
    { id: 1002, date: '02/01/2022', customer: 'Meera Joshi', status: 'pending' },
    { id: 1003, date: '03/01/2022', coupon: 'SAVE10', status: 'completed' },
    { id: 1004, date: '04/01/2022', status: 'cancelled' }
  ] };

  assert.deepEqual(ids(db, { status: 'all' }), [1004, 1003, 1002, 1001]);
  assert.deepEqual(ids(db, { status: 'completed' }), [1003, 1001]);
  assert.deepEqual(ids(db, { status: 'pending', search: '  mEeRa ' }), [1002]);
  assert.deepEqual(ids(db, { search: 'save10' }), [1003]);
  assert.deepEqual(ids(db, { search: '004' }), [1004]);
});

test('EXPECTED BEHAVIOUR: history sorts newest first across months and years', () => {
  const db = { orders: [
    { id: 1001, date: '28/12/2021' },
    { id: 1004, date: '30/01/2022' },
    { id: 1008, date: '15/03/2022' }
  ] };

  assert.deepEqual(ids(db), [1008, 1004, 1001]);
});

test('EXPECTED BEHAVIOUR: date ranges include both endpoints across months and years', () => {
  const db = { orders: [
    { id: 1001, date: '28/12/2021' },
    { id: 1002, date: '05/01/2022' },
    { id: 1004, date: '30/01/2022' },
    { id: 1005, date: '02/02/2022' }
  ] };

  assert.deepEqual({
    crossMonth: ids(db, { from: '2022-01-30', to: '2022-02-02' }),
    crossYear: ids(db, { from: '2021-12-28', to: '2022-01-05' })
  }, { crossMonth: [1005, 1004], crossYear: [1002, 1001] });
});

test('EXPECTED BEHAVIOUR: a same-day range includes the selected day', () => {
  const db = { orders: [
    { id: 1001, date: '04/01/2022' },
    { id: 1002, date: '05/01/2022' },
    { id: 1003, date: '06/01/2022' }
  ] };

  assert.deepEqual(ids(db, { from: '2022-01-05', to: '2022-01-05' }), [1002]);
});

test('EXPECTED BEHAVIOUR: one-sided date filters are chronological and inclusive', () => {
  const db = { orders: [
    { id: 1001, date: '28/12/2021' },
    { id: 1002, date: '05/01/2022' },
    { id: 1003, date: '02/02/2022' }
  ] };

  assert.deepEqual({
    since: ids(db, { from: '2022-01-05' }),
    until: ids(db, { to: '2022-01-05' })
  }, { since: [1003, 1002], until: [1002, 1001] });
});

test('EXPECTED BEHAVIOUR: same-day orders use descending ID regardless of input order', () => {
  const earlier = { id: 1001, date: '05/01/2022' };
  const later = { id: 1002, date: '05/01/2022' };

  assert.deepEqual(ids({ orders: [earlier, later] }), [1002, 1001]);
  assert.deepEqual(ids({ orders: [later, earlier] }), [1002, 1001]);
});

test('EXPECTED BEHAVIOUR: status defaults and ID, name and coupon search are preserved', () => {
  const db = { orders: [
    { id: 1001, date: '01/01/2022', customer: 'Meera Joshi' },
    { id: 1002, date: '02/01/2022', customer: 'Meera Joshi', status: 'pending' },
    { id: 1003, date: '03/01/2022', coupon: 'SAVE10', status: 'completed' }
  ] };

  assert.deepEqual(ids(db, { status: 'completed', search: '  mEeRa ' }), [1001]);
  assert.deepEqual(ids(db, { status: 'pending', search: '002' }), [1002]);
  assert.deepEqual(ids(db, { status: 'all', search: 'save10' }), [1003]);
});

test('EXPECTED BEHAVIOUR: undated and impossible dates stay outside valid ranges', () => {
  const db = { orders: [
    { id: 1001 },
    { id: 1002, date: '30/02/2024' },
    { id: 1003, date: '29/02/2024' }
  ] };

  assert.deepEqual(ids(db), [1003, 1002, 1001]);
  assert.deepEqual(ids(db, { from: '2024-02-01', to: '2024-03-01' }), [1003]);
  assert.deepEqual(ids(db, { from: '2024-03-01', to: '2024-02-01' }), []);
  assert.deepEqual(ids(db, { from: '2024-02-30' }), []);
});
