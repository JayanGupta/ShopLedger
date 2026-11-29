'use strict';

var assert = require('node:assert/strict');
var fs = require('node:fs');
var path = require('node:path');
var test = require('node:test');
var vm = require('node:vm');
var config = require('../config');
var pricing = require('../lib/pricing');
var invoice = require('../lib/invoice');

test('Khata Total Settled uses the rupee formatter with two decimal places', function () {
  var app = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'app.js'), 'utf8');
  assert.match(app, /'<td class="r">' \+ fmtMoney\(c\.totalSettled\) \+ '<\/td>'/);
  var formatter = app.match(/function fmtMoney\(n\) \{[\s\S]*?\n\}/);
  assert.ok(formatter, 'fmtMoney exists');
  assert.equal(vm.runInNewContext('(' + formatter[0] + ')(1300)'), '₹1300.00');
});

test('invoice totals and GST stay aligned for custom coupons, mixed HSN rates, and paise rounding', function () {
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
      var saved = invoice.computeInvoiceFigures({ items: items, coupon: coupon, total: totals.total, billingBreakdown: totals });
      var legacy = invoice.computeInvoiceFigures({ items: items, coupon: coupon, total: totals.total });
      ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].forEach(function (key) {
        assert.equal(saved[key], totals[key], coupon + ' saved ' + key);
        assert.equal(legacy[key], totals[key], coupon + ' legacy ' + key);
      });
      assert.deepEqual(totals.lines.map(function (line) { return line.gstPercent; }), [5, 12, 18]);
      assert.equal(totals.cgst + totals.sgst, totals.tax);
    });
    var rounded = pricing.computeTotals(items, 'WELCOME');
    assert.equal(rounded.discount, 100);
    assert.equal(rounded.lines.reduce(function (sum, line) { return sum + line.discount; }, 0), 99.99,
      'line rounded discount allocation may differ by one paisa from cart discount');
  } finally {
    if (original === undefined) delete config.coupons.CUSTOMX;
    else config.coupons.CUSTOMX = original;
  }
});
