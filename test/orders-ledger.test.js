const test = require('node:test');
const assert = require('node:assert/strict');

const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function customerDb() {
  return {
    customers: [{
      id: 1,
      name: 'Meera',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

const dateDb = {
  orders: [
    { id: 1, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '28/12/2021' }
  ]
};

test('FIXED BEHAVIOUR: orders.list sorts DD/MM/YYYY dates newest first chronologically', function () {
  const result = orders.list(dateDb);

  assert.deepEqual(result.map(function (order) { return order.id; }), [1, 2, 3]);
});

test('FIXED BEHAVIOUR: ISO from/to filters select the requested date range', function () {
  const result = orders.list(dateDb, {
    from: '2022-03-01',
    to: '2022-03-31'
  });

  assert.deepEqual(result.map(function (order) { return order.id; }), [1]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts ISO dates to DD/MM/YYYY strings', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
});

test('CURRENT BEHAVIOUR: numeric settlement reduces Meera balance to 732.01', function () {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 500, 'upi', '');

  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('FIXED BEHAVIOUR: string settlement amounts are converted to numbers', function () {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', '');

  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(typeof db.customers[0].totalSettled, 'number');
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero settlement amount is rejected without changing the customer', function () {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 0, 'upi', '');

  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('CURRENT BEHAVIOUR: negative settlement amount is rejected without changing the customer', function () {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, -500, 'upi', '');

  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('FIXED BEHAVIOUR: non-numeric settlement amount is rejected', function () {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 'not-a-number', 'upi', '');

  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('CORRECT BEHAVIOUR: orders.list sorts DD/MM/YYYY dates newest first chronologically', function () {
  const result = orders.list(dateDb);

  assert.deepEqual(result.map(function (order) { return order.id; }), [1, 2, 3]);
});

test('CORRECT BEHAVIOUR: ISO from/to filters select only dates in the requested range', function () {
  const result = orders.list(dateDb, {
    from: '2022-03-01',
    to: '2022-03-31'
  });

  assert.deepEqual(result.map(function (order) { return order.id; }), [1]);
});

test('CORRECT BEHAVIOUR: string settlement amounts are converted to numbers', function () {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', '');

  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(typeof db.customers[0].totalSettled, 'number');
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CORRECT BEHAVIOUR: zero, negative and non-numeric settlements are rejected', function () {
  [0, -500, 'not-a-number'].forEach(function (amount) {
    const db = customerDb();
    const result = ledger.recordSettlement(db, 1, amount, 'upi', '');

    assert.equal(result.ok, false, `amount ${String(amount)} should be rejected`);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  });
});
