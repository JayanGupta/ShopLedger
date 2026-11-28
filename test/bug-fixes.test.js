var test = require('node:test');
var assert = require('node:assert/strict');

var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');
var orders = require('../lib/orders');
var inventory = require('../lib/inventory');
var ledger = require('../lib/ledger');

test('invoice figures match checkout figures for HSN GST and capped coupons', function () {
  var order = {
    coupon: 'SAVE10',
    items: [
      { id: 5, name: 'Groundnut Oil', hsn: '1508', price: 1120, qty: 2 }
    ]
  };

  var billed = pricing.computeTotals(order.items, order.coupon);
  var figures = invoice.computeInvoiceFigures(order);

  assert.deepEqual(
    { subtotal: figures.subtotal, discount: figures.discount, tax: figures.tax, cgst: figures.cgst, sgst: figures.sgst, total: figures.total },
    { subtotal: billed.subtotal, discount: billed.discount, tax: billed.tax, cgst: billed.cgst, sgst: billed.sgst, total: billed.total }
  );
  assert.equal(figures.rows[0].gstPercent, 5);
  assert.equal(figures.rows[0].lineTax, 104.5);
});

test('order list filters and sorts DD/MM/YYYY dates chronologically', function () {
  var db = {
    orders: [
      { id: 1, date: '28/12/2021', customer: 'December' },
      { id: 2, date: '02/01/2022', customer: 'January two' },
      { id: 3, date: '15/01/2022', customer: 'January fifteen' }
    ]
  };

  var listed = orders.list(db, { status: 'all', from: '2022-01-01', to: '2022-01-31' });

  assert.deepEqual(listed.map(function (order) { return order.id; }), [3, 2]);
});

test('Khata settlement converts a numeric request string before ledger arithmetic', function () {
  var db = {
    customers: [{ id: 1, name: 'Customer', openingBalance: 1000, totalBilled: 0, totalSettled: 0, creditLimit: 5000 }],
    settlements: [],
    nextSettlementId: 1
  };

  var result = ledger.recordSettlement(db, 1, '100', 'upi', '');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 100);
  assert.equal(result.customer.balance, 900);
  assert.equal(result.settlement.amount, 100);
});

test('Khata settlement rejects a non-numeric amount', function () {
  var db = {
    customers: [{ id: 1, name: 'Customer', openingBalance: 1000, totalBilled: 0, totalSettled: 0, creditLimit: 5000 }],
    settlements: [],
    nextSettlementId: 1
  };

  var result = ledger.recordSettlement(db, 1, 'not-a-number', 'upi', '');

  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 0);
});

test('inventory allows the final sellable unit to be ordered', function () {
  var products = [{ id: 1, name: 'Item', stock: 1, reserved: 0 }];

  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
});

test('cancelling an order restores its physical stock', function () {
  var db = {
    products: [{ id: 1, name: 'Item', stock: 4, reserved: 0 }],
    orders: [{ id: 1, status: 'completed', items: [{ id: 1, qty: 2 }], paymentMode: 'cash' }]
  };

  var result = orders.cancel(db, 1, 'Customer cancelled');

  assert.equal(result.ok, true);
  assert.equal(db.products[0].stock, 6);
});

test('inventory rejects duplicated order lines that exceed combined stock', function () {
  var products = [{ id: 1, name: 'Item', stock: 10, reserved: 0 }];
  var items = [{ id: 1, qty: 6 }, { id: 1, qty: 6 }];

  assert.equal(inventory.check(products, items).ok, false);
});
