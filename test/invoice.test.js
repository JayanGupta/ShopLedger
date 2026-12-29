var assert = require('node:assert/strict');
var fs = require('node:fs');
var path = require('node:path');
var test = require('node:test');

var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

test('invoice matches pricing across 5%, 12%, and 18% HSN slabs with SAVE10', function () {
  var items = [
    { id: 1, name: 'Rice', sku: 'RICE', hsn: '1006', price: 200, qty: 1 },
    { id: 2, name: 'Ghee', sku: 'GHEE', hsn: '0405', price: 300, qty: 1 },
    { id: 3, name: 'Tea', sku: 'TEA', hsn: '0902', price: 500, qty: 1 }
  ];
  var totals = pricing.computeTotals(items, 'SAVE10');
  var figures = invoice.computeInvoiceFigures({
    items: items,
    coupon: 'SAVE10'
  });

  assert.deepEqual(totals.lines.map(function (line) {
    return line.gstPercent;
  }), [5, 12, 18]);
  assert.equal(totals.subtotal, 1000);
  assert.equal(totals.discount, 100);
  assert.equal(totals.taxable, 900);
  assert.equal(totals.tax, 122.4);
  assert.equal(totals.cgst, 61.2);
  assert.equal(totals.sgst, 61.2);
  assert.equal(totals.total, 1022.4);

  assert.equal(figures.subtotal, totals.subtotal);
  assert.equal(figures.discount, totals.discount);
  assert.equal(figures.taxable, totals.taxable);
  assert.equal(figures.tax, totals.tax);
  assert.equal(figures.cgst, totals.cgst);
  assert.equal(figures.sgst, totals.sgst);
  assert.equal(figures.total, totals.total);
  assert.deepEqual(figures.rows.map(function (row) {
    return row.gstPercent;
  }), [5, 12, 18]);
  assert.deepEqual(figures.rows.map(function (row) {
    return row.discount;
  }), [20, 30, 50]);
});

test('SAVE10 maximum discount cap is reflected in invoice taxable value and total', function () {
  var items = [
    { id: 4, name: 'Coffee', sku: 'COFFEE', hsn: '0901', price: 3000, qty: 1 }
  ];
  var totals = pricing.computeTotals(items, 'SAVE10');
  var figures = invoice.computeInvoiceFigures({
    items: items,
    coupon: 'SAVE10'
  });

  assert.equal(totals.subtotal, 3000);
  assert.equal(totals.discount, 150);
  assert.equal(totals.taxable, 2850);
  assert.equal(totals.tax, 513);
  assert.equal(totals.cgst, 256.5);
  assert.equal(totals.sgst, 256.5);
  assert.equal(totals.total, 3363);
  assert.equal(figures.discount, 150);
  assert.equal(figures.tax, 513);
  assert.equal(figures.total, 3363);
});

test('all stored orders match pricing and invoice totals, including GST split', function () {
  var dbPath = path.join(__dirname, '..', 'data', 'db.json');
  var db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));

  assert.equal(db.orders.length, 8);

  db.orders.forEach(function (order) {
    var totals = pricing.computeTotals(order.items || [], order.coupon);
    var figures = invoice.computeInvoiceFigures(order);
    var label = 'order #' + order.id;

    assert.equal(totals.subtotal, Number(order.subtotal), label + ' subtotal');
    assert.equal(totals.discount, Number(order.discount), label + ' discount');
    assert.equal(totals.tax, Number(order.tax), label + ' tax');
    assert.equal(totals.total, Number(order.total), label + ' total');
    assert.equal(figures.subtotal, totals.subtotal, label + ' invoice subtotal');
    assert.equal(figures.discount, totals.discount, label + ' invoice discount');
    assert.equal(figures.tax, totals.tax, label + ' invoice tax');
    assert.equal(figures.cgst + figures.sgst, figures.tax, label + ' CGST + SGST');
    assert.equal(figures.total, totals.total, label + ' invoice total');
  });
});

