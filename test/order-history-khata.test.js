'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const dates = require('../lib/dates');
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');

function orderDb() {
  return {
    orders: [
      { id: 1004, date: '30/01/2022' },
      { id: 1001, date: '28/12/2021' },
      { id: 1008, date: '15/03/2022' }
    ]
  };
}

test('Order history sorts DD/MM/YYYY dates chronologically, newest first', () => {
  assert.deepEqual(orders.list(orderDb(), {}).map((order) => order.id), [1008, 1004, 1001]);
});

test('Order history filters ISO date ranges against stored DD/MM/YYYY dates', () => {
  assert.deepEqual(
    orders.list(orderDb(), { from: '2022-01-01' }).map((order) => order.id),
    [1008, 1004]
  );
  assert.deepEqual(
    orders.list(orderDb(), { from: '2022-01-30', to: '2022-03-01' }).map((order) => order.id),
    [1004]
  );
});

test('Date utilities produce sortable keys without changing display normalization', () => {
  assert.equal(dates.normalizeDateKey('2022-01-30'), '30/01/2022');
  assert.equal(dates.toSortableDateKey('30/01/2022'), '2022-01-30');
  assert.equal(dates.toSortableDateKey('2022-03-15'), '2022-03-15');
});

test('A string settlement amount updates Khata totals numerically', () => {
  const db = {
    nextSettlementId: 501,
    customers: [{ id: 1, name: 'Meera Joshi', openingBalance: 450, totalBilled: 1982.01, totalSettled: 1200 }],
    settlements: []
  };

  const result = ledger.recordSettlement(db, 1, '500', 'cash', 'Counter payment');

  assert.equal(result.ok, true);
  assert.equal(typeof result.customer.totalSettled, 'number');
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('Invalid settlement amounts are rejected without changing the customer', () => {
  for (const amount of ['not money', '', '0', '-10']) {
    const db = {
      nextSettlementId: 501,
      customers: [{ id: 1, name: 'Meera Joshi', openingBalance: 450, totalBilled: 1982.01, totalSettled: 1200 }],
      settlements: []
    };

    const result = ledger.recordSettlement(db, 1, amount, 'cash', '');

    assert.equal(result.ok, false, 'rejects ' + JSON.stringify(amount));
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.settlements.length, 0);
  }
});
