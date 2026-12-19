var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function checkInvoice(order, expected) {
  var billed = pricing.computeTotals(order.items, order.coupon);
  var figures = invoice.computeInvoiceFigures(order);

  Object.keys(expected).forEach(function (key) {
    assert.equal(figures[key], expected[key], key);
  });
  ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].forEach(function (key) {
    assert.equal(figures[key], billed[key], key + ' differs from checkout');
  });
  assert.equal(figures.rows.length, billed.lines.length);
  billed.lines.forEach(function (line, index) {
    var row = figures.rows[index];
    assert.equal(row.gstPercent, line.gstPercent, 'GST rate for ' + line.name);
    assert.equal(row.lineTax, line.tax, 'GST amount for ' + line.name);
    assert.equal(row.line, line.gross, 'Gross amount for ' + line.name);
  });
}

test('#1001: mixed HSN slabs resolve to 5% and 12% without a coupon', function () {
  checkInvoice({ coupon: null, items: [
    { name: 'Rice', price: 45, qty: 2, hsn: '1006', gstRate: null },
    { name: 'Ghee', price: 520, qty: 1, hsn: '0405', gstRate: null }
  ] }, { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 });
});

test('#1002: SAVE10 reduces the taxable amount before GST', function () {
  checkInvoice({ coupon: 'SAVE10', items: [
    { name: 'Rice', price: 100, qty: 6, hsn: '1006', gstRate: null },
    { name: 'Oil', price: 210, qty: 2, hsn: '1508', gstRate: null }
  ] }, { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 });
});

test('#1004: SAVE10 on ₹2,240 caps the discount at ₹150', function () {
  checkInvoice({ coupon: 'SAVE10', items: [
    { name: 'Groundnut oil', price: 280, qty: 8, hsn: '1508', gstRate: null }
  ] }, { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 });
});

test('#1008: both 18% lines retain their full value without a coupon', function () {
  checkInvoice({ coupon: null, items: [
    { name: 'Tea', price: 100, qty: 2, hsn: '0902', gstRate: 18 },
    { name: 'Coffee', price: 150, qty: 2, hsn: '0901', gstRate: null }
  ] }, { subtotal: 500, discount: 0, tax: 90, total: 590 });
});

test('A capped discount is apportioned across slabs and odd GST paise split once', function () {
  checkInvoice({ coupon: 'SAVE10', items: [
    { name: 'Rice', price: 100, qty: 8, hsn: '1006', gstRate: null },
    { name: 'Ghee', price: 180, qty: 8, hsn: '0405', gstRate: null }
  ] }, { discount: 150, tax: 198.55, cgst: 99.28, sgst: 99.27, total: 2288.55 });
});

test('A flat discount at the minimum spend reduces GST', function () {
  checkInvoice({ coupon: 'FLAT50', items: [
    { name: 'Tea', price: 150, qty: 2, hsn: '0902', gstRate: null }
  ] }, { discount: 50, tax: 45, total: 295 });
});

test('Below-minimum coupons are ignored', function () {
  checkInvoice({ coupon: 'SAVE10', items: [
    { name: 'Tea', price: 499, qty: 1, hsn: '0902', gstRate: null }
  ] }, { discount: 0, tax: 89.82, total: 588.82 });
});

test('Explicit zero and fractional rates take precedence over HSN defaults', function () {
  checkInvoice({ coupon: null, items: [
    { name: 'Exempt', price: 100, qty: 1, hsn: '0902', gstRate: 0 },
    { name: 'Reduced', price: 100, qty: 1, hsn: '0901', gstRate: 0.05 }
  ] }, { tax: 5, total: 205 });
});
