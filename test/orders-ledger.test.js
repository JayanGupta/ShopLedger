const test = require('node:test');
const assert = require('node:assert/strict');

const dates = require('../lib/dates');
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');

function historyDb() {
  return {
    orders: [
      { id: 201, date: '02/01/2025', customer: 'Sample Khata', status: 'completed' },
      { id: 200, date: '15/12/2024', customer: 'Sample Khata', status: 'completed' }
    ]
  };
}

test('characterization: date picker values normalize to day-first strings for stored dates', () => {
  assert.equal(dates.normalizeDateKey('2025-01-02'), '02/01/2025');
});

test('regression: order history sorts newest date first across year boundaries', () => {
  const result = orders.list(historyDb());
  assert.deepEqual(result.map((order) => order.id), [201, 200]);
});

test('regression: January range excludes the prior December order', () => {
  const result = orders.list(historyDb(), {
    from: '2025-01-01',
    to: '2025-01-31'
  });
  assert.deepEqual(result.map((order) => order.id), [201]);
});

test('regression: date range includes orders on both selected boundary dates', () => {
  const db = {
    orders: [
      { id: 202, date: '31/01/2025' },
      { id: 203, date: '01/01/2025' },
      { id: 201, date: '02/01/2025' },
      { id: 200, date: '15/12/2024' }
    ]
  };
  const result = orders.list(db, {
    from: '2025-01-01',
    to: '2025-01-31'
  });
  assert.deepEqual(result.map((order) => order.id), [202, 201, 203]);
});

test('regression: string settlement amounts are added numerically to the Khata ledger', () => {
  const customer = {
    id: 1,
    name: 'Sample Khata',
    openingBalance: 0,
    totalBilled: 50,
    totalSettled: 10
  };
  const db = { customers: [customer], settlements: [], nextSettlementId: 1 };

  const result = ledger.recordSettlement(db, 1, '5.25', 'upi', 'test');

  assert.equal(result.ok, true);
  assert.equal(customer.totalSettled, 15.25);
  assert.equal(customer.balance, 34.75);
  assert.equal(result.settlement.amount, 5.25);
});
