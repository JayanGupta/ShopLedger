var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');

function item(price, hsn) {
  return { name: 'Product', price: price, qty: 1, hsn: hsn };
}

test('invoice #1001 uses 18% for tea and 5% for dal', function () {
  var order = { id: 1001, total: 676.9, items: [
    { name: 'Tea', price: 140, qty: 2, hsn: '0902' },
    { name: 'Dal', price: 165, qty: 2, hsn: '0713' }
  ] };
  var f = invoice.computeInvoiceFigures(order);
  assert.equal(f.tax, 66.9);
  assert.deepEqual(f.rows.map(function (r) {
    return [r.gstPercent, r.lineTax];
  }), [[18, 50.4], [5, 16.5]]);
  assert.equal(f.total, order.total);
  assert.doesNotMatch(invoice.render(order), /Accountant Reconciliation Notice/);
});

test('SAVE10 discounts the subtotal even when the final total already matches', function () {
  var f = invoice.computeInvoiceFigures({ items: [item(1000, '0902')], coupon: 'SAVE10' });
  assert.equal(f.discount, 100);
  assert.equal(f.tax, 162);
  assert.equal(f.total, 1062);
});

test('FLAT50 reduces taxable amounts proportionally across rates', function () {
  var f = invoice.computeInvoiceFigures({
    items: [item(260, '0405'), item(140, '0902')], coupon: 'FLAT50'
  });
  assert.equal(f.tax, 49.35);
  assert.deepEqual([f.discount, f.cgst, f.sgst, f.total], [50, 24.68, 24.67, 399.35]);
  assert.deepEqual(f.rows.map(function (r) {
    return [r.line, r.lineTax];
  }), [[260, 27.3], [140, 22.05]]);
});

test('SAVE10 caps the discount at 150 before GST', function () {
  var f = invoice.computeInvoiceFigures({ items: [item(2000, '0902')], coupon: 'SAVE10' });
  assert.equal(f.discount, 150);
  assert.equal(f.tax, 333);
  assert.equal(f.total, 2183);
});

test('GST rounds each 18% line to paise before summing', function () {
  var f = invoice.computeInvoiceFigures({ items: [item(10.03, '0902'), item(10.03, '0901')] });
  assert.equal(f.tax, 3.62);
  assert.equal(f.total, 23.68);
  assert.equal(f.rows[0].lineTax, 1.81);
  assert.equal(f.rows[1].lineTax, 1.81);
});
