'use strict';

var assert = require('node:assert/strict');
var Module = require('node:module');
var path = require('node:path');
var test = require('node:test');
var config = require('../config');
var inventory = require('../lib/inventory');
var ledger = require('../lib/ledger');
var orders = require('../lib/orders');
var pricing = require('../lib/pricing');
var invoice = require('../lib/invoice');

function freshCustomerDb(totalSettled) {
  return {
    customers: [{ id: 1, name: 'Meera Joshi', openingBalance: 450, totalBilled: 1982.01, totalSettled: totalSettled, creditLimit: 5000 }],
    settlements: [], nextSettlementId: 501
  };
}

function runSettlementRoute(body) {
  var db = freshCustomerDb(1200);
  var registered = {};
  var modulePath = require.resolve('../routes/customers');
  var originalLoad = Module._load;
  var fakeExpress = { Router: function () { return {
    get: function (route, handler) { registered['GET ' + route] = handler; },
    post: function (route, handler) { registered['POST ' + route] = handler; }
  }; } };
  var fakeStore = { read: function () { return db; }, appendAudit: function () {}, write: function () {} };
  delete require.cache[modulePath];
  Module._load = function (request, parent, isMain) {
    if (request === 'express') return fakeExpress;
    if (request === '../lib/store' && parent && parent.filename === modulePath) return fakeStore;
    return originalLoad.call(this, request, parent, isMain);
  };
  try { require(modulePath); } finally {
    Module._load = originalLoad;
    delete require.cache[modulePath];
  }
  var result = { status: 200, body: null };
  var res = { status: function (status) { result.status = status; return this; }, json: function (body) { result.body = body; return this; } };
  registered['POST /customers/:id/settle']({ params: { id: '1' }, body: body }, res);
  return { response: result, db: db };
}

function runOrderRoute(body) {
  var db = {
    products: [{ id: 1, sku: 'RICE', name: 'Rice', hsn: '1006', price: 640, stock: 3, reserved: 0 }],
    orders: [], customers: [], settlements: [], auditLog: [], nextOrderId: 1001
  };
  var registered = {};
  var modulePath = require.resolve('../routes/orders');
  var originalLoad = Module._load;
  var fakeExpress = { Router: function () { return {
    get: function (route, handler) { registered['GET ' + route] = handler; },
    post: function (route, handler) { registered['POST ' + route] = handler; }
  }; } };
  var fakeStore = { read: function () { return db; }, appendAudit: function () {}, write: function () {} };
  delete require.cache[modulePath];
  Module._load = function (request, parent, isMain) {
    if (request === 'express') return fakeExpress;
    if (request === '../lib/store' && parent && parent.filename === modulePath) return fakeStore;
    return originalLoad.call(this, request, parent, isMain);
  };
  try { require(modulePath); } finally {
    Module._load = originalLoad;
    delete require.cache[modulePath];
  }
  var result = { status: 200, body: null };
  var res = { status: function (status) { result.status = status; return this; }, json: function (body) { result.body = body; return this; } };
  registered['POST /orders']({ body: body }, res);
  return { response: result, db: db };
}

function createOrder(items, coupon) {
  var totals = pricing.computeTotals(items, coupon || '');
  var db = { orders: [], nextOrderId: 1 };
  var order = orders.add(db, {
    items: items, coupon: coupon || '', subtotal: totals.subtotal, discount: totals.discount,
    tax: totals.tax, total: totals.total, billingBreakdown: totals
  });
  return { db: db, order: order, totals: totals };
}

test('Khata settlement string amount is added numerically at route boundary', function () {
  var result = runSettlementRoute({ amount: '500', mode: 'upi' });
  assert.equal(result.response.status, 201);
  assert.equal(result.db.customers[0].totalSettled, 1700);
  assert.equal(typeof result.db.customers[0].totalSettled, 'number');
});

test('Khata settlement route rejects empty, nonnumeric, zero, negative, and infinite amounts', function () {
  ['', 'abc', 0, -100, Infinity, NaN, 'NaN', 'Infinity', '1e999', true, '0x10'].forEach(function (amount) {
    var result = runSettlementRoute({ amount: amount });
    assert.equal(result.response.status, 400, String(amount));
    assert.equal(result.db.customers[0].totalSettled, 1200);
    assert.equal(result.db.settlements.length, 0);
  });
});

test('ledger settlement protects direct callers and rounds amounts to paise', function () {
  var db = freshCustomerDb(1200);
  var result = ledger.recordSettlement(db, 1, '500.10');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700.1);
  assert.equal(db.customers[0].balance, 731.91);
  ['', 'abc', 0, -100, Infinity, true].forEach(function (amount) {
    var invalidDb = freshCustomerDb(1200);
    assert.equal(ledger.recordSettlement(invalidDb, 1, amount).ok, false, String(amount));
    assert.equal(invalidDb.customers[0].totalSettled, 1200);
  });
});

test('order route persists the exact checkout billing breakdown', function () {
  var result = runOrderRoute({ items: [{ id: 1, qty: 1 }], coupon: 'WELCOME' });
  assert.equal(result.response.status, 201);
  assert.equal(result.response.body.billingBreakdown.total, result.response.body.total);
  assert.equal(result.response.body.billingBreakdown.tax, result.response.body.tax);
  assert.equal(result.db.products[0].stock, 2);
});

test('inventory permits exactly the remaining sellable quantity and deducts it', function () {
  var products = [{ id: 1, name: 'Last jar', stock: 1, reserved: 0 }];
  assert.equal(inventory.check(products, [{ id: 1, qty: 1 }]).ok, true);
  inventory.reserve(products, [{ id: 1, qty: 1 }]);
  assert.equal(products[0].stock, 0);
  assert.equal(inventory.getSellableStock(products[0]), 0);
});

test('inventory rejects nonpositive quantities and unknown products without partial deduction', function () {
  var products = [{ id: 1, name: 'Jar', stock: 3, reserved: 0 }];
  assert.equal(inventory.check(products, [{ id: 1, qty: 0 }]).ok, false);
  assert.equal(inventory.check(products, [{ id: 1, qty: -1 }]).ok, false);
  assert.throws(function () { inventory.reserve(products, [{ id: 1, qty: 1 }, { id: 999, qty: 1 }]); }, /Unknown product/);
  assert.equal(products[0].stock, 3);
});

test('inventory accepts legacy productId lines and errors explicitly when release cannot resolve a product', function () {
  var products = [{ id: 7, name: 'Oil', stock: 2, reserved: 0 }];
  inventory.release(products, [{ productId: 7, qty: 1 }]);
  assert.equal(products[0].stock, 3);
  assert.throws(function () { inventory.release(products, [{ productId: 99, qty: 1 }]); }, /Unknown product 99/);
  assert.equal(products[0].stock, 3);
});

test('cancelling a pending order restores stock once and is idempotent', function () {
  var db = { products: [{ id: 1, name: 'Last jar', stock: 1, reserved: 0 }], orders: [], customers: [], nextOrderId: 1 };
  var items = [{ id: 1, name: 'Last jar', qty: 1 }];
  inventory.reserve(db.products, items);
  var order = orders.add(db, { status: 'pending', items: items, total: 1 });
  assert.equal(orders.cancel(db, order.id, 'test').ok, true);
  assert.equal(db.products[0].stock, 1);
  assert.equal(inventory.getSellableStock(db.products[0]), 1);
  assert.equal(orders.cancel(db, order.id, 'again').ok, false);
  assert.equal(db.products[0].stock, 1);
});

test('invoice uses the persisted checkout breakdown for HSN GST and capped coupons', function () {
  var items = [
    { id: 1, sku: 'RICE', name: 'Rice', hsn: '1006', price: 640, qty: 1 },
    { id: 2, sku: 'OIL', name: 'Oil', hsn: '1512', price: 190, qty: 2 }
  ];
  var checkout = createOrder(items, 'SAVE10');
  var figures = invoice.computeInvoiceFigures(checkout.order);
  assert.equal(checkout.totals.subtotal, 1020);
  assert.equal(checkout.totals.discount, 102);
  assert.equal(checkout.totals.tax, 45.9);
  assert.equal(checkout.totals.total, 963.9);
  ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].forEach(function (key) { assert.equal(figures[key], checkout.totals[key]); });
  checkout.totals.total = 0;
  assert.equal(invoice.computeInvoiceFigures(checkout.order).total, 963.9, 'stored order snapshot is detached from checkout calculation object');
  assert.equal(figures.rows[0].gstPercent, 5);
  var invoiceHtml = invoice.render(checkout.order);
  assert.match(invoiceHtml, /CGST/);
  assert.match(invoiceHtml, /SGST/);
  var wholesale = createOrder([{ id: 5, sku: 'OIL-002', name: 'Groundnut oil', hsn: '1508', price: 1120, qty: 2 }], 'SAVE10');
  assert.equal(wholesale.totals.discount, 150);
  assert.equal(invoice.computeInvoiceFigures(wholesale.order).total, wholesale.totals.total);
});

test('invoice preserves 12 percent HSN after product rate changes', function () {
  var checkout = createOrder([{ id: 6, sku: 'GHEE', name: 'Ghee', hsn: '0405', price: 450, qty: 1 }], '');
  assert.equal(checkout.totals.tax, 54);
  var original = config.tax.hsnSlabs['0405'];
  try {
    config.tax.hsnSlabs['0405'] = 18;
    assert.equal(invoice.computeInvoiceFigures(checkout.order).tax, 54);
  } finally { config.tax.hsnSlabs['0405'] = original; }
});

test('legacy invoices fall back to shared pricing and tax calculations', function () {
  var items = [{ id: 1, name: 'Rice', sku: 'RICE', hsn: '1006', price: 640, qty: 1 }];
  var expected = pricing.computeTotals(items, '');
  var figures = invoice.computeInvoiceFigures({ items: items, coupon: '', total: expected.total });
  assert.equal(figures.tax, expected.tax);
  assert.equal(figures.total, expected.total);
});

test('invoice snapshots and legacy calculations agree for custom coupons, mixed HSN rates, and paise rounding', function () {
  var items = [
    { id: 11, name: 'Rice', hsn: '1006', price: 127.19, qty: 11 },
    { id: 12, name: 'Ghee', hsn: '0405', price: 48.23, qty: 7 },
    { id: 13, name: 'Tea', hsn: '0902', price: 31.47, qty: 9 }
  ];
  var original = config.coupons.CUSTOMX;
  config.coupons.CUSTOMX = { type: 'percent', value: 7.5, minOrder: 0, maxDiscount: 37.77, active: true };
  try {
    ['WELCOME', 'FLAT50', 'WHOLESALE15', 'CUSTOMX'].forEach(function (coupon) {
      var totals = pricing.computeTotals(items, coupon);
      var order = { items: items, coupon: coupon, total: totals.total, billingBreakdown: totals };
      var savedFigures = invoice.computeInvoiceFigures(order);
      var legacyFigures = invoice.computeInvoiceFigures({ items: items, coupon: coupon, total: totals.total });
      ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].forEach(function (key) {
        assert.equal(savedFigures[key], totals[key], coupon + ' saved ' + key);
        assert.equal(legacyFigures[key], totals[key], coupon + ' legacy ' + key);
      });
      assert.equal(totals.lines[0].gstPercent, 5);
      assert.equal(totals.lines[1].gstPercent, 12);
      assert.equal(totals.lines[2].gstPercent, 18);
      assert.equal(totals.cgst + totals.sgst, totals.tax);
    });
    var rounded = pricing.computeTotals(items, 'WELCOME');
    assert.equal(rounded.discount, 100);
    assert.equal(rounded.lines.reduce(function (sum, line) { return sum + line.discount; }, 0), 99.99,
      'line level proportional rounding can differ by one paisa from the cart discount');
  } finally {
    if (original === undefined) delete config.coupons.CUSTOMX;
    else config.coupons.CUSTOMX = original;
  }
});

test('Khata Total Settled uses the same rupee and two decimal formatter as other balances', function () {
  var fs = require('node:fs');
  var vm = require('node:vm');
  var app = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'app.js'), 'utf8');
  assert.match(app, /'<td class="r">' \+ fmtMoney\(c\.totalSettled\) \+ '<\/td>'/);
  var formatter = app.match(/function fmtMoney\(n\) \{[\s\S]*?\n\}/);
  assert.ok(formatter, 'fmtMoney exists');
  assert.equal(vm.runInNewContext('(' + formatter[0] + ')(1300)'), '₹1300.00');
});

test('order history sorts across year boundaries and includes the entire end date', function () {
  var db = { orders: [
    { id: 1, date: '31/12/2021' }, { id: 2, date: '01/01/2022 23:59' },
    { id: 3, date: '01/01/2022' }, { id: 4, date: '02/01/2022' },
    { id: 5, date: '31/01/2022' }, { id: 6, date: '01/02/2022' }
  ] };
  assert.deepEqual(orders.list(db, {}).map(function (o) { return o.id; }), [6, 5, 4, 2, 3, 1]);
  assert.deepEqual(orders.list(db, { from: '2022-01-01', to: '2022-01-01' }).map(function (o) { return o.id; }), [2, 3]);
});

test('date range filters include late start/end timestamps and exclude dates outside the range', function () {
  var db = { orders: [
    { id: 1, date: '15/03/2022 23:59' }, { id: 2, date: '16/03/2022 12:00' },
    { id: 3, date: '17/03/2022 23:59' }, { id: 4, date: '18/03/2022 00:00' }
  ] };
  assert.deepEqual(orders.list(db, { from: '2022-03-15', to: '2022-03-15' }).map(function (o) { return o.id; }), [1]);
  assert.deepEqual(orders.list(db, { from: '2022-03-15', to: '2022-03-17' }).map(function (o) { return o.id; }), [3, 2, 1]);
});

test('audit repair planner repairs provable settlement concatenation and reports missing snapshots', function () {
  var fs = require('node:fs');
  var scriptPath = path.join(__dirname, '..', 'scripts', 'repair-audit-data.js');
  assert.equal(fs.existsSync(scriptPath), true, 'repair script should exist');
  var repair = require(scriptPath);
  var db = {
    customers: [{ id: 1, name: 'Meera', openingBalance: 450, totalBilled: 1982.01, totalSettled: '1200500' }],
    settlements: [{ id: 503, customerId: 1, amount: 500 }, { id: 502, customerId: 1, amount: 500 }, { id: 501, customerId: 1, amount: 700 }],
    orders: [{ id: 1002, items: [
      { id: 1, name: 'Rice', hsn: '1006', price: 640, qty: 1 },
      { id: 2, name: 'Oil', hsn: '1512', price: 190, qty: 2 }
    ], coupon: 'SAVE10', total: 963.9 }]
  };
  var plan = repair.analyze(db);
  assert.equal(plan.customerRepairs[0].status, 'repair');
  assert.equal(plan.customerRepairs[0].repairedValue, 1700);
  assert.equal(plan.orderSnapshots[0].status, 'snapshot');
  assert.equal(plan.orderSnapshots[0].matchesRecordedTotal, true);
  repair.apply(db, plan);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(repair.analyze(db).orderSnapshots.length, 0);
  assert.equal(repair.analyze(db).customerRepairs.length, 0);
  assert.equal(repair.analyze({ customers: [{ id: 2, totalSettled: '1200500' }], settlements: [], orders: [] }).customerRepairs[0].status, 'manual-review');
});
