const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');

const records = [
  '28/12/2021', '05/01/2022', '14/01/2022', '30/01/2022',
  '02/02/2022', '18/02/2022', '04/03/2022', '15/03/2022'
].map((date, i) => ({
  id: 1001 + i, date,
  status: i === 2 ? 'cancelled' : 'completed',
  customer: i === 1 ? 'Meera Joshi' : 'Walk-in',
  coupon: i === 3 ? 'SAVE10' : ''
}));

function ids(filters) {
  return orders.list({ orders: records }, filters).map(o => o.id);
}

for (const [name, filters, expected] of [
  ['newest first', {}, [1008, 1007, 1006, 1005, 1004, 1003, 1002, 1001]],
  ['February', { from: '2022-02-01', to: '2022-02-28' }, [1006, 1005]],
  ['multiple months', { from: '14/01/2022', to: '04/03/2022' }, [1007, 1006, 1005, 1004, 1003]],
  ['cross year', { from: '2021-12-28', to: '2022-01-30' }, [1004, 1003, 1002, 1001]],
  ['from only', { from: '2022-02-18' }, [1008, 1007, 1006]],
  ['to only', { to: '05/01/2022' }, [1002, 1001]],
  ['inclusive endpoints', { from: '2022-01-14', to: '14/01/2022' }, [1003]],
  ['customer search', { search: ' JOSHI ' }, [1002]],
  ['coupon search', { search: 'save' }, [1004]],
  ['ID search', { search: '1008' }, [1008]],
  ['status', { status: 'cancelled' }, [1003]]
]) {
  test(name, () => assert.deepEqual(ids(filters), expected));
}

test('empty list', () => assert.deepEqual(orders.list({ orders: [] }), []));

test('comparison keys', () => {
  for (const date of ['15/03/2022', '2022-03-15']) {
    assert.equal(dates.normalizeDateKey(date), '2022-03-15');
  }
});

test('fiscal year', () => {
  assert.equal(dates.getFiscalYear('31/03/2024'), 'FY23-24');
  assert.equal(dates.getFiscalYear('2024-04-01'), 'FY24-25');
  assert.equal(dates.getFiscalYear(''), 'FY21-22');
});

test('mixed formats preserve stored dates', () => {
  const db = { orders: [{ date: '2021-12-31' }, { date: '01/01/2022' }] };
  assert.deepEqual(orders.list(db).map(o => o.date), ['01/01/2022', '2021-12-31']);
});
