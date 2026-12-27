var test = require('node:test');
var assert = require('node:assert').strict;
var config = require('../config');
var invoice = require('../lib/invoice');
var orders = require('../lib/orders');

// Exercise the real handler without loading Express or touching the JSON store.
function postOrder(db, body) {
  var file = require.resolve('../routes/orders');
  var load = require('node:module').createRequire(file);
  var handler;
  var router = {
    get: function () {},
    post: function (path, fn) { if (path === '/orders') handler = fn; }
  };
  var res = {
    status: function (code) { this.code = code; return this; },
    json: function (data) { this.body = data; }
  };
  require('node:vm').runInNewContext(require('node:fs').readFileSync(file, 'utf8'), {
    module: {},
    require: function (name) {
      if (name === 'express') return { Router: function () { return router; } };
      if (name === '../lib/store') return {
        read: function () { return db; },
        appendAudit: function () { db.audited = true; },
        write: function () { db.written = true; }
      };
      return load(name);
    }
  });
  handler({ body: body }, res);
  return res;
}

function shop() {
  return {
    orders: [], nextOrderId: 1009,
    products: [
      { id: 1, name: 'Oil', hsn: '1508', price: 1120, stock: 4, reserved: 1 },
      { id: 2, name: 'Butter', hsn: '0405', price: 260, stock: 2 }
    ],
    customers: [{ id: 1, name: 'Meera', balance: 0, totalBilled: 0 }]
  };
}

test('Creation rejects cancelled and unknown statuses before any side effects', function () {
  ['cancelled', 'invalid'].forEach(function (status) {
    var db = shop();
    var res = postOrder(db, {
      status: status, items: [{ id: 1, qty: 1 }], paymentMode: 'khata', customerId: 1
    });
    assert.equal(res.code, 400);
    assert.deepEqual(db, shop());
  });
});

test('New invoices retain checkout figures after coupon and GST changes', function () {
  var db = shop();
  var res = postOrder(db, {
    status: 'pending', coupon: 'SAVE10', items: [{ id: 1, qty: 2 }, { id: 2, qty: 1 }]
  });
  assert.equal(res.code, 201);
  var order = JSON.parse(JSON.stringify(db.orders[0]));
  var original = invoice.computeInvoiceFigures(order);
  assert.equal(original.discount, 150);
  assert.deepEqual(original.rows.map(function (r) { return r.gstPercent; }), [5, 12]);
  var html = invoice.render(order);
  var active = config.coupons.SAVE10.active;
  var rate = config.tax.hsnSlabs['1508'];
  try {
    config.coupons.SAVE10.active = false;
    config.tax.hsnSlabs['1508'] = 18;
    assert.deepEqual(invoice.computeInvoiceFigures(order), original);
    assert.equal(invoice.render(order), html);
  } finally {
    config.coupons.SAVE10.active = active;
    config.tax.hsnSlabs['1508'] = rate;
  }
});

test('Legacy invoice #1004 keeps its billed discount after SAVE10 expires', function () {
  var order = {
    id: 1004, coupon: 'SAVE10', items: [{ name: 'Oil', hsn: '1508', price: 1120, qty: 2 }],
    subtotal: 2240, discount: 150, tax: 104.50, total: 2194.50
  };
  var active = config.coupons.SAVE10.active;
  try {
    config.coupons.SAVE10.active = false;
    var figures = invoice.computeInvoiceFigures(order);
    assert.equal(figures.discount, 150);
    assert.equal(figures.total, 2194.50);
    assert.equal(figures.rows[0].lineTax, 104.50);
    assert.equal(figures.cgst, 52.25);
    assert.equal(figures.sgst, 52.25);
  } finally {
    config.coupons.SAVE10.active = active;
  }
});

test('Legacy line GST stays fixed even when new rates produce the same tax total', function () {
  var order = {
    id: 100, items: [{ hsn: '1508', price: 100, qty: 1 }, { hsn: '0405', price: 100, qty: 1 }],
    subtotal: 200, discount: 0, tax: 17, total: 217
  };
  var slabs = config.tax.hsnSlabs;
  try {
    config.tax.hsnSlabs = { '1508': 12, '0405': 5 };
    var rows = invoice.computeInvoiceFigures(order).rows;
    assert.deepEqual(rows.map(function (r) { return r.lineTax; }), [5, 12]);
  } finally {
    config.tax.hsnSlabs = slabs;
  }
});

test('Legacy orders keep saved GST when line taxes cannot be reconstructed', function () {
  var order = {
    id: 100, items: [{ hsn: '1508', price: 100, qty: 1 }, { hsn: '0405', price: 100, qty: 1 }],
    subtotal: 200, discount: 0, tax: 23, total: 223
  };
  var figures = invoice.computeInvoiceFigures(order);
  assert.equal(figures.tax, 23);
  assert.equal(figures.total, 223);
  assert.equal(figures.cgst, 11.50);
  assert.equal(figures.rows[0].lineTax, null);
  assert.match(invoice.render(order), /Line GST breakdown unavailable/);
});

test('History sorts by date first, then descending order ID within each day', function () {
  var db = { orders: [
    { id: 1009, date: '15/03/2022' }, { id: 1010, date: '15/03/2022' },
    { id: 1011, date: '14/03/2022' }, { id: 1012, date: '15/03/2022' }
  ] };
  assert.deepEqual(orders.list(db).map(function (o) { return o.id; }), [1012, 1010, 1009, 1011]);
});
