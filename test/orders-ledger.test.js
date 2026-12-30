const test = require('node:test');
const assert = require('node:assert/strict');

const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function sampleOrdersDb() {
  return {
    orders: [
      { id: 1008, date: '15/03/2022' },
      { id: 1004, date: '30/01/2022' },
      { id: 1001, date: '28/12/2021' }
    ]
  };
}

function sampleLedgerDb() {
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

test('FIXED BEHAVIOUR: orders.list sorts mixed DD/MM/YYYY dates newest first', () => {
  const result = orders.list(sampleOrdersDb());
  assert.deepEqual(result.map(order => order.date), ['15/03/2022', '30/01/2022', '28/12/2021']);
});

test('FIXED BEHAVIOUR: YYYY-MM-DD from filter keeps orders on or after the date', () => {
  const result = orders.list(sampleOrdersDb(), { from: '2022-02-01' });
  assert.deepEqual(result.map(order => order.date), ['15/03/2022']);
});

test('FIXED BEHAVIOUR: YYYY-MM-DD to filter keeps orders on or before the date', () => {
  const result = orders.list(sampleOrdersDb(), { to: '2022-02-01' });
  assert.deepEqual(result.map(order => order.date), ['30/01/2022', '28/12/2021']);
});

test('FIXED BEHAVIOUR: dates.normalizeDateKey returns sortable ISO date keys', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
});

test('FIXED BEHAVIOUR: inclusive date bounds include exact boundary and same-day orders across years', () => {
  const db = { orders: [
    { id: 1, date: '31/12/2021' },
    { id: 2, date: '01/01/2022' },
    { id: 3, date: '15/01/2022' },
    { id: 4, date: '15/01/2022' },
    { id: 5, date: '01/02/2022' },
    { id: 6, date: '01/01/2023' }
  ] };

  assert.deepEqual(orders.list(db).map(order => order.date), [
    '01/01/2023', '01/02/2022', '15/01/2022', '15/01/2022', '01/01/2022', '31/12/2021'
  ]);
  assert.deepEqual(orders.list(db, { from: '2022-01-15' }).map(order => order.id), [6, 5, 3, 4]);
  assert.deepEqual(orders.list(db, { to: '2022-01-15' }).map(order => order.id), [3, 4, 2, 1]);
  assert.deepEqual(orders.list(db, { from: '2022-01-15', to: '2022-02-01' }).map(order => order.id), [5, 3, 4]);
});

test('CURRENT BEHAVIOUR: missing and malformed date keys keep their existing permissive behavior', () => {
  const db = sampleOrdersDb();
  assert.equal(dates.normalizeDateKey(''), '');
  assert.equal(dates.normalizeDateKey('not-a-date'), 'not-a-date');
  assert.equal(dates.normalizeDateKey('2022-02-31'), '2022-02-31');
  assert.deepEqual(orders.list(db, { from: 'not-a-date' }), []);
  assert.deepEqual(orders.list(db, { to: 'not-a-date' }).map(order => order.date), [
    '15/03/2022', '30/01/2022', '28/12/2021'
  ]);
});

test('FIXED BEHAVIOUR: getFiscalYear works with slash and picker date formats', () => {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('01/04/2022'), 'FY22-23');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('CURRENT BEHAVIOUR: numeric settlement amount updates Meera to ₹732.01', () => {
  const db = sampleLedgerDb();
  const result = ledger.recordSettlement(db, 1, 500, 'upi', 'payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('FIXED BEHAVIOUR: string settlement amount is added numerically', () => {
  const db = sampleLedgerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', 'payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero settlement amount is rejected without mutation', () => {
  const db = sampleLedgerDb();
  const result = ledger.recordSettlement(db, 1, 0, 'upi', 'payment');

  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.settlements.length, 0);
});

test('CURRENT BEHAVIOUR: negative settlement amount is rejected without mutation', () => {
  const db = sampleLedgerDb();
  const result = ledger.recordSettlement(db, 1, -5, 'upi', 'payment');

  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.settlements.length, 0);
});

test('FIXED BEHAVIOUR: non-numeric settlement amount is rejected without mutation', () => {
  const db = sampleLedgerDb();
  const result = ledger.recordSettlement(db, 1, 'invalid', 'upi', 'payment');

  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.settlements.length, 0);
});

test('FIX REQUIRED: orders use chronological dates and settlements validate numeric amounts', () => {
  const db = sampleOrdersDb();
  assert.deepEqual(
    orders.list(db).map(order => order.date),
    ['15/03/2022', '30/01/2022', '28/12/2021']
  );
  assert.deepEqual(
    orders.list(db, { from: '2022-01-01', to: '2022-02-01' }).map(order => order.date),
    ['30/01/2022']
  );
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');

  const dbWithSettlement = sampleLedgerDb();
  const settlement = ledger.recordSettlement(dbWithSettlement, 1, '500', 'upi', 'payment');
  assert.equal(settlement.ok, true);
  assert.equal(settlement.customer.totalSettled, 1700);
  assert.equal(settlement.customer.balance, 732.01);

  for (const amount of [0, -5, 'invalid']) {
    const invalidDb = sampleLedgerDb();
    const rejected = ledger.recordSettlement(invalidDb, 1, amount, 'upi', 'payment');
    assert.equal(rejected.ok, false);
    assert.equal(invalidDb.customers[0].totalSettled, 1200);
    assert.equal(invalidDb.settlements.length, 0);
  }
});

test('FIXED BEHAVIOUR: rejected edge-case settlement values preserve all ledger state', () => {
  for (const amount of [NaN, Infinity, '', null, true, -5, 0]) {
    const db = sampleLedgerDb();
    const customerBefore = { ...db.customers[0] };
    const settlementsBefore = db.settlements.map(entry => ({ ...entry }));
    const nextSettlementIdBefore = db.nextSettlementId;

    const result = ledger.recordSettlement(db, 1, amount, 'upi', 'invalid amount');

    assert.equal(result.ok, false, `amount ${String(amount)} should be rejected`);
    assert.deepEqual(db.customers[0], customerBefore, `amount ${String(amount)} changed customer`);
    assert.deepEqual(db.settlements, settlementsBefore, `amount ${String(amount)} changed settlements`);
    assert.equal(db.nextSettlementId, nextSettlementIdBefore, `amount ${String(amount)} changed ID counter`);
  }
});
