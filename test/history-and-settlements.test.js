const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

const history = { orders: [
  { id: 1, date: '31/12/2021', customer: 'Sample', coupon: 'SAVE10' },
  { id: 2, date: '01/01/2022', customer: 'Sample', status: 'pending' },
  { id: 3, date: '01/01/2022', customer: 'Sample', status: 'completed' },
  { id: 4, date: '10/02/2022', customer: 'Sample', status: 'completed' }
] };

test('history preserves coupon search, legacy completed status and fiscal year boundaries', () => {
  assert.deepEqual(orders.list(history, { status: 'completed', search: 'save10' }), [history.orders[0]]);
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('history sorts newest first and combines inclusive date bounds with other filters', () => {
  const ids = filters => orders.list(history, filters).map(order => order.id);
  assert.deepEqual(ids({}), [4, 3, 2, 1]);
  assert.deepEqual(ids({ from: '2021-12-31', to: '01/01/2022', status: 'completed' }), [3, 1]);
  assert.deepEqual(ids({ from: '2022-02-01' }), [4]);
  assert.deepEqual(ids({ to: '2021-12-31' }), [1]);
  assert.deepEqual(history.orders.map(order => order.id), [1, 2, 3, 4]);
});

function account(totalSettled = 100) {
  return { customers: [{ id: 1, openingBalance: 10, totalBilled: 990, totalSettled }],
    nextSettlementId: 1, settlements: [] };
}

test('numeric payments keep the receipt, account and history consistent', () => {
  const db = account();
  const result = ledger.recordSettlement(db, 1, 25, 'cash', 'Payment');
  assert.equal(result.customer.balance, 875);
  assert.equal(result.settlement.amount, 25);
  assert.equal(db.settlements[0], result.settlement);
});

test('form payments and existing numeric-string totals are added as money', () => {
  const db = account('100');
  ledger.recordSettlement(db, 1, '25.10', 'cash');
  const result = ledger.recordSettlement(db, 1, '0.20', 'cash');
  assert.equal(result.customer.totalSettled, 125.30);
  assert.equal(result.customer.balance, 874.70);
  assert.deepEqual(db.settlements.map(s => s.amount), [0.20, 25.10]);
});

test('invalid payments do not change the balance, receipt counter or history', () => {
  for (const amount of ['', ' ', 'invalid', true, [], {}, NaN, Infinity, 0, -2]) {
    const db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  }
});
