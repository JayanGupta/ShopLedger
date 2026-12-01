var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

var cases = [
  {
    name: '#1002 applies 5% GST after the coupon',
    order: {
      coupon: 'SAVE10',
      items: [{ id: 1, name: 'Rice', hsn: '1006', price: 1020, qty: 1 }]
    },
    checkout: { subtotal: 1020, discount: 102, tax: 45.90, total: 963.90 },
    printed: { subtotal: 1020, discount: 102, tax: 45.90, total: 963.90 }
  },
  {
    name: '#1004 honors the SAVE10 cap',
    order: {
      coupon: 'SAVE10',
      items: [{ id: 2, name: 'Rice', hsn: '1006', price: 2240, qty: 1 }]
    },
    checkout: { subtotal: 2240, discount: 150, tax: 104.50, total: 2194.50 },
    printed: { subtotal: 2240, discount: 150, tax: 104.50, total: 2194.50 }
  },
  {
    name: '#1008 matches checkout on 18% items without a coupon',
    order: {
      coupon: '',
      items: [{ id: 3, name: 'Tea', hsn: '0902', price: 250, qty: 2 }]
    },
    checkout: { subtotal: 500, discount: 0, tax: 90, total: 590 },
    printed: { subtotal: 500, discount: 0, tax: 90, total: 590 }
  }
];

function totals(result) {
  return {
    subtotal: result.subtotal,
    discount: result.discount,
    tax: result.tax,
    total: result.total
  };
}

cases.forEach(function (entry) {
  test('CURRENT BEHAVIOUR: ' + entry.name, function () {
    var order = entry.order;
    assert.deepEqual(totals(pricing.computeTotals(order.items, order.coupon)), entry.checkout);
    assert.deepEqual(totals(invoice.computeInvoiceFigures(order)), entry.printed);
  });
});

test('printable invoice matches checkout for mixed GST slabs and capped SAVE10', function () {
  var order = {
    coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Rice', sku: 'RICE', hsn: '1006', price: 1200, qty: 1 },
      { id: 2, name: 'Ghee', sku: 'GHEE', hsn: '0405', price: 1040, qty: 1 }
    ]
  };
  var checkout = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);

  assert.deepEqual(totals(printed), totals(checkout));
  assert.equal(printed.discount, 150);
  assert.equal(printed.cgst, checkout.cgst);
  assert.equal(printed.sgst, checkout.sgst);
  assert.deepEqual(printed.rows.map(function (row) {
    return [row.gstPercent, row.lineTax];
  }), checkout.lines.map(function (line) {
    return [line.gstPercent, line.tax];
  }));
  assert.doesNotMatch(invoice.render(Object.assign({ id: 1 }, order, totals(checkout))),
    /Accountant Reconciliation Notice/);
});
