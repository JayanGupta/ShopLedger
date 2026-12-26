const test = require('node:test');
const assert = require('node:assert/strict');

const dates = require('../lib/dates');
const ledger = require('../lib/ledger');
const orders = require('../lib/orders');

test('orders are sorted newest first by chronological date', () => {
  const db = {
    orders: [
      { id: 1004, date: '30/01/2022' },
      { id: 1001, date: '28/12/2021' },
      { id: 1008, date: '15/03/2022' }
    ]
  };

  assert.deepEqual(orders.list(db, {}).map((order) => order.id), [1008, 1004, 1001]);
});

test('date range filters compare ISO input and stored DD/MM/YYYY dates chronologically', () => {
  const db = {
    orders: [
      { id: 1004, date: '30/01/2022' },
      { id: 1001, date: '28/12/2021' },
      { id: 1008, date: '15/03/2022' }
    ]
  };

  assert.deepEqual(
    orders.list(db, { from: '2022-01-01', to: '2022-03-01' }).map((order) => order.id),
    [1004]
  );
  assert.equal(dates.toSortableDateKey('30/01/2022'), '2022-01-30');
  assert.equal(dates.toSortableDateKey('2022-01-30'), '2022-01-30');
});

test('string settlement amounts are converted before updating Khata totals', () => {
  const db = {
    nextSettlementId: 505,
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

  const result = ledger.recordSettlement(db, 1, '500', 'cash', 'Counter payment');

  assert.equal(result.ok, true);
  assert.equal(result.settlement.amount, 500);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
});

test('non-numeric settlement amounts are rejected without changing the ledger', () => {
  const db = {
    customers: [{ id: 1, name: 'Meera Joshi', totalSettled: 1200, balance: 1232.01 }],
    settlements: []
  };

  const result = ledger.recordSettlement(db, 1, 'not-a-number', 'cash', 'Invalid');

  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});
