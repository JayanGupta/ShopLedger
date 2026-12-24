'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');
const store = require('../lib/store');
const app = require('../server');

function orderDb() {
  return {
    orders: [
      { id: 1001, date: '28/12/2021', status: 'completed' },
      { id: 1002, date: '05/01/2022', status: 'completed' },
      { id: 1004, date: '30/01/2022', status: 'completed' },
      { id: 1008, date: '15/03/2022', status: 'completed' },
      { id: 1009, date: '15/03/2022', status: 'completed' }
    ]
  };
}

function ledgerDb() {
  return {
    nextSettlementId: 505,
    settlements: [],
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01
    }]
  };
}

test('dates.normalizeDateKey and dates.toDateKey handle YYYY-MM-DD and DD/MM/YYYY cleanly', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');

  assert.equal(dates.toDateKey('15/03/2022'), '2022-03-15');
  assert.equal(dates.toDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.toDateKey('5/1/2022'), '2022-01-05');
});

test('orders.list sorts newest first across mixed months/years and breaks same-day ties by id descending', () => {
  const sortedIds = orders.list(orderDb()).map((o) => o.id);
  assert.deepEqual(sortedIds, [1009, 1008, 1004, 1002, 1001]);

  const db = store.read();
  const dbIds = orders.list(db).map((o) => o.id);
  assert.deepEqual(dbIds, [1008, 1007, 1006, 1005, 1004, 1003, 1002, 1001]);
});

test('orders.list applies YYYY-MM-DD from/to bounds accurately against DD/MM/YYYY order dates', () => {
  assert.deepEqual(
    orders.list(orderDb(), { from: '2022-01-01', to: '2022-02-01' }).map((o) => o.id),
    [1004, 1002]
  );
  assert.deepEqual(
    orders.list(orderDb(), { from: '2022-02-01' }).map((o) => o.id),
    [1009, 1008]
  );
  assert.deepEqual(
    orders.list(orderDb(), { to: '2022-01-05' }).map((o) => o.id),
    [1002, 1001]
  );
});

test('ledger.recordSettlement performs numeric addition for numeric and string amounts', () => {
  for (const amount of [500, '500', ' 500.00 ']) {
    const db = ledgerDb();
    const result = ledger.recordSettlement(db, 1, amount, 'upi', 'payment');

    assert.equal(result.ok, true);
    assert.equal(result.customer.totalSettled, 1700);
    assert.equal(result.customer.balance, 732.01);
    assert.equal(result.settlement.amount, 500);
  }
});

test('ledger.recordSettlement rejects invalid amounts without mutating customer or settlements', () => {
  for (const amount of [0, -500, '', '   ', 'not-a-number', null, undefined, true, NaN, Infinity]) {
    const db = ledgerDb();
    const result = ledger.recordSettlement(db, 1, amount);

    assert.equal(result.ok, false, `expected ${String(amount)} to be rejected`);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
    assert.equal(db.nextSettlementId, 505);
  }
});

test('HTTP endpoints: GET /api/orders sorts newest first & filters dates, POST /api/customers/:id/settle coerces string amounts', async (t) => {
  const memoryDb = ledgerDb();
  memoryDb.orders = store.read().orders;
  memoryDb.auditLog = [];

  let writtenDb = null;
  t.mock.method(store, 'read', () => memoryDb);
  t.mock.method(store, 'write', (db) => { writtenDb = db; });

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const ordersRes = await fetch(`http://127.0.0.1:${port}/api/orders?from=2022-01-01&to=2022-02-28`);
    assert.equal(ordersRes.status, 200);
    const filteredOrders = await ordersRes.json();
    assert.deepEqual(filteredOrders.map((o) => o.id), [1006, 1005, 1004, 1003, 1002]);

    const settleRes = await fetch(`http://127.0.0.1:${port}/api/customers/1/settle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: '500', mode: 'upi', note: 'Counter settlement' })
    });
    assert.equal(settleRes.status, 201);
    const settlePayload = await settleRes.json();
    assert.equal(settlePayload.customer.totalSettled, 1700);
    assert.equal(settlePayload.customer.balance, 732.01);
    assert.equal(settlePayload.settlement.amount, 500);
    assert.ok(writtenDb);
    assert.equal(writtenDb.auditLog[0].details, 'Meera Joshi settled ₹500 via UPI');

    const badRes = await fetch(`http://127.0.0.1:${port}/api/customers/1/settle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: 'abc', mode: 'upi' })
    });
    assert.equal(badRes.status, 400);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
