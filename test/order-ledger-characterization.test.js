'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var ledger = require('../lib/ledger');

test('order history sorts dates newest first chronologically', function () {
  var db = { orders: [
    { id: 1004, date: '30/01/2022' },
    { id: 1001, date: '28/12/2021' },
    { id: 1008, date: '15/03/2022' }
  ] };

  assert.deepEqual(orders.list(db).map(function (order) { return order.id; }), [1008, 1004, 1001]);
});

test('date range includes only dates within the chronological inclusive range', function () {
  var db = { orders: [
    { id: 1004, date: '30/01/2022' },
    { id: 1001, date: '28/12/2021' },
    { id: 1008, date: '15/03/2022' }
  ] };

  assert.deepEqual(orders.list(db, { from: '2022-02-01', to: '2022-03-31' })
    .map(function (order) { return order.id; }), [1008]);
});

test('settlement amount from request adds numerically to settled total', function () {
  var db = {
    nextSettlementId: 1,
    customers: [{ id: 1, name: 'Meera Joshi', openingBalance: 32.01, totalBilled: 2400, totalSettled: 1200 }]
  };

  var result = ledger.recordSettlement(db, '1', '500', 'upi', '');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('settlement rejects non-numeric amounts without changing ledger totals', function () {
  var customer = { id: 1, name: 'Meera Joshi', openingBalance: 32.01, totalBilled: 2400, totalSettled: 1200 };
  var db = { nextSettlementId: 1, customers: [customer] };

  var result = ledger.recordSettlement(db, '1', 'five hundred', 'upi', '');

  assert.equal(result.ok, false);
  assert.equal(customer.totalSettled, 1200);
  assert.equal(customer.balance, undefined);
  assert.equal(db.settlements, undefined);
});
