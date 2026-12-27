var test = require('node:test');
var assert = require('node:assert').strict;
var orders = require('../lib/orders');
var ledger = require('../lib/ledger');
var inventory = require('../lib/inventory');

var history = { orders: [
  { id: 1001, date: '28/12/2021' },
  { id: 1004, date: '30/01/2022' },
  { id: 1008, date: '15/03/2022' }
] };

test('History sorts across years and breaks same-day ties by ID', () => {
  var db = { orders: history.orders.concat({ id: 1009, date: '15/03/2022' }) };
  assert.deepEqual(orders.list(db).map(o => o.id), [1009, 1008, 1004, 1001]);
});

test('Date filters include both endpoints across months', () => {
  var filters = { from: '2022-01-30', to: '15/03/2022' };
  assert.deepEqual(orders.list(history, filters).map(o => o.id), [1008, 1004]);
});

test('Khata adds string payments numerically and rejects invalid payments', () => {
  var customer = { id: 1, totalSettled: 1200, totalBilled: 2432.01 };
  var db = { customers: [customer], nextSettlementId: 1 };
  var result = ledger.recordSettlement(db, 1, '500');
  assert.equal(customer.totalSettled, 1700);
  assert.equal(customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  for (var amount of ['abc', 'Infinity', true, [], '0', -1]) {
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
  }
  assert.equal(db.settlements.length, 1);
  assert.equal(customer.totalSettled, 1700);
});

test('Last sellable unit is available, reserved units stay protected', () => {
  var products = [{ id: 1, stock: 4, reserved: 3 }];
  var line = { id: 1, qty: 1 };
  assert.ok(inventory.check(products, [line]).ok);
  assert.equal(inventory.check(products, [line, line]).ok, false);
  inventory.reserve(products, [line]);
  assert.equal(inventory.check(products, [line]).ok, false);
  assert.equal(products[0].stock, 3);
});

test('Cancelling #1007 restores physical stock and reverses credit once', () => {
  var db = {
    products: [{ id: 6, stock: 1, reserved: 0 }, { id: 4, stock: 8, reserved: 3 }],
    customers: [{ id: 4, totalBilled: 1500 }],
    orders: [{ id: 1007, status: 'pending', paymentMode: 'khata', customerId: 4,
      total: 1407, items: [{ id: 6, qty: 2 }, { id: 4, qty: 2 }] }]
  };
  assert.ok(orders.cancel(db, 1007).ok);
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.deepEqual(db.products.map(p => [p.stock, p.reserved]), [[3, 0], [10, 3]]);
  assert.equal(db.customers[0].totalBilled, 93);
});
