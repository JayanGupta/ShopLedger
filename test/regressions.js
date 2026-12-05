var assert = require('assert');
var orders = require('../lib/orders');
var ledger = require('../lib/ledger');

var orderDb = {
  orders: [
    { id: 1001, date: '28/12/2021' },
    { id: 1004, date: '30/01/2022' },
    { id: 1008, date: '15/03/2022' },
    { id: 1007, date: '04/03/2022' },
    { id: 1005, date: '01/01/2022' },
    { id: 1006, date: '31/01/2022' }
  ]
};

assert.deepStrictEqual(
  orders.list(orderDb, {}).map(function (order) { return order.id; }),
  [1008, 1007, 1006, 1004, 1005, 1001],
  'orders should be sorted by calendar date, newest first'
);

assert.deepStrictEqual(
  orders.list(orderDb, { from: '2022-01-01', to: '2022-01-31' }).map(function (order) { return order.id; }),
  [1006, 1004, 1005],
  'date range should include both boundary dates and exclude dates outside the range'
);

assert.deepStrictEqual(
  orders.list({ orders: [{ id: 1, date: '2022-01-02' }, { id: 2, date: '2022-01-01' }] }, {}).map(function (order) { return order.id; }),
  [1, 2],
  'sorting should also accept ISO-formatted stored dates'
);

var ledgerDb = {
  customers: [{
    id: 'meera',
    name: 'Meera Joshi',
    openingBalance: 450,
    totalBilled: 1982.01,
    totalSettled: 1200
  }],
  nextSettlementId: 1,
  settlements: []
};

var settlement = ledger.recordSettlement(ledgerDb, 'meera', '500', 'cash', '');
assert.strictEqual(settlement.ok, true, 'string-valued payment should be accepted');
assert.strictEqual(settlement.customer.totalSettled, 1700, 'settled total should use numeric addition');
assert.strictEqual(settlement.customer.balance, 732.01, 'balance should reflect the numeric payment');
assert.strictEqual(settlement.settlement.amount, 500, 'settlement record should store a number');

['', 'not-a-number', 'Infinity', '0', '-1'].forEach(function (amount) {
  var result = ledger.recordSettlement(ledgerDb, 'meera', amount);
  assert.strictEqual(result.ok, false, 'invalid payment should be rejected: ' + amount);
});

console.log('Targeted order and Khata regression tests passed.');
