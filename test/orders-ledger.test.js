const test = require('node:test');
const assert = require('node:assert/strict');

const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function sampleOrders() {
  return [
    { id: 1008, date: '15/03/2022', customer: 'March' },
    { id: 1004, date: '30/01/2022', customer: 'January' },
    { id: 1001, date: '28/12/2021', customer: 'December' }
  ];
}

function customerDb() {
  return {
    nextSettlementId: 505,
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: []
  };
}

test('CURRENT BEHAVIOUR: orders.list sorts mixed DD/MM/YYYY dates newest first', () => {
  const result = orders.list({ orders: sampleOrders() }, {});
  assert.deepStrictEqual(result.map((o) => o.id), [1008, 1004, 1001]);
});

test('CURRENT BEHAVIOUR: orders.list from YYYY-MM-DD filters DD/MM/YYYY data inclusively', () => {
  const result = orders.list({ orders: sampleOrders() }, { from: '2022-01-01' });
  assert.deepStrictEqual(result.map((o) => o.id), [1008, 1004]);
});

test('CURRENT BEHAVIOUR: orders.list to YYYY-MM-DD filters DD/MM/YYYY data inclusively', () => {
  const result = orders.list({ orders: sampleOrders() }, { to: '2022-02-01' });
  assert.deepStrictEqual(result.map((o) => o.id), [1004, 1001]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey returns a sortable YYYY-MM-DD key', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement 500 updates Meera to ₹732.01', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 500, 'upi', 'cash');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement 500 is converted to a number', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', 'cash');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected', () => {
  for (const amount of [0, -10]) {
    const result = ledger.recordSettlement(customerDb(), 1, amount, 'upi', '');
    assert.equal(result.ok, false);
    assert.equal(result.error, 'Settlement amount must be greater than zero');
  }
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 'not-a-number', 'upi', '');

  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
});

test('orders and ledger use real dates and numeric validated settlements', () => {
  const db = { orders: sampleOrders() };

  assert.deepStrictEqual(
    orders.list(db, {}).map((o) => o.id),
    [1008, 1004, 1001]
  );
  assert.deepStrictEqual(
    orders.list(db, { from: '2022-01-01' }).map((o) => o.id),
    [1008, 1004]
  );
  assert.deepStrictEqual(
    orders.list(db, { to: '2022-02-01' }).map((o) => o.id),
    [1004, 1001]
  );

  const settled = customerDb();
  const result = ledger.recordSettlement(settled, 1, '500', 'upi', 'cash');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);

  for (const amount of [0, -10, 'not-a-number']) {
    assert.equal(ledger.recordSettlement(customerDb(), 1, amount, 'upi', '').ok, false);
  }
});
