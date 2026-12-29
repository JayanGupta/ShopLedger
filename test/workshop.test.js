var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');
var inventory = require('../lib/inventory');

function fixture() {
  return {
    customers: [{ id: 1, totalBilled: 2432.01, totalSettled: 1200 }],
    products: [{ id: 2, stock: 4, reserved: 3 }],
    orders: [], nextOrderId: 1, nextSettlementId: 1
  };
}

var items = [{ id: 2, qty: 1 }];
var history = { orders: ['28/12/2021', '30/01/2022', '15/03/2022'].map(date => ({ date })) };

test('newest first across years without changing stored order', () => {
  var original = history.orders.slice();
  assert.deepEqual(orders.list(history), history.orders.slice().reverse());
  assert.deepEqual(history.orders, original);
});

test('same-day orders show the latest generated ID first', () => {
  var db = fixture();
  orders.add(db, { date: '03/01/2022' });
  orders.add(db, { date: '03/01/2022' });
  assert.deepEqual(orders.list(db).map(order => order.id), [2, 1]);
});

test('inclusive picker range crosses month boundaries', () => {
  assert.deepEqual(orders.list(history, { from: '2022-01-30', to: '2022-03-15' }),
    [history.orders[2], history.orders[1]]);
});

test('fiscal year changes in April for both input formats', () => {
  assert.equal(dates.getFiscalYear('2022-03-31'), 'FY21-22');
  assert.equal(dates.getFiscalYear('01/04/2022'), 'FY22-23');
});

test('numeric text settles against existing balance', () => {
  var db = fixture();
  assert.equal(ledger.listCustomers(db)[0].balance, 1232.01);
  var result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('decimal text and an existing text total settle to the paise', () => {
  var db = fixture();
  db.customers[0].totalSettled = '1200.00';
  var result = ledger.recordSettlement(db, 1, ' 500.01 ');
  assert.equal(result.customer.totalSettled, 1700.01);
  assert.equal(result.customer.balance, 732);
});

test('invalid settlements leave the ledger unchanged', () => {
  var db = fixture();
  for (var amount of [0, -1, 'oops', Infinity, true, [], '0.001', '0x10', '1e3', '1e100']) {
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
  }
  assert.deepEqual(db, fixture());
});

test('sell last unit without consuming reservations', () => {
  var db = fixture();
  assert.equal(inventory.check(db.products, items).ok, true);
  inventory.reserve(db.products, items);
  assert.equal(inventory.check(db.products, items).ok, false);
});

test('repeated lines cannot oversell', () => {
  assert.equal(inventory.check(fixture().products, items.concat(items)).ok, false);
});

test('pending sale, settlement and cancellation restore stock and reverse credit once', () => {
  var db = fixture();
  var customer = db.customers[0];
  ledger.chargeOrderToKhata(db, 1, 100);
  assert.equal(customer.balance, 1332.01);
  inventory.reserve(db.products, items);
  var order = orders.add(db, { items, status: 'pending', paymentMode: 'khata', customerId: 1, total: 100 });
  ledger.recordSettlement(db, 1, 500);
  assert.equal(customer.balance, 832.01);
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.equal(orders.cancel(db, order.id).ok, false);
  assert.equal(customer.balance, 732.01);
  assert.deepEqual(db.products, fixture().products);
});

test('SAVE10 minimum, mixed slabs, stored order, printable invoice and GST audit', () => {
  var coupons = require('../lib/coupons');
  var pricing = require('../lib/pricing');
  var invoice = require('../lib/invoice');
  var reports = require('../lib/reports');
  assert.equal(coupons.validate('SAVE10', 499.99).valid, false);
  assert.equal(coupons.validate('SAVE10', 500).valid, true);
  var db = fixture();
  var lines = ['1006', '0405', '0902'].map(hsn => ({ hsn, name: 'Demo', price: 1000, qty: 1 }));
  var preview = pricing.computeTotals(lines, 'SAVE10');
  var order = orders.add(db, { ...preview, items: lines, coupon: 'SAVE10' });
  assert.deepEqual([order.discount, order.tax, order.total], [150, 332.5, 3182.5]);
  var html = invoice.render(order);
  assert.ok(html.includes('3182.50') && html.includes('332.50'));
  assert.equal(reports.getGstReconciliation(db).rows[0].matched, true);
});

test('a missing second product prevents partial cancellation', () => {
  var db = fixture();
  orders.add(db, { items: [{ id: 2, qty: 1 }, { id: 99, qty: 2 }], status: 'pending' });
  var before = structuredClone(db);
  assert.equal(orders.cancel(db, 1).ok, false);
  assert.deepEqual(db, before);
});

test('legacy string balances remain numeric across a Khata sale and reversal', () => {
  var db = fixture();
  var customer = db.customers[0];
  customer.openingBalance = '450';
  customer.totalBilled = '1982.01';
  customer.totalSettled = '1200';
  assert.equal(ledger.listCustomers(db)[0].balance, 1232.01);
  assert.equal(ledger.chargeOrderToKhata(db, 1, 100).ok, true);
  assert.equal(customer.balance, 1332.01);
  ledger.reverseOrderDebit(db, 1, 100);
  assert.equal(customer.balance, 1232.01);
});
