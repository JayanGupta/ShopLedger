var test = require('node:test');
var assert = require('node:assert/strict');
var config = require('../config');
var store = require('../lib/store');
var app = require('../server');

var seed = {
  nextOrderId: 1009,
  nextSettlementId: 501,
  products: [{ id: 1, name: 'Rice', price: 100, hsn: '1006', stock: 4, reserved: 3 }],
  customers: [{ id: 1, name: 'Khata customer', creditLimit: 5000,
    openingBalance: 450, totalBilled: 1982.01, totalSettled: 1200, balance: 1232.01 }],
  orders: [],
  settlements: [],
  auditLog: []
};

var db;
var writes;
var server;
var base;
var read = store.read;
var write = store.write;

test.before(async function () {
  store.read = function () { return structuredClone(db); };
  store.write = function (updated) {
    db = JSON.parse(JSON.stringify(updated));
    writes++;
  };
  await new Promise(function (resolve, reject) {
    server = app.listen(0, '127.0.0.1', resolve);
    server.on('error', reject);
  });
  base = 'http://127.0.0.1:' + server.address().port;
});

test.beforeEach(function () {
  db = structuredClone(seed);
  writes = 0;
});

test.after(async function () {
  try {
    await new Promise(function (resolve, reject) {
      server.close(function (error) {
        if (error) reject(error);
        else resolve();
      });
    });
  } finally {
    store.read = read;
    store.write = write;
  }
});

function post(path, payload) {
  return fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

test('#1 reprints the billed GST and discount after configuration changes', async function () {
  db.products[0].stock = 40;
  var response = await post('/api/orders', {
    items: [{ id: 1, qty: 16 }], coupon: 'SAVE10'
  });
  assert.equal(response.status, 201);
  var order = await response.json();
  assert.equal(order.discount, 150);
  assert.equal(order.tax, 72.5);
  assert.equal(order.total, 1522.5);

  var oldRate = config.tax.hsnSlabs['1006'];
  var oldCap = config.coupons.SAVE10.maxDiscount;
  config.tax.hsnSlabs['1006'] = 12;
  config.coupons.SAVE10.maxDiscount = 25;
  try {
    response = await fetch(base + '/orders/' + order.id + '/invoice');
    assert.equal(response.status, 200);
    var html = await response.text();
    assert.match(html, /<td class="r">5%<\/td><td class="r">₹72\.50<\/td>/);
    assert.match(html, /Coupon Discount \(SAVE10\)<\/td><td[^>]+>-₹150\.00<\/td>/);
    assert.match(html, /Invoice Total<\/td><td class="r">₹1522\.50<\/td>/);
    assert.doesNotMatch(html, /Accountant Reconciliation Notice/);

    response = await fetch(base + '/api/reports/gst-reconciliation');
    assert.equal(response.status, 200);
    var report = await response.json();
    assert.equal(report.totalChecked, 1);
    assert.equal(report.mismatchCount, 0);

    response = await post('/api/orders', { items: [{ id: 1, qty: 16 }], coupon: 'SAVE10' });
    assert.equal(response.status, 201);
    var newOrder = await response.json();
    assert.equal(newOrder.discount, 25);
    assert.equal(newOrder.tax, 189);
    assert.equal(newOrder.total, 1764);
  } finally {
    config.tax.hsnSlabs['1006'] = oldRate;
    config.coupons.SAVE10.maxDiscount = oldCap;
  }
});

test('#2 sells the exact sellable stock and restores it once on cancellation', async function () {
  var response = await post('/api/orders', {
    items: [{ id: 1, qty: 1 }], status: 'pending', paymentMode: 'khata', customerId: 1
  });
  assert.equal(response.status, 201);
  var order = await response.json();
  assert.equal(order.status, 'pending');
  assert.equal(db.products[0].stock, 3);
  assert.equal(db.products[0].reserved, 3);
  assert.equal(db.customers[0].balance, 1337.01);

  response = await post('/api/orders/' + order.id + '/cancel', {});
  assert.equal(response.status, 200);
  assert.equal((await response.json()).status, 'cancelled');
  assert.deepEqual(db.products, seed.products);
  assert.deepEqual(db.customers, seed.customers);

  response = await post('/api/orders/' + order.id + '/cancel', {});
  assert.equal(response.status, 400);
  assert.equal(writes, 2);
  assert.deepEqual(db.products, seed.products);
  assert.deepEqual(db.customers, seed.customers);
});

test('#2 checks the combined quantity on repeated lines of the same product', async function () {
  db.products[0].stock = 6;
  var before = structuredClone(db);
  var response = await post('/api/orders', { items: [{ id: 1, qty: 2 }, { id: '1', qty: 2 }] });
  assert.equal(response.status, 409);
  assert.equal(writes, 0);
  assert.deepEqual(db, before);
});

test('#3 sorts orders chronologically and includes both ends of a date range', async function () {
  db.orders = [
    { id: 1001, date: '28/12/2021' },
    { id: 1002, date: '01/01/2022' },
    { id: 1004, date: '30/01/2022' },
    { id: 1005, date: '31/01/2022' },
    { id: 1007, date: '04/03/2022' },
    { id: 1008, date: '15/03/2022' }
  ];

  var response = await fetch(base + '/api/orders');
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).map(function (order) { return order.id; }),
    [1008, 1007, 1005, 1004, 1002, 1001]);

  response = await fetch(base + '/api/orders?from=2022-01-01&to=2022-01-31');
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).map(function (order) { return order.id; }),
    [1005, 1004, 1002]);
});

test('#3 adds a browser-submitted Khata settlement as money', async function () {
  var response = await post('/api/customers/1/settle', { amount: '500' });
  assert.equal(response.status, 201);
  var result = await response.json();
  assert.equal(result.settlement.amount, 500);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(writes, 1);
});

test('#3 rejects invalid settlements without writing to the ledger', async function () {
  for (var amount of ['invalid', '0', '-5', 'Infinity', true, [500]]) {
    var response = await post('/api/customers/1/settle', { amount: amount });
    assert.equal(response.status, 400, JSON.stringify(amount));
  }
  assert.equal(writes, 0);
  assert.deepEqual(db, seed);
});

test('#486 rejects invalid quantities without writing an order, stock or Khata', async function () {
  db.products[0].stock = 7;
  var before = structuredClone(db);
  for (var qty of [0, -1, 1.5, '1.5', 'invalid', '2items', null, true, {}, 9007199254740992]) {
    var response = await post('/api/orders', {
      items: [{ id: 1, qty: qty }], customerId: 1, paymentMode: 'khata'
    });
    assert.equal(response.status, 400, JSON.stringify(qty));
  }
  assert.equal(writes, 0);
  assert.deepEqual(db, before);
});

test('#486 deducts exactly the requested whole quantity and defaults to completed', async function () {
  db.products[0].stock = 7;
  var response = await post('/api/orders', { items: [{ id: 1, qty: '2' }] });
  assert.equal(response.status, 201);
  var order = await response.json();
  assert.equal(order.items[0].qty, 2);
  assert.equal(order.status, 'completed');
  assert.equal(db.products[0].stock, 5);
  assert.equal(db.products[0].reserved, 3);
});

test('#757 rejects cancelled and unknown initial statuses before any writes', async function () {
  db.products[0].stock = 5;
  var before = structuredClone(db);
  for (var status of ['cancelled', 'unknown', '', null]) {
    var response = await post('/api/orders', {
      items: [{ id: 1, qty: 1 }], customerId: 1, paymentMode: 'khata', status: status
    });
    assert.equal(response.status, 400, JSON.stringify(status));
  }
  assert.equal(writes, 0);
  assert.deepEqual(db, before);

  var response = await post('/api/orders', { items: [{ id: 1, qty: 1 }], status: 'completed' });
  assert.equal(response.status, 201);
  assert.equal((await response.json()).status, 'completed');
});
