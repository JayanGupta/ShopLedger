const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');
const orders = require('../lib/orders');
const store = require('../lib/store');
const app = require('../server');

const orderDb = {
  orders: [
    { id: 1001, date: '28/12/2021' },
    { id: 1002, date: '05/01/2022', customer: 'Fixture customer' },
    { id: 1004, date: '30/01/2022', customer: 'Fixture customer' },
    { id: 1007, date: '04/03/2022', status: 'pending' },
    { id: 1008, date: '15/03/2022', customer: 'Fixture customer' }
  ]
};

function orderIds(filters) {
  return orders.list(orderDb, filters).map(order => order.id);
}

function account() {
  return {
    customers: [{
      id: 1, name: 'Fixture customer', openingBalance: 1000,
      totalBilled: 1432.01, totalSettled: 1200, balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('orders are sorted newest first across months and years', () => {
  assert.deepEqual(orderIds(), [1008, 1007, 1004, 1002, 1001]);
});

test('a January to March range includes orders on both endpoints', () => {
  assert.deepEqual(orderIds({ from: '2022-01-30', to: '2022-03-15' }), [1008, 1007, 1004]);
});

test('invalid date bounds return no orders', () => {
  for (const bound of ['0000', '31/02/2022', '2022-13-01']) {
    assert.deepEqual(orderIds({ to: bound }), [], bound);
    assert.deepEqual(orderIds({ from: bound, to: '2022-03-15' }), [], bound);
  }
});

test('GET /api/orders honors valid, omitted, and invalid date bounds', async t => {
  t.mock.method(store, 'read', () => orderDb);
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}/api/orders`;

  for (const [query, expected] of [
    ['', [1008, 1007, 1004, 1002, 1001]],
    ['?to=', [1008, 1007, 1004, 1002, 1001]],
    ['?to=05%2F01%2F2022', [1002, 1001]],
    ['?to=0000', []],
    ['?to=2022-02-31', []],
    ['?from=0000&to=2022-03-15', []],
    ['?to=2022-01-05&to=2022-03-15', []]
  ]) {
    const response = await fetch(url + query);
    assert.equal(response.status, 200, query);
    assert.deepEqual((await response.json()).map(order => order.id), expected, query);
  }
});

test('ISO and day-first dates share year-first sort keys', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
});

test('CURRENT BEHAVIOUR: fiscal years switch in April for either input format', () => {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('CURRENT BEHAVIOUR: a numeric settlement reduces the balance', () => {
  const db = account();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('a string settlement adds a number to total settled', () => {
  const db = account();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected without changing the ledger', () => {
  const db = account();
  for (const amount of [0, -500]) {
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
  }
  assert.deepEqual(db, account());
});

test('a non-numeric settlement is rejected without changing the ledger', () => {
  const db = account();
  const result = ledger.recordSettlement(db, 1, 'invalid');
  assert.equal(result.ok, false);
  assert.deepEqual(db, account());
});

test('order ranges are chronological and Khata settlements are numeric', async t => {
  await t.test('inclusive date bounds work with status and search filters', () => {
    assert.deepEqual(orderIds({
      from: '30/01/2022', to: '2022-03-15', status: 'completed', search: 'fixture'
    }), [1008, 1004]);
    assert.deepEqual(orderIds({ from: '2022-03-04' }), [1008, 1007]);
    assert.deepEqual(orderIds({ to: '2022-01-05' }), [1002, 1001]);
    assert.deepEqual(orderDb.orders.map(order => order.id), [1001, 1002, 1004, 1007, 1008]);

    const sameDay = { orders: [...orderDb.orders, { id: 1009, date: '15/03/2022' }] };
    assert.deepEqual(orders.list(sameDay).slice(0, 2).map(order => order.id), [1009, 1008]);
  });

  await t.test('decimal strings are accepted and invalid amounts leave the ledger intact', () => {
    const db = account();
    for (const amount of [null, true, [], '', '0', '-500', '500oops', Infinity, 'Infinity']) {
      assert.equal(ledger.recordSettlement(db, 1, amount).ok, false, String(amount));
      assert.deepEqual(db, account());
    }
    const result = ledger.recordSettlement(db, 1, ' 500.25 ');
    assert.equal(result.ok, true);
    assert.equal(result.customer.totalSettled, 1700.25);
    assert.equal(result.customer.balance, 731.76);
    assert.equal(result.settlement.amount, 500.25);
  });
});
