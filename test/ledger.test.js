const test = require('node:test');
const assert = require('node:assert/strict');
const ledger = require('../lib/ledger');
const dates = require('../lib/dates');

function fixture() {
  return {
    customers: [{
      id: 1, name: 'Meera Joshi', openingBalance: 450, totalBilled: 1982.01,
      totalSettled: 1200, balance: 1232.01, creditLimit: 2000
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

function checkTotals(db, settled, balance) {
  for (const customer of [db.customers[0], ledger.listCustomers(db)[0]]) {
    assert.equal(customer.totalSettled, settled);
    assert.equal(customer.balance, balance);
  }
}

test('browser settlement', () => {
  const db = fixture();
  const result = ledger.recordSettlement(db, '1', '500', 'cash', 'Received');
  assert.equal(result.ok, true);
  checkTotals(db, 1700, 732.01);
  assert.deepEqual(db.settlements, [{
    id: 501, customerId: 1, customerName: 'Meera Joshi', date: dates.today(),
    amount: 500, mode: 'cash', note: 'Received'
  }]);
  assert.deepEqual(result.settlement, db.settlements[0]);
  assert.equal(db.nextSettlementId, 502);
});

test('numeric settlement', () => {
  const db = fixture();
  assert.equal(ledger.recordSettlement(db, 1, 500).ok, true);
  checkTotals(db, 1700, 732.01);
});

test('decimal and consecutive payments', () => {
  const db = fixture();
  ledger.recordSettlement(db, 1, 10.25);
  ledger.recordSettlement(db, 1, 20.5);
  checkTotals(db, 1230.75, 1201.26);
  assert.deepEqual(db.settlements.map(s => [s.id, s.amount]), [[502, 20.5], [501, 10.25]]);
});

test('non-positive payments', () => {
  const db = fixture();
  for (const amount of [0, '0', -5, '-5']) {
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, fixture());
  }
});

test('non-numeric payment', () => {
  const db = fixture();
  assert.equal(ledger.recordSettlement(db, 1, 'abc').ok, false);
  assert.deepEqual(db, fixture());
});

test('unknown customer', () => {
  const db = fixture();
  assert.equal(ledger.recordSettlement(db, 99, '500').ok, false);
  assert.deepEqual(db, fixture());
});

test('successive string payments maintain paise precision', () => {
  const db = fixture();
  for (const amount of ['500', '0.10', '0.20']) {
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, true);
  }
  checkTotals(db, 1700.3, 731.71);
  assert.deepEqual(db.settlements.map(s => s.amount), [0.2, 0.1, 500]);
});

test('invalid payments leave the entire ledger unchanged', () => {
  for (const amount of [Infinity, -Infinity, NaN, 'Infinity', '1e999', ' ', '5abc',
    true, [500], {}, null, undefined, '0.001', '0x10']) {
    const db = fixture();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false, String(amount));
    assert.deepEqual(db, fixture());
  }
});

test('credit limit and charge reversal after settlement', () => {
  const db = fixture();
  ledger.recordSettlement(db, 1, 500);
  const paid = structuredClone(db);
  assert.equal(ledger.chargeOrderToKhata(db, 1, 1300).ok, false);
  assert.deepEqual(db, paid);
  assert.equal(ledger.chargeOrderToKhata(db, 1, 100).ok, true);
  checkTotals(db, 1700, 832.01);
  ledger.reverseOrderDebit(db, 1, 100);
  assert.deepEqual(db, paid);
});
