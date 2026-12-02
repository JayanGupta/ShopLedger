const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

test('orders use real dates and Khata settlements keep numeric balances', () => {
  const orderDb = { orders: [
    { id: 1, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '28/12/2021' }
  ] };

  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('2022-01-30'), '2022-01-30');
  assert.equal(dates.getFiscalYear('15/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
  assert.deepEqual(orders.list(orderDb).map(order => order.id), [1, 2, 3]);
  assert.deepEqual(orders.list(orderDb, { from: '2022-01-01' }).map(order => order.id), [1, 2]);
  assert.deepEqual(orders.list(orderDb, { to: '2022-01-31' }).map(order => order.id), [2, 3]);
  assert.deepEqual(orders.list(orderDb, {
    from: '2022-01-01', to: '2022-01-31'
  }).map(order => order.id), [2]);

  const customer = {
    id: 1, name: 'Meera Joshi', openingBalance: 450,
    totalBilled: 1982.01, totalSettled: 1200, balance: 1232.01
  };
  const db = { customers: [customer], settlements: [], nextSettlementId: 505 };
  const settled = ledger.recordSettlement(db, 1, '500', 'upi', 'Part payment');

  assert.equal(settled.ok, true);
  assert.equal(settled.settlement.amount, 500);
  assert.equal(customer.totalSettled, 1700);
  assert.equal(customer.balance, 732.01);
  assert.equal(db.settlements.length, 1);

  const numericCustomer = {
    id: 2, name: 'Meera Joshi', openingBalance: 450,
    totalBilled: 1982.01, totalSettled: 1200, balance: 1232.01
  };
  const numericDb = { customers: [numericCustomer], settlements: [], nextSettlementId: 506 };
  assert.equal(ledger.recordSettlement(numericDb, 2, 500, 'cash', '').ok, true);
  assert.equal(numericCustomer.totalSettled, 1700);
  assert.equal(numericCustomer.balance, 732.01);

  for (const invalid of [0, -1, 'not a number', '', 'Infinity']) {
    const before = { totalSettled: customer.totalSettled,
      balance: customer.balance, count: db.settlements.length,
      nextSettlementId: db.nextSettlementId };
    const result = ledger.recordSettlement(db, 1, invalid, 'upi', 'Rejected');
    assert.equal(result.ok, false, `amount ${JSON.stringify(invalid)} should be rejected`);
    assert.deepEqual({ totalSettled: customer.totalSettled,
      balance: customer.balance, count: db.settlements.length,
      nextSettlementId: db.nextSettlementId }, before);
  }
});
