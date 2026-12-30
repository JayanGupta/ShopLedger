const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

const march = '15/03/2022';
const january = '30/01/2022';
const december = '28/12/2021';

function history(filters) {
  const db = { orders: [january, march, december].map(date => ({ date })) };
  return orders.list(db, filters).map(order => order.date);
}

function account() {
  return {
    customers: [{
      id: 1, name: 'Meera', openingBalance: 0, totalBilled: 2432.01,
      totalSettled: 1200, balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('history sorts newest first across years', () => {
  assert.deepEqual(history(), [march, january, december]);
});

test('from January 30 includes March and January 30', () => {
  assert.deepEqual(history({ from: '2022-01-30' }), [march, january]);
});

test('to December 28 excludes later years', () => {
  assert.deepEqual(history({ to: '2021-12-28' }), [december]);
});

test('January 30 through March 15 includes both dates', () => {
  assert.deepEqual(history({ from: '2022-01-30', to: '2022-03-15' }), [march, january]);
});

test('both formats produce year-first keys', () => {
  assert.equal(dates.normalizeDateKey(march), '2022-03-15');
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric 500 reduces the balance to 732.01', () => {
  const db = account();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('string 500 adds numerically to 1200', () => {
  const db = account();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

for (const amount of [0, -500]) {
  test('CURRENT BEHAVIOUR: rejects ' + amount + ' without writes', () => {
    const db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  });
}

test('non-numeric text is rejected before recording a settlement', () => {
  const db = account();
  assert.equal(ledger.recordSettlement(db, 1, 'abc').ok, false);
  assert.deepEqual(db, account());
});

test('history includes both endpoints and keeps equal dates stable', () => {
  const db = { orders: [
    { id: 1, date: january }, { id: 2, date: march },
    { id: 3, date: december }, { id: 4, date: march }
  ] };
  const rows = orders.list(db, { from: '2022-01-30', to: '2022-03-15' });
  assert.deepEqual(rows.map(row => row.id), [2, 4, 1]);
});

test('fiscal years still change on April 1 in both formats', () => {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('Meera gets the same balance for numeric and text payments', () => {
  for (const amount of [500, '500']) {
    const db = account();
    Object.assign(db.customers[0], { openingBalance: 450, totalBilled: 1982.01 });
    const result = ledger.recordSettlement(db, '1', amount);
    assert.equal(result.ok, true);
    assert.equal(result.customer.balance, 732.01);
    assert.equal(result.customer.totalSettled, 1700);
    assert.equal(result.settlement.amount, 500);
  }
});

test('a decimal payment records the same paise in the account and entry', () => {
  const db = account();
  const result = ledger.recordSettlement(db, 1, '500.01');
  assert.equal(result.settlement.amount, 500.01);
  assert.equal(result.customer.totalSettled, 1700.01);
  assert.equal(result.customer.balance, 732);
});

test('invalid payments leave the entire ledger unchanged', () => {
  for (const amount of ['abc', '500abc', ' ', '0', '-5', 'Infinity', Infinity, NaN, Number.MAX_VALUE, 0.001,
    null, undefined, true, [500], {}, '0x10']) {
    const db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false, String(amount));
    assert.deepEqual(db, account());
  }
});
