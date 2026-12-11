var assert = require('node:assert/strict');
var fs = require('node:fs');
var path = require('node:path');
var test = require('node:test');
var invoice = require('../lib/invoice');
var reports = require('../lib/reports');

test('keeps invoice figure fields and the printable layout for an 18% order', function () {
  var order = {
    id: 42,
    customer: 'A & B',
    items: [{ name: 'Tea', hsn: '0902', qty: 2, price: 100 }],
    total: 236
  };

  assert.deepEqual(invoice.computeInvoiceFigures(order), {
    subtotal: 200,
    discount: 0,
    tax: 36,
    cgst: 18,
    sgst: 18,
    total: 236,
    rows: [{ name: 'Tea', sku: '-', hsn: '0902', qty: 2, price: 100, gstPercent: 18, line: 200, lineTax: 36 }]
  });

  var html = invoice.render(order);
  assert.match(html, /Tax Invoice #42/);
  assert.match(html, /A &amp; B/);
  assert.match(html, /<th class="r">GST %<\/th><th class="r">GST Amt<\/th><th class="r">Line Gross<\/th>/);
  assert.match(html, /CGST \+ SGST \(Total GST\)<\/td><td class="r">₹36\.00/);
  assert.match(html, /Invoice Total<\/td><td class="r">₹236\.00/);
  assert.match(html, /<button[^>]+>Print Invoice<\/button>/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});

test('keeps zero figures when an order has no items', function () {
  assert.deepEqual(invoice.computeInvoiceFigures({}), {
    subtotal: 0, discount: 0, tax: 0, cgst: 0, sgst: 0, total: 0, rows: []
  });
});

test('keeps the reconciliation notice when a saved total differs', function () {
  var html = invoice.render({
    id: 43,
    items: [{ name: 'Tea', hsn: '0902', qty: 1, price: 100 }],
    total: 119
  });
  assert.match(html, /Accountant Reconciliation Notice/);
});

test('uses all three HSN slabs after allocating a percentage discount', function () {
  var figures = invoice.computeInvoiceFigures({
    coupon: ' save10 ',
    items: [
      { hsn: '1006', qty: 1, price: 100 },
      { hsn: '0405', qty: 1, price: 200 },
      { hsn: '0902', qty: 1, price: 300 }
    ]
  });

  assert.deepEqual(figures.rows.map(function (row) {
    return [row.gstPercent, row.line, row.lineTax];
  }), [[5, 100, 4.5], [12, 200, 21.6], [18, 300, 48.6]]);
  assert.equal(figures.subtotal, 600);
  assert.equal(figures.discount, 60);
  assert.equal(figures.tax, 74.7);
  assert.equal(figures.cgst, 37.35);
  assert.equal(figures.sgst, 37.35);
  assert.equal(figures.total, 614.7);
});

test('caps SAVE10 at ₹150 before calculating GST', function () {
  var figures = invoice.computeInvoiceFigures({
    coupon: 'SAVE10', items: [{ hsn: '1508', qty: 1, price: 2240 }]
  });
  assert.equal(figures.discount, 150);
  assert.equal(figures.rows[0].lineTax, 104.5);
  assert.equal(figures.total, 2194.5);
});

test('applies an eligible flat coupon before calculating GST', function () {
  var figures = invoice.computeInvoiceFigures({
    coupon: 'FLAT50', items: [{ hsn: '1006', qty: 1, price: 400 }]
  });
  assert.equal(figures.discount, 50);
  assert.equal(figures.rows[0].lineTax, 17.5);
  assert.equal(figures.total, 367.5);
});

test('ignores a coupon below its minimum subtotal', function () {
  var figures = invoice.computeInvoiceFigures({
    coupon: 'SAVE10', items: [{ hsn: '0902', qty: 1, price: 400 }]
  });
  assert.equal(figures.discount, 0);
  assert.equal(figures.total, 472);
});

test('ignores an expired coupon even above its minimum subtotal', function () {
  var figures = invoice.computeInvoiceFigures({
    coupon: 'DIWALI20', items: [{ hsn: '0902', qty: 1, price: 1200 }]
  });
  assert.equal(figures.discount, 0);
  assert.equal(figures.total, 1416);
});

test('splits an odd paisa of line GST without losing it', function () {
  var figures = invoice.computeInvoiceFigures({
    items: [{ hsn: '1006', qty: 1, price: 0.2 }]
  });
  assert.equal(figures.rows[0].lineTax, 0.01);
  assert.equal(figures.tax, 0.01);
  assert.equal(figures.cgst, 0.01);
  assert.equal(figures.sgst, 0);
  assert.equal(figures.total, 0.21);
});

test('reconciles the invoice, checkout, and ledger for all eight seed orders', function () {
  var seed = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'db.json'), 'utf8'));
  var reconciliation = reports.getGstReconciliation(seed);
  assert.equal(reconciliation.totalChecked, 8);
  assert.equal(reconciliation.mismatchCount, 0);
  assert.equal(reconciliation.totalDelta, 0);

  var checkoutPricing = require('../lib/pricing');
  seed.orders.forEach(function (order) {
    var figures = invoice.computeInvoiceFigures(order);
    var checkout = checkoutPricing.computeTotals(order.items, order.coupon);
    ['subtotal', 'discount', 'tax', 'total'].forEach(function (field) {
      assert.equal(figures[field], order[field], 'Order ' + order.id + ' ledger ' + field);
      assert.equal(figures[field], checkout[field], 'Order ' + order.id + ' checkout ' + field);
    });
    assert.doesNotMatch(invoice.render(order), /Accountant Reconciliation Notice/);
  });
});
