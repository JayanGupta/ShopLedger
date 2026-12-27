const assert = require('node:assert/strict');
const test = require('node:test');

const ledger = require('../lib/ledger');
const orders = require('../lib/orders');

function makeDb() {
  return {
    orders: [
      { id: 1004, date: '30/01/2022' },
      { id: 1001, date: '28/12/2021' },
      { id: 1008, date: '15/03/2022' },
      { id: 1007, date: '04/03/2022' }
    ],
    customers: [
      {
        id: 1,
        name: 'Meera Joshi',
        openingBalance: 450,
        totalBilled: 1982.01,
        totalSettled: 1200,
        creditLimit: 5000
      }
    ],
    settlements: [],
    nextSettlementId: 501
  };
}

test('orders list sorts by calendar date newest first', () => {
  const db = makeDb();

  assert.deepEqual(
    orders.list(db, { status: 'all' }).map((order) => order.id),
    [1008, 1007, 1004, 1001]
  );
});

test('orders list applies inclusive ISO date filters to stored DD/MM/YYYY dates', () => {
  const db = makeDb();

  assert.deepEqual(
    orders.list(db, { from: '2022-01-01', to: '2022-02-01' }).map((order) => order.id),
    [1004]
  );
});

test('settlement string is added numerically to the Khata ledger', () => {
  const db = makeDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', 'Counter payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(db.settlements[0].amount, 500);
});

test('settlement rejects non-numeric, infinite, zero, and negative amounts without changing the ledger', () => {
  for (const amount of ['not money', Infinity, 0, -10]) {
    const db = makeDb();
    const result = ledger.recordSettlement(db, 1, amount, 'cash', 'Invalid test amount');

    assert.equal(result.ok, false);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.settlements.length, 0);
    assert.equal(db.nextSettlementId, 501);
  }
});
