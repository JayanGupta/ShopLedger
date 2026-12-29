const test = require('node:test');
const assert = require('node:assert');

const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function ordersDb() {
  return {
    orders: [
      { id: 1008, date: '15/03/2022', customer: 'March' },
      { id: 1004, date: '30/01/2022', customer: 'January' },
      { id: 1001, date: '28/12/2021', customer: 'December' },
    ],
  };
}

function ledgerDb() {
  return {
    nextSettlementId: 505,
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01,
    }],
    settlements: [],
  };
}

test('CURRENT BEHAVIOUR: normalizeDateKey produces canonical YYYY-MM-DD keys', () => {
  assert.strictEqual(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.strictEqual(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
  assert.strictEqual(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: orders.list sorts mixed DD/MM/YYYY dates newest first', () => {
  const result = orders.list(ordersDb());

  assert.deepStrictEqual(result.map((order) => order.id), [1008, 1004, 1001]);
});

test('CURRENT BEHAVIOUR: orders.list date filters handle YYYY-MM-DD picker values chronologically', () => {
  const fromJanuary = orders.list(ordersDb(), { from: '2022-01-01' });
  const throughFebruary = orders.list(ordersDb(), { to: '2022-02-01' });

  assert.deepStrictEqual(fromJanuary.map((order) => order.id), [1008, 1004]);
  assert.deepStrictEqual(throughFebruary.map((order) => order.id), [1004, 1001]);
});

test('CURRENT BEHAVIOUR: numeric settlement 500 reduces Meera balance to ₹732.01', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, 500, 'upi', 'Numeric payment');

  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.customer.totalSettled, 1700);
  assert.strictEqual(result.customer.balance, 732.01);
  assert.strictEqual(result.settlement.amount, 500);
  assert.strictEqual(typeof result.customer.totalSettled, 'number');
});

test('CURRENT BEHAVIOUR: string settlement 500 is converted to a numeric amount', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', 'JSON string payment');

  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.customer.totalSettled, 1700);
  assert.strictEqual(result.customer.balance, 732.01);
  assert.strictEqual(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero, negative and non-numeric settlement amounts are rejected', () => {
  for (const amount of [0, -1, 'abc']) {
    const db = ledgerDb();
    const result = ledger.recordSettlement(db, 1, amount, 'upi', 'Invalid payment');

    assert.strictEqual(result.ok, false);
    assert.strictEqual(db.customers[0].totalSettled, 1200);
    assert.strictEqual(db.settlements.length, 0);
  }
});

test('Orders use chronological dates and settlements normalize numeric input', () => {
  assert.strictEqual(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.strictEqual(dates.normalizeDateKey('15/03/2022'), '2022-03-15');

  const db = ordersDb();
  assert.deepStrictEqual(
    orders.list(db).map((order) => order.id),
    [1008, 1004, 1001]
  );
  assert.deepStrictEqual(
    orders.list(db, { from: '2022-01-01' }).map((order) => order.id),
    [1008, 1004]
  );
  assert.deepStrictEqual(
    orders.list(db, { to: '2022-02-01' }).map((order) => order.id),
    [1004, 1001]
  );
  assert.deepStrictEqual(
    orders.list(db, { from: '2022-01-01', to: '2022-02-01' }).map((order) => order.id),
    [1004]
  );

  const numericDb = ledgerDb();
  const numeric = ledger.recordSettlement(numericDb, 1, '500', 'upi', 'JSON payment');
  assert.strictEqual(numeric.ok, true);
  assert.strictEqual(numeric.customer.totalSettled, 1700);
  assert.strictEqual(numeric.customer.balance, 732.01);
  assert.strictEqual(numeric.settlement.amount, 500);

  for (const amount of [0, -1, 'abc']) {
    const invalidDb = ledgerDb();
    const result = ledger.recordSettlement(invalidDb, 1, amount, 'upi', 'Invalid payment');

    assert.strictEqual(result.ok, false);
    assert.strictEqual(invalidDb.customers[0].totalSettled, 1200);
    assert.strictEqual(invalidDb.customers[0].balance, 1232.01);
    assert.strictEqual(invalidDb.settlements.length, 0);
  }
});
