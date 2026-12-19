const test = require('node:test');
const assert = require('node:assert').strict;
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');

const history = { orders: ['28/12/2021', '05/01/2022', '02/02/2022', '31/01/2022']
  .map((date, i) => ({ id: i + 1, date, status: i ? 'completed' : 'pending' })) };

function ids(filters) {
  return orders.list(history, filters).map(o => o.id);
}

test('status and search preserve the original order array', () => {
  assert.deepEqual(ids({ status: 'pending', search: '1' }), [1]);
  assert.deepEqual(history.orders.map(o => o.id), [1, 2, 3, 4]);
});

test('newest dates first across months and years', () => {
  assert.deepEqual(ids(), [3, 4, 2, 1]);
});

test('same-day orders use descending IDs across both date formats', () => {
  const db = { orders: [{ id: 8, date: '01/02/2022' }, { id: 9, date: '2022-02-01' }] };
  assert.deepEqual(orders.list(db).map(o => o.id), [9, 8]);
});

test('inclusive ISO date range across New Year', () => {
  assert.deepEqual(ids({ from: '2021-12-28', to: '2022-01-05' }), [2, 1]);
});

test('one-sided and local date filters include their boundaries', () => {
  assert.deepEqual(ids({ from: '31/01/2022' }), [3, 4]);
  assert.deepEqual(ids({ to: '2022-01-05' }), [2, 1]);
});

function fixture() {
  return { customers: [{ id: 1, name: 'Test', openingBalance: 20, totalBilled: 780,
    totalSettled: 100, balance: 700 }], nextSettlementId: 7, settlements: [] };
}

test('numeric payment creates one entry and updates the balance', () => {
  const db = fixture();
  const result = ledger.recordSettlement(db, 1, 50);
  assert.equal(result.customer.balance, 650);
  assert.equal(db.settlements[0].id, 7);
  assert.equal(db.nextSettlementId, 8);
});

test('string payments add numerically to paise precision', () => {
  const db = fixture();
  for (const value of ['50', '0.10', '0.20']) {
    const result = ledger.recordSettlement(db, 1, value);
    assert.equal(result.settlement.amount, Number(value));
  }
  assert.equal(db.customers[0].totalSettled, 150.3);
  assert.equal(db.customers[0].balance, 649.7);
});

test('Khata cancellation reverses only the charge and keeps the settlement', () => {
  const db = fixture();
  db.products = [];
  db.orders = [{ id: 12, status: 'pending', paymentMode: 'khata',
    customerId: 1, total: 80, items: [] }];
  assert.equal(ledger.chargeOrderToKhata(db, 1, 80).ok, true);
  assert.equal(db.customers[0].balance, 780);
  assert.equal(ledger.recordSettlement(db, 1, '50').ok, true);
  assert.equal(db.customers[0].balance, 730);
  assert.equal(orders.cancel(db, 12).ok, true);
  assert.equal(orders.cancel(db, 12).ok, false);
  assert.equal(db.customers[0].balance, 650);
  assert.equal(db.customers[0].totalSettled, 150);
});

test('invalid payments leave the customer, entries and counter untouched', () => {
  for (const amount of [0, -1, '-1', '', ' ', null, undefined, NaN, Infinity, 'Infinity',
    'oops', '12abc', true, [5], {}, '0x10', '0.001', 1.234]) {
    const db = fixture();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false, String(amount));
    assert.deepEqual(db, fixture());
  }
});
