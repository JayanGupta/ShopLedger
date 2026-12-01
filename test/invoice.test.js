var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function summarize(figures) {
  return {
    subtotal: figures.subtotal,
    discount: figures.discount,
    tax: figures.tax,
    cgst: figures.cgst,
    sgst: figures.sgst,
    total: figures.total
  };
}

// The mixed-rate and coupon fixtures carry HSNs without an explicit GST override.
test('CURRENT BEHAVIOUR: #1001 invoices each item at its HSN GST rate', function () {
  var order = {
    coupon: '',
    items: [
      { id: 1, name: 'Toor dal', price: 165, qty: 2, hsn: '0713' },
      { id: 2, name: 'Chilli powder', price: 140, qty: 2, hsn: '0904' }
    ]
  };
  var printed = invoice.computeInvoiceFigures(order);
  var billed = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(printed.rows.map(({ gstPercent, lineTax }) => ({ gstPercent, lineTax })), [
    { gstPercent: 5, lineTax: 16.50 },
    { gstPercent: 12, lineTax: 33.60 }
  ]);
  assert.deepEqual(billed.lines.map(({ gstPercent, tax }) => ({ gstPercent, tax })), [
    { gstPercent: 5, tax: 16.50 },
    { gstPercent: 12, tax: 33.60 }
  ]);
  assert.deepEqual(summarize(printed), {
    subtotal: 610, discount: 0, tax: 50.10, cgst: 25.05, sgst: 25.05, total: 660.10
  });
  assert.deepEqual(summarize(billed), {
    subtotal: 610, discount: 0, tax: 50.10, cgst: 25.05, sgst: 25.05, total: 660.10
  });
});

test('CURRENT BEHAVIOUR: #1002 applies SAVE10 before calculating invoice GST', function () {
  var order = {
    coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Basmati rice', price: 640, qty: 1, hsn: '1006' },
      { id: 4, name: 'Sunflower oil', price: 190, qty: 2, hsn: '1512' }
    ]
  };
  var printed = invoice.computeInvoiceFigures(order);
  var billed = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(printed.rows.map(({ gstPercent, lineTax }) => ({ gstPercent, lineTax })), [
    { gstPercent: 5, lineTax: 28.80 },
    { gstPercent: 5, lineTax: 17.10 }
  ]);
  assert.deepEqual(summarize(printed), {
    subtotal: 1020, discount: 102, tax: 45.90, cgst: 22.95, sgst: 22.95, total: 963.90
  });
  assert.deepEqual(summarize(billed), {
    subtotal: 1020, discount: 102, tax: 45.90, cgst: 22.95, sgst: 22.95, total: 963.90
  });
});

test('CURRENT BEHAVIOUR: #1004 applies the ₹150 SAVE10 cap on the invoice', function () {
  var order = {
    coupon: 'SAVE10',
    items: [{ id: 1, name: 'Packaged tea', price: 140, qty: 16, hsn: '0902' }]
  };
  var printed = invoice.computeInvoiceFigures(order);
  var billed = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(summarize(printed), {
    subtotal: 2240, discount: 150, tax: 376.20, cgst: 188.10, sgst: 188.10, total: 2466.20
  });
  assert.deepEqual(summarize(billed), {
    subtotal: 2240, discount: 150, tax: 376.20, cgst: 188.10, sgst: 188.10, total: 2466.20
  });
});

test('CURRENT BEHAVIOUR: #1008 matches checkout for 18% items without a coupon', function () {
  var order = {
    coupon: '',
    items: [
      { id: 1, name: 'Packaged tea', price: 140, qty: 1, hsn: '0902' },
      { id: 2, name: 'Coffee blend', price: 99.50, qty: 1, hsn: '0901', gstRate: 18 }
    ]
  };
  var printed = invoice.computeInvoiceFigures(order);
  var billed = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(printed.rows.map(({ gstPercent, lineTax }) => ({ gstPercent, lineTax })), [
    { gstPercent: 18, lineTax: 25.20 },
    { gstPercent: 18, lineTax: 17.91 }
  ]);
  assert.deepEqual(summarize(printed), {
    subtotal: 239.50, discount: 0, tax: 43.11, cgst: 21.56, sgst: 21.55, total: 282.61
  });
  assert.deepEqual(summarize(billed), summarize(printed));
});

test('invoice matches checkout for mixed HSN and capped SAVE10', function (t) {
  var app = require('../server');
  var config = require('../config');
  var store = require('../lib/store');
  var orderRouter = require('../routes/orders');
  var reportRouter = require('../routes/reports');
  var items = [
    { id: 1, name: 'Basmati rice', price: 500, qty: 2, hsn: '1006' },
    { id: 2, name: 'Ghee', price: 620, qty: 2, hsn: '0405' }
  ];
  var db = {
    products: items.map(function (item) {
      return Object.assign({ stock: 10 }, item);
    }),
    orders: [],
    nextOrderId: 1010
  };
  t.mock.method(store, 'read', function () { return db; });
  t.mock.method(store, 'write', function (savedDb) { assert.equal(savedDb, db); });

  function callRoute(router, method, path, req, expectedStatus) {
    var route = router.stack.find(function (layer) {
      return layer.route && layer.route.path === path && layer.route.methods[method];
    }).route;
    var status = 200;
    var result;
    route.stack[0].handle(req, {
      status: function (code) { status = code; return this; },
      json: function (value) { result = value; },
      send: function (value) { result = value; }
    });
    assert.equal(status, expectedStatus);
    return result;
  }

  var coupon = 'SAVE10';
  var billed = pricing.computeTotals(items, coupon);
  var printed = invoice.computeInvoiceFigures({ items: items, coupon: coupon });

  assert.deepEqual(summarize(billed), {
    subtotal: 2240, discount: 150, tax: 185.49, cgst: 92.75, sgst: 92.74, total: 2275.49
  });
  assert.deepEqual({
    totals: summarize(printed),
    lines: printed.rows.map(({ gstPercent, lineTax }) => ({ gstPercent, lineTax }))
  }, {
    totals: summarize(billed),
    lines: [
      { gstPercent: 5, lineTax: 46.65 },
      { gstPercent: 12, lineTax: 138.84 }
    ]
  });

  var body = { items: items, coupon: coupon };
  var preview = callRoute(reportRouter, 'post', '/pricing/preview', { body: body }, 200);
  var saved = callRoute(orderRouter, 'post', '/orders', { body: body }, 201);
  assert.deepEqual(summarize(preview.totals), summarize(billed));
  assert.equal(db.orders[0], saved);
  assert.equal(store.write.mock.callCount(), 1);
  ['subtotal', 'discount', 'tax', 'total'].forEach(function (key) {
    assert.equal(saved[key], billed[key], key);
  });

  var invoiceRequest = { params: { id: saved.id } };
  var html = callRoute(app._router, 'get', '/orders/:id/invoice', invoiceRequest, 200);
  assert.match(html, /Taxable Amount/);
  assert.match(html, /5%<\/td><td class="r">₹933\.04<\/td><td class="r">₹46\.65/);
  assert.match(html, /12%<\/td><td class="r">₹1156\.96<\/td><td class="r">₹138\.84/);
  assert.match(html, /Invoice Total<\/td><td class="r">₹2275\.49/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
  assert.doesNotMatch(html, /Taxable rounding adjustment/);

  // Changing coupon eligibility after checkout must leave saved invoices intact.
  var wasActive = config.coupons[coupon].active;
  config.coupons[coupon].active = false;
  try {
    assert.equal(callRoute(app._router, 'get', '/orders/:id/invoice', invoiceRequest, 200), html);
    var report = callRoute(reportRouter, 'get', '/reports/gst-reconciliation', {}, 200);
    assert.equal(report.mismatchCount, 0);
    assert.equal(report.rows[0].matched, true);
  } finally {
    config.coupons[coupon].active = wasActive;
  }

  var roundingItems = [
    { id: 3, name: 'Rice', price: 640, qty: 1, hsn: '1006', stock: 10 },
    { id: 4, name: 'Dal', price: 165, qty: 1, hsn: '0713', stock: 10 },
    { id: 5, name: 'Butter', price: 260, qty: 1, hsn: '0405', stock: 10 }
  ];
  db.products = roundingItems;
  var roundedOrder = callRoute(orderRouter, 'post', '/orders', {
    body: { items: roundingItems, coupon: 'FLAT50' }
  }, 201);
  var roundedHtml = callRoute(app._router, 'get', '/orders/:id/invoice', {
    params: { id: roundedOrder.id }
  }, 200);
  assert.equal(roundedOrder.total, 1083.09);
  assert.match(roundedHtml, /Taxable rounding adjustment: \+₹0\.01/);
  assert.match(roundedHtml, /Invoice Total<\/td><td class="r">₹1083\.09/);
});
