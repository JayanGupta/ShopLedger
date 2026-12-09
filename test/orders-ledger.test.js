const test = require('node:test');
const assert = require('node:assert/strict');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');
const orders = require('../lib/orders');

const orderHistory = {
  orders: [
    { id: 1001, date: '28/12/2021' },
    { id: 1002, date: '05/01/2022' },
    { id: 1004, date: '30/01/2022' },
    { id: 1008, date: '15/03/2022' }
  ]
};

function customerAccount() {
  return {
    customers: [{ id: 1, name: 'Meera Joshi', openingBalance: 450, totalBilled: 1982.01,
      totalSettled: 1200, balance: 1232.01 }],
    nextSettlementId: 501,
    settlements: []
  };
}

test('order history sorts by year, month and day, newest first', () => {
  assert.deepEqual(orders.list(orderHistory).map(({ id }) => id), [1008, 1004, 1002, 1001]);
});

test('range filtering selects only orders within the requested month', () => {
  const january = orders.list(orderHistory, { from: '2022-01-01', to: '2022-01-31' });
  assert.deepEqual(january.map(({ id }) => id), [1004, 1002]);
});

test('date keys normalize to sortable YYYY-MM-DD', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
});

test('CURRENT BEHAVIOUR: fiscal year changes at the start of April', () => {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('CURRENT BEHAVIOUR: numeric Khata settlement reduces the balance', () => {
  const result = ledger.recordSettlement(customerAccount(), 1, 500);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('a numeric string settlement reduces the balance by its numeric amount', () => {
  const result = ledger.recordSettlement(customerAccount(), 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

for (const amount of [0, -1]) {
  test(`CURRENT BEHAVIOUR: Khata rejects a settlement of ${amount}`, () => {
    const db = customerAccount();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, customerAccount());
  });
}

test('Khata rejects nonnumeric or nonfinite amounts without modifying the account', () => {
  for (const amount of ['invalid', Infinity, 'Infinity', true, [500], 0.001]) {
    const db = customerAccount();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, customerAccount());
  }
});

test('date ranges include both boundaries and a fractional payment stays numeric', () => {
  const list = orders.list(orderHistory, { from: '2022-01-05', to: '2022-01-30' });
  const db = customerAccount();
  db.customers[0].totalSettled = '1200';
  const result = ledger.recordSettlement(db, 1, '500.25');

  assert.deepEqual({
    orders: list.map(({ id }) => id),
    totalSettled: result.customer.totalSettled,
    balance: result.customer.balance,
    amount: result.settlement.amount
  }, { orders: [1004, 1002], totalSettled: 1700.25, balance: 731.76, amount: 500.25 });
});
