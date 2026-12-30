'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const dates = require('../lib/dates');
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');

function ordersDb(values) {
  return { orders: values.map((date, index) => ({ id: index + 1, date })) };
}

function meeraDb() {
  return {
    nextSettlementId: 501,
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
  const db = ordersDb(['15/03/2022', '30/01/2022', '28/12/2021']);
  assert.deepStrictEqual(orders.list(db, {}).map(order => order.id), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: ISO date-picker from/to filters include their boundary dates', () => {
  const db = ordersDb(['15/03/2022', '30/01/2022', '28/12/2021']);
  assert.deepStrictEqual(orders.list(db, { from: '2022-01-01', to: '2022-03-15' }).map(order => order.id), [1, 2]);
  assert.deepStrictEqual(orders.list(db, { from: '2022-01-30', to: '2022-01-30' }).map(order => order.id), [2]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey converts ISO dates to DD/MM/YYYY', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
});

for (const amount of [500, '500']) {
  test(`CURRENT BEHAVIOUR: Meera settlement amount ${JSON.stringify(amount)} leaves ₹732.01 due`, () => {
    const db = meeraDb();
    const result = ledger.recordSettlement(db, 1, amount, 'upi', 'test payment');
    assert.equal(result.ok, true);
    assert.equal(result.customer.totalSettled, 1700);
    assert.equal(result.customer.balance, 732.01);
    assert.equal(result.settlement.amount, 500);
  });
}

for (const amount of [0, -1, 'not-a-number', NaN, Infinity]) {
  test(`CURRENT BEHAVIOUR: invalid Meera settlement ${String(amount)} is rejected`, () => {
    const db = meeraDb();
    const before = { totalSettled: db.customers[0].totalSettled, balance: db.customers[0].balance };
    const result = ledger.recordSettlement(db, 1, amount, 'upi', 'test payment');
    assert.equal(result.ok, false);
    assert.deepStrictEqual({ totalSettled: db.customers[0].totalSettled, balance: db.customers[0].balance }, before);
    assert.equal(db.settlements.length, 0);
  });
}
