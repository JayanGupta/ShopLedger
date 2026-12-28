var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function checkOrder(order, expectedInvoice, expectedPricing, expectedRows) {
  var figures = invoice.computeInvoiceFigures(order);
  var billed = pricing.computeTotals(order.items, order.coupon);

  function totals(result) {
    var { subtotal, discount, tax, cgst, sgst, total } = result;
    return { subtotal, discount, tax, cgst, sgst, total };
  }

  assert.deepEqual(totals(figures), expectedInvoice);
  assert.deepEqual(totals(billed), expectedPricing);
  assert.deepEqual(figures.rows.map(function (row) {
    return [row.gstPercent, row.lineTax];
  }), expectedRows);
}

function mixedItems() {
  return [
    { name: 'Rice', price: 100, qty: 2, hsn: '1006', gstRate: 5 },
    { name: 'Ghee', price: 400, qty: 1, hsn: '0405', gstRate: 12 }
  ];
}

test('CURRENT BEHAVIOUR: #1001 mixed GST matches pricing without a coupon', function () {
  var expected = { subtotal: 600, discount: 0, tax: 58, cgst: 29, sgst: 29, total: 658 };
  checkOrder({ id: 1001, items: mixedItems(), coupon: null },
    expected, expected, [[5, 10], [12, 48]]);
});

test('CURRENT BEHAVIOUR: #1002 SAVE10 changes the GST breakdown but totals agree', function () {
  checkOrder({ id: 1002, items: mixedItems(), coupon: 'SAVE10' },
    { subtotal: 600, discount: 65.8, tax: 58, cgst: 29, sgst: 29, total: 592.2 },
    { subtotal: 600, discount: 60, tax: 52.2, cgst: 26.1, sgst: 26.1, total: 592.2 },
    [[5, 10], [12, 48]]);
});

test('CURRENT BEHAVIOUR: #1004 invoice exceeds the SAVE10 discount cap', function () {
  var items = [{ name: 'Ghee', price: 560, qty: 4, hsn: '0405', gstRate: 12 }];
  checkOrder({ id: 1004, items: items, coupon: 'SAVE10' },
    { subtotal: 2240, discount: 250.88, tax: 268.8, cgst: 134.4, sgst: 134.4, total: 2257.92 },
    { subtotal: 2240, discount: 150, tax: 250.8, cgst: 125.4, sgst: 125.4, total: 2340.8 },
    [[12, 268.8]]);
});

test('CURRENT BEHAVIOUR: #1008 all 18% items match pricing without a coupon', function () {
  var items = [
    { name: 'Tea', price: 150, qty: 2, hsn: '0902', gstRate: 18 },
    { name: 'Coffee', price: 200, qty: 1, hsn: '0901', gstRate: 18 }
  ];
  var expected = { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 };
  checkOrder({ id: 1008, items: items, coupon: null },
    expected, expected, [[18, 54], [18, 36]]);
});
