const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function history(filters) {
  const ordersDb = { orders: ['15/03/2022', '30/01/2022', '28/12/2021'].map(date => ({ date })) };
  return orders.list(ordersDb, filters).map(order => order.date);
}

function account() {
  return {
    customers: [{ id: 1, name: 'Meera', openingBalance: 450, totalBilled: 1982.01,
      totalSettled: 1200, balance: 1232.01 }],
    settlements: [],
    nextSettlementId: 505
  };
}

test('default order', () => {
  assert.deepEqual(history(), ['15/03/2022', '30/01/2022', '28/12/2021']);
});

test('from', () => {
  assert.deepEqual(history({ from: '2022-01-30' }), ['15/03/2022', '30/01/2022']);
});

test('to', () => {
  assert.deepEqual(history({ to: '2021-12-28' }), ['28/12/2021']);
});

test('date range', () => {
  assert.deepEqual(history({ from: '2022-01-30', to: '2022-03-15' }), ['15/03/2022', '30/01/2022']);
});

test('CURRENT BEHAVIOUR: normalizeDateKey', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric 500', () => {
  const result = ledger.recordSettlement(account(), 1, 500);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('string 500', () => {
  const result = ledger.recordSettlement(account(), 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

for (const amount of [0, -1]) {
  test('CURRENT BEHAVIOUR: reject ' + amount, () => {
    const db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  });
}

test('non-numeric text', () => {
  const db = account();
  assert.equal(ledger.recordSettlement(db, 1, 'abc').ok, false);
  assert.deepEqual(db, account());
});

test('regression: newest first across New Year with inclusive bounds', () => {
  assert.deepEqual(history({ from: '2021-12-28', to: '2022-01-30' }),
    ['30/01/2022', '28/12/2021']);
  assert.deepEqual(history({ from: '2021-12-01', to: '2022-03-31' }),
    ['15/03/2022', '30/01/2022', '28/12/2021']);
});

test('regression: string payment matches numeric payment', () => {
  const db = account();
  ledger.recordSettlement(db, 1, '500');
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.settlements[0].amount, 500);
});

test('regression: invalid payments leave the account untouched', () => {
  for (const amount of ['500abc', ' ', 'Infinity', '0.001', true, [500], {}, null, NaN, Infinity]) {
    const db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  }
});
