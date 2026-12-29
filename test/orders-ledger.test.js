const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

const mixedDateDb = {
  orders: [
    { id: 1001, date: '15/03/2022' },
    { id: 1002, date: '30/01/2022' },
    { id: 1003, date: '28/12/2021' }
  ]
};

function customerDb() {
  return {
    nextSettlementId: 501,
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

test('CURRENT BEHAVIOUR: orders.list default order sorts by real date newest first', () => {
  const result = orders.list(mixedDateDb, {});
  assert.deepEqual(result.map(order => order.id), [1001, 1002, 1003]);
});

test('CURRENT BEHAVIOUR: orders.list from YYYY-MM-DD excludes earlier calendar dates', () => {
  const result = orders.list(mixedDateDb, { from: '2022-01-01' });
  assert.deepEqual(result.map(order => order.id), [1001, 1002]);
});

test('CURRENT BEHAVIOUR: orders.list to YYYY-MM-DD includes dates before the bound', () => {
  const result = orders.list(mixedDateDb, { to: '2022-02-01' });
  assert.deepEqual(result.map(order => order.id), [1002, 1003]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts ISO strings to day-first strings', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement reduces Meera balance by the amount', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 500, 'upi', '');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement amount is converted before updating the balance', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', '');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlement amounts are rejected', () => {
  for (const amount of [0, -25]) {
    const db = customerDb();
    const result = ledger.recordSettlement(db, 1, amount, 'upi', '');

    assert.equal(result.ok, false);
    assert.equal(result.customer, undefined);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.settlements.length, 0);
  }
});

test('CURRENT BEHAVIOUR: non-numeric settlement amount is rejected without mutation', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 'invalid', 'upi', '');

  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});
test('Orders sort by real date and include boundary dates in ISO date filters', () => {
  const result = orders.list(mixedDateDb, {});
  const from = orders.list(mixedDateDb, { from: '2022-01-01' });
  const to = orders.list(mixedDateDb, { to: '2022-02-01' });

  assert.deepEqual(result.map(order => order.id), [1001, 1002, 1003]);
  assert.deepEqual(from.map(order => order.id), [1001, 1002]);
  assert.deepEqual(to.map(order => order.id), [1002, 1003]);
});

test('Settlement amount from a JSON string is numeric before updating the balance', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', '');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('Invalid settlement amounts are rejected without changing the customer', () => {
  for (const amount of [0, -25, 'invalid']) {
    const db = customerDb();
    const result = ledger.recordSettlement(db, 1, amount, 'upi', '');

    assert.equal(result.ok, false);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  }
});
