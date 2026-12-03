var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var ledger = require('../lib/ledger');
test('history sorts chronologically and filters inclusive mixed-format dates', function () {
  var db = { orders: ['31/12/2021', '01/01/2022', '31/01/2022', '01/02/2022'].map((date, id) => ({ id, date })) };
  assert.deepEqual(orders.list(db).map(order => order.id), [3, 2, 1, 0]);
  assert.deepEqual(orders.list(db, { from: '2022-01-01', to: '31/01/2022' }).map(order => order.id), [2, 1]);
});
test('Khata applies a numeric string once and rejects invalid amounts', function () {
  var db = { customers: [{ id: 1, openingBalance: 450, totalBilled: 1982.01, totalSettled: 1200 }], nextSettlementId: 1 };
  var result = ledger.recordSettlement(db, 1, '500', 'cash', '');
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  var before = structuredClone(db);
  assert.equal(ledger.recordSettlement(db, 1, 'invalid', 'cash', '').ok, false);
  assert.deepEqual(db, before);
});
