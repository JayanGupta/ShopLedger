const { test } = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function makeOrders() {
  return {
    orders: [
      { id: 1008, date: '15/03/2022' },
      { id: 1004, date: '30/01/2022' },
      { id: 1001, date: '28/12/2021' }
    ]
  };
}

function makeLedger() {
  return {
    customers: [{
      id: 3,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('CURRENT BEHAVIOUR: order history sorts by year, month and day', () => {
  const db = makeOrders();
  assert.deepEqual(orders.list(db).map(order => order.id), [1008, 1004, 1001]);
  assert.deepEqual(db.orders.map(order => order.id), [1008, 1004, 1001]);
});

test('CURRENT BEHAVIOUR: January date-picker range excludes March and December', () => {
  const filters = { from: '2022-01-01', to: '2022-01-31' };
  assert.deepEqual(orders.list(makeOrders(), filters).map(order => order.id), [1004]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns year-first comparison keys', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '2022-03-15');
  assert.equal(dates.normalizeDateKey('2022-01-30'), '2022-01-30');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric 500 leaves a balance of 732.01', () => {
  const db = makeLedger();
  const result = ledger.recordSettlement(db, 3, 500, 'cash');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.deepEqual(db.settlements, [result.settlement]);
  assert.equal(db.nextSettlementId, 502);
});

test('CURRENT BEHAVIOUR: string 500 leaves a balance of 732.01', () => {
  const db = makeLedger();
  const result = ledger.recordSettlement(db, 3, '500', 'cash');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.deepEqual(db.settlements, [result.settlement]);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected without mutation', () => {
  for (const amount of [0, -500]) {
    const db = makeLedger();
    assert.deepEqual(ledger.recordSettlement(db, 3, amount), {
      ok: false,
      error: 'Settlement amount must be greater than zero'
    });
    assert.deepEqual(db, makeLedger());
  }
});

test('CURRENT BEHAVIOUR: nonnumeric text is rejected without mutation', () => {
  const db = makeLedger();
  assert.deepEqual(ledger.recordSettlement(db, 3, 'invalid'), {
    ok: false,
    error: 'Settlement amount must be greater than zero'
  });
  assert.deepEqual(db, makeLedger());
});

test('sorts dates newest first across month and year boundaries', () => {
  const db = makeOrders();
  db.orders.push({ id: 1005, date: '2022-02-01' });
  assert.deepEqual(orders.list(db).map(order => order.id), [1008, 1005, 1004, 1001]);
});

test('includes both calendar bounds and applies each bound independently', () => {
  const db = makeOrders();
  const ids = filters => orders.list(db, filters).map(order => order.id);

  assert.deepEqual(ids({ from: '2021-12-28', to: '2022-01-30' }), [1004, 1001]);
  assert.deepEqual(ids({ from: '2022-01-30' }), [1008, 1004]);
  assert.deepEqual(ids({ to: '2022-01-30' }), [1004, 1001]);
});

test('normalizes dates to sortable keys and preserves the fiscal year boundary', () => {
  assert.equal(dates.normalizeDateKey('1/4/2022'), '2022-04-01');
  assert.equal(dates.normalizeDateKey('2022-04-01'), '2022-04-01');
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('records a numeric string as a numeric settlement', () => {
  const db = makeLedger();
  const result = ledger.recordSettlement(db, 3, '500');

  assert.equal(result.ok, true);
  assert.equal(result.settlement.amount, 500);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
});

test('rejects invalid amounts without updating the ledger or issuing a receipt', () => {
  for (const amount of ['invalid', 'Infinity', Infinity, NaN, true, [500], ' ', '0', '-1']) {
    const db = makeLedger();
    assert.equal(ledger.recordSettlement(db, 3, amount).ok, false, String(amount));
    assert.deepEqual(db, makeLedger());
  }
});
