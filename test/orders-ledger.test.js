const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function makeOrderDb() {
  return {
    orders: [
      { id: 1, date: '15/03/2022' },
      { id: 2, date: '30/01/2022' },
      { id: 3, date: '28/12/2021' }
    ]
  };
}

function makeCustomerDb() {
  return {
    nextSettlementId: 501,
    settlements: [],
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01,
      creditLimit: 5000
    }]
  };
}

test('CURRENT BEHAVIOUR: orders.list returns newest calendar date first', () => {
  const result = orders.list(makeOrderDb());
  assert.deepEqual(result.map(order => order.id), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: orders.list from date picker input includes dates on or after the bound', () => {
  const result = orders.list(makeOrderDb(), { from: '2022-02-01' });
  assert.deepEqual(result.map(order => order.id), [1]);
});

test('CURRENT BEHAVIOUR: orders.list to date picker input includes dates on or before the bound', () => {
  const result = orders.list(makeOrderDb(), { to: '2022-02-28' });
  assert.deepEqual(result.map(order => order.id), [2, 3]);
});

test('CURRENT BEHAVIOUR: orders.list from and to date picker inputs use calendar dates', () => {
  const result = orders.list(makeOrderDb(), { from: '2022-02-01', to: '2022-02-28' });
  assert.deepEqual(result.map(order => order.id), []);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts ISO input to DD/MM/YYYY', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement of 500 updates Meera balance', () => {
  const db = makeCustomerDb();
  const result = ledger.recordSettlement(db, 1, 500, 'upi', 'counter payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement amount is parsed before updating totals', () => {
  const db = makeCustomerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', 'JSON body amount');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero settlement is rejected', () => {
  const db = makeCustomerDb();
  const result = ledger.recordSettlement(db, 1, 0, 'upi', '');

  assert.equal(result.ok, false);
  assert.equal(result.customer, undefined);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('CURRENT BEHAVIOUR: negative settlement is rejected', () => {
  const db = makeCustomerDb();
  const result = ledger.recordSettlement(db, 1, -500, 'upi', '');

  assert.equal(result.ok, false);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected without corrupting totals', () => {
  const db = makeCustomerDb();
  const result = ledger.recordSettlement(db, 1, 'not-a-number', 'upi', '');

  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('Orders sort and filter by calendar date, and settlement input is numeric and validated', () => {
  const db = makeOrderDb();
  assert.deepEqual(orders.list(db).map(order => order.id), [1, 2, 3]);
  assert.deepEqual(orders.list(db, { from: '2022-02-01' }).map(order => order.id), [1]);
  assert.deepEqual(orders.list(db, { to: '2022-02-28' }).map(order => order.id), [2, 3]);
  assert.deepEqual(orders.list(db, { from: '2022-02-01', to: '2022-02-28' }), []);

  const settlementDb = makeCustomerDb();
  const result = ledger.recordSettlement(settlementDb, 1, '500', 'upi', 'JSON body amount');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);

  for (const amount of [0, -500, 'not-a-number']) {
    const invalidDb = makeCustomerDb();
    const invalid = ledger.recordSettlement(invalidDb, 1, amount, 'upi', '');
    assert.equal(invalid.ok, false, `amount ${String(amount)} must be rejected`);
    assert.equal(invalidDb.customers[0].totalSettled, 1200);
    assert.equal(invalidDb.customers[0].balance, 1232.01);
    assert.equal(invalidDb.settlements.length, 0);
  }
});
