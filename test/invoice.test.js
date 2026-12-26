var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

// Stored order lines carry HSN but may omit gstRate.
function item(id, price, qty, hsn, gstRate) {
  return { id: id, name: 'Item ' + id, price: price, qty: qty, hsn: hsn, gstRate: gstRate };
}

function figures(result) {
  return {
    subtotal: result.subtotal, discount: result.discount, tax: result.tax,
    cgst: result.cgst, sgst: result.sgst, total: result.total
  };
}

var cases = [
  {
    name: '#1001 uses 5% and 12% HSNs',
    items: [item(1, 600, 1, '1006'), item(2, 400, 1, '0405')], coupon: '',
    checkout: { subtotal: 1000, discount: 0, tax: 78, cgst: 39, sgst: 39, total: 1078 },
    printed: { subtotal: 1000, discount: 0, tax: 78, cgst: 39, sgst: 39, total: 1078 },
    rates: [5, 12]
  },
  {
    name: '#1002 applies SAVE10 before GST',
    items: [item(3, 1020, 1, '1006')], coupon: 'SAVE10',
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 },
    printed: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 },
    rates: [5]
  },
  {
    name: '#1004 caps SAVE10 at ₹150',
    items: [item(4, 2240, 1, '1006')], coupon: 'SAVE10',
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
    printed: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
    rates: [5]
  },
  {
    name: '#1008 matches checkout for 18% items without a coupon',
    items: [item(5, 500, 2, '0902')], coupon: '',
    checkout: { subtotal: 1000, discount: 0, tax: 180, cgst: 90, sgst: 90, total: 1180 },
    printed: { subtotal: 1000, discount: 0, tax: 180, cgst: 90, sgst: 90, total: 1180 },
    rates: [18]
  }
];

cases.forEach(function (example) {
  test('CURRENT BEHAVIOUR: ' + example.name, function () {
    var checkout = pricing.computeTotals(example.items, example.coupon);
    var printed = invoice.computeInvoiceFigures({ items: example.items, coupon: example.coupon });
    assert.deepEqual(figures(checkout), example.checkout);
    assert.deepEqual(figures(printed), example.printed);
    assert.deepEqual(printed.rows.map(function (row) { return row.gstPercent; }), example.rates);
  });
});

test('Invoice figures match checkout for all ticket examples', function () {
  cases.forEach(function (example) {
    var checkout = pricing.computeTotals(example.items, example.coupon);
    var printed = invoice.computeInvoiceFigures({ items: example.items, coupon: example.coupon });
    assert.deepEqual(figures(printed), figures(checkout), example.name);
    assert.deepEqual(printed.rows.map(function (row) {
      return [row.gstPercent, row.lineTax];
    }), checkout.lines.map(function (line) {
      return [line.gstPercent, line.tax];
    }), example.name);
  });
});
