const test = require('node:test');
const assert = require('node:assert/strict');

const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function sampleOrders() {
  return [
    { id: 1008, date: '15/03/2022', status: 'completed', customer: 'Walk-in' },
    { id: 1004, date: '30/01/2022', status: 'completed', customer: 'Kalyani Foods' },
    { id: 1001, date: '28/12/2021', status: 'completed', customer: 'Meera Joshi' }
  ];
}

function meeraDb() {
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

test('CURRENT BEHAVIOUR: orders.list returns DD/MM/YYYY dates newest first', () => {
  const result = orders.list({ orders: sampleOrders() }, { status: 'all' });
  assert.deepEqual(result.map((order) => order.id), [1008, 1004, 1001]);
});

test('CURRENT BEHAVIOUR: YYYY-MM-DD from/to filters match calendar dates', () => {
  const result = orders.list({ orders: sampleOrders() }, {
    status: 'all',
    from: '2022-03-01',
    to: '2022-03-31'
  });
  assert.deepEqual(result.map((order) => order.id), [1008]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts ISO input to unpadded DD/MM/YYYY', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
  assert.equal(dates.normalizeDateKey('2022-3-5'), '5/3/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement 500 updates Meera to ₹732.01', () => {
  const db = meeraDb();
  const result = ledger.recordSettlement(db, 1, 500, 'cash', 'Part payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement "500" is converted before updating Meera', () => {
  const db = meeraDb();
  const result = ledger.recordSettlement(db, 1, '500', 'cash', 'Part payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlement amounts are rejected without changing the ledger', () => {
  for (const amount of [0, -500]) {
    const db = meeraDb();
    const result = ledger.recordSettlement(db, 1, amount, 'cash', 'Invalid amount');

    assert.equal(result.ok, false);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  }
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected without ledger mutation', () => {
  const db = meeraDb();
  const result = ledger.recordSettlement(db, 1, 'not-a-number', 'cash', 'Invalid amount');

  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('orders.list sorts newest first and filters YYYY-MM-DD ranges by calendar date', () => {
  const db = { orders: sampleOrders() };
  assert.deepEqual(
    orders.list(db, { status: 'all' }).map((order) => order.id),
    [1008, 1004, 1001]
  );

  assert.deepEqual(
    orders.list(db, { status: 'all', from: '2022-03-01', to: '2022-03-31' }).map((order) => order.id),
    [1008]
  );
});

test('settlement amount string "500" is converted to a number before updating Meera', () => {
  const db = meeraDb();
  const result = ledger.recordSettlement(db, 1, '500', 'cash', 'Part payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(typeof result.settlement.amount, 'number');
});

test('zero, negative, and non-numeric settlement amounts are rejected without mutation', () => {
  for (const amount of [0, -500, 'not-a-number']) {
    const db = meeraDb();
    const result = ledger.recordSettlement(db, 1, amount, 'cash', 'Invalid amount');

    assert.equal(result.ok, false, String(amount));
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  }
});
