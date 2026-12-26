const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dates = require('../lib/dates');
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');

function loadDb() {
  const raw = fs.readFileSync(path.join(__dirname, '..', 'data', 'db.json'), 'utf8');
  return JSON.parse(raw);
}

test('dates.normalizeDateKey returns sortable YYYY-MM-DD key', () => {
  assert.equal(dates.normalizeDateKey('28/12/2021'), '2021-12-28');
  assert.equal(dates.normalizeDateKey('05/01/2022'), '2022-01-05');
  assert.equal(dates.normalizeDateKey('2022-01-31'), '2022-01-31');
});

test('orders.list sorts newest first chronologically', () => {
  const db = loadDb();
  const list = orders.list(db);
  assert.deepEqual(
    list.map((o) => o.id),
    [1008, 1007, 1006, 1005, 1004, 1003, 1002, 1001]
  );
});

test('orders.list filters by YYYY-MM-DD date range accurately', () => {
  const db = loadDb();
  const jan = orders.list(db, { from: '2022-01-01', to: '2022-01-31' });
  assert.deepEqual(
    jan.map((o) => o.id),
    [1004, 1003, 1002]
  );
});

test('ledger.recordSettlement adds numeric amount even when passed as string', () => {
  const db = loadDb();
  const res = ledger.recordSettlement(db, 1, '500', 'upi', 'Test settlement');
  assert.equal(res.ok, true);
  assert.equal(res.customer.totalSettled, 1700);
  assert.equal(res.customer.balance, 732.01);
  assert.equal(res.settlement.amount, 500);
});
