const test = require('node:test');
const assert = require('node:assert/strict');

const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function ordersDb() {
  return {
    orders: [
      { id: 1, date: '15/03/2022' },
      { id: 2, date: '30/01/2022' },
      { id: 3, date: '28/12/2021' }
    ]
  };
}

function customerDb() {
  return {
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    nextSettlementId: 501,
    settlements: []
  };
}

test('CURRENT BEHAVIOUR: orders.list sorts DD/MM/YYYY dates by real date', () => {
  const result = orders.list(ordersDb(), {});

  assert.deepStrictEqual(result.map(order => order.id), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: orders.list from YYYY-MM-DD filters by real date', () => {
  const result = orders.list(ordersDb(), { from: '2022-02-01' });

  assert.deepStrictEqual(result.map(order => order.id), [1]);
});

test('CURRENT BEHAVIOUR: orders.list from/to YYYY-MM-DD includes the date range', () => {
  const result = orders.list(ordersDb(), {
    from: '2022-01-01',
    to: '2022-02-01'
  });

  assert.deepStrictEqual(result.map(order => order.id), [2]);
});

test('CURRENT BEHAVIOUR: orders.list to YYYY-MM-DD includes older dates', () => {
  const result = orders.list(ordersDb(), { to: '2022-02-01' });

  assert.deepStrictEqual(result.map(order => order.id), [2, 3]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey returns sortable ISO keys', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
  assert.equal(dates.normalizeDateKey('not-a-date'), 'not-a-date');
});

test('CURRENT BEHAVIOUR: numeric settlement 500 changes Meera balance to 732.01', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 500, 'upi', '');

  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement "500" is converted to a number', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', '');

  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlement amounts are rejected', () => {
  for (const amount of [0, -1]) {
    const db = customerDb();
    const result = ledger.recordSettlement(db, 1, amount, 'upi', '');

    assert.equal(result.ok, false);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.deepStrictEqual(db.settlements, []);
  }
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 'abc', 'upi', '');

  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.deepStrictEqual(db.settlements, []);
});

test('CORRECT BEHAVIOUR: orders sort and filter by real dates', () => {
  assert.deepStrictEqual(
    orders.list(ordersDb(), {}).map(order => order.id),
    [1, 2, 3]
  );
  assert.deepStrictEqual(
    orders.list(ordersDb(), { from: '2022-02-01' }).map(order => order.id),
    [1]
  );
  assert.deepStrictEqual(
    orders.list(ordersDb(), { from: '2022-01-01', to: '2022-02-01' }).map(order => order.id),
    [2]
  );
  assert.deepStrictEqual(
    orders.list(ordersDb(), { to: '2022-02-01' }).map(order => order.id),
    [2, 3]
  );
});

test('CORRECT BEHAVIOUR: numeric and JSON-string settlements both produce a numeric 732.01 balance', () => {
  for (const amount of [500, '500']) {
    const db = customerDb();
    const result = ledger.recordSettlement(db, 1, amount, 'upi', '');

    assert.equal(result.ok, true);
    assert.equal(db.customers[0].totalSettled, 1700);
    assert.equal(db.customers[0].balance, 732.01);
    assert.equal(result.settlement.amount, 500);
  }
});

test('CORRECT BEHAVIOUR: zero, negative and non-numeric settlements are rejected', () => {
  for (const amount of [0, -1, 'abc']) {
    const db = customerDb();
    const result = ledger.recordSettlement(db, 1, amount, 'upi', '');

    assert.equal(result.ok, false);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.deepStrictEqual(db.settlements, []);
  }
});
