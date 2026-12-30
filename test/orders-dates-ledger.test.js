const test = require('node:test');
const assert = require('node:assert/strict');
const dates = require('../lib/dates');
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');

test('date keys normalize stored and date-picker formats chronologically', () => {
  assert.equal(dates.toDateKey('28/12/2021'), '2021-12-28');
  assert.equal(dates.toDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.toDateKey('31/02/2022'), '');
});

test('order history sorts newest first and applies inclusive date ranges', () => {
  const db = { orders: [
    { id: 1001, date: '28/12/2021' },
    { id: 1004, date: '30/01/2022' },
    { id: 1008, date: '15/03/2022' },
    { id: 1007, date: '04/03/2022' }
  ] };

  assert.deepEqual(orders.list(db, {}).map(order => order.id), [1008, 1007, 1004, 1001]);
  assert.deepEqual(orders.list(db, { from: '2022-02-01' }).map(order => order.id), [1008, 1007]);
  assert.deepEqual(orders.list(db, { from: '01/02/2022', to: '10/03/2022' }).map(order => order.id), [1007]);
  assert.deepEqual(orders.list(db, { from: 'invalid' }), []);
});

test('string settlement amount updates Khata totals numerically', () => {
  const db = {
    customers: [{ id: 1, name: 'Meera Joshi', openingBalance: 450, totalBilled: 1982.01, totalSettled: 1200 }],
    settlements: [],
    nextSettlementId: 501
  };

  const result = ledger.recordSettlement(db, 1, '500', 'cash', 'test');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(typeof result.customer.totalSettled, 'number');
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('nonpositive or nonnumeric settlement amounts are rejected', () => {
  const db = {
    customers: [{ id: 1, name: 'Meera Joshi', totalSettled: 1200 }],
    settlements: [],
    nextSettlementId: 501
  };

  for (const amount of ['0', '-5', 'not-a-number']) {
    assert.equal(ledger.recordSettlement(db, 1, amount, 'cash', '').ok, false);
  }
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.settlements.length, 0);
});
