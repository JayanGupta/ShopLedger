'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var ledger = require('../lib/ledger');

test('orders use calendar dates and settlements subtract numeric amounts', function () {
  var db = {
    orders: [
      { id: 1001, date: '28/12/2021' },
      { id: 1002, date: '05/01/2022' },
      { id: 1003, date: '30/01/2022' }
    ],
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      creditLimit: 5000
    }],
    settlements: [],
    nextSettlementId: 505
  };

  assert.deepEqual(orders.list(db, {}).map(function (order) {
    return order.id;
  }), [1003, 1002, 1001]);

  assert.deepEqual(orders.list(db, {
    from: '2022-01-01',
    to: '2022-01-31'
  }).map(function (order) {
    return order.id;
  }), [1003, 1002]);

  var result = ledger.recordSettlement(db, 1, '500', 'upi', 'test payment');
  assert.equal(result.ok, true);
  assert.equal(result.settlement.amount, 500);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);

  var invalid = ledger.recordSettlement(db, 1, 'not a number', 'upi', 'invalid');
  assert.equal(invalid.ok, false);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
});
