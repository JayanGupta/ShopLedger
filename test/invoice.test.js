var test = require('node:test');
var assert = require('node:assert').strict;
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');
var orders = require('../lib/orders');
var config = require('../config');

function figures(result) {
  return {
    subtotal: result.subtotal,
    discount: result.discount,
    tax: result.tax,
    cgst: result.cgst,
    sgst: result.sgst,
    total: result.total
  };
}

// HSN-only lines model current saved orders. An explicit 18 tests the optional
// percentage-valued gstRate field alongside the fallback in the all-18% case.
var cases = [
  {
    name: '#1001 mixed HSN lines print at 5% and 12%',
    order: {
      items: [{ price: 250, qty: 2, hsn: '1006' }, { price: 200, qty: 1, hsn: '0405' }],
      coupon: ''
    },
    printed: { subtotal: 700, discount: 0, tax: 49, cgst: 24.5, sgst: 24.5, total: 749 },
    billed: { subtotal: 700, discount: 0, tax: 49, cgst: 24.5, sgst: 24.5, total: 749 },
    printedGst: [[5, 25], [12, 24]],
    billedGst: [[5, 25], [12, 24]]
  },
  {
    name: '#1002 SAVE10 reduces the taxable amount before GST',
    order: { items: [{ price: 300, qty: 2, hsn: '0902' }], coupon: 'SAVE10' },
    printed: { subtotal: 600, discount: 60, tax: 97.2, cgst: 48.6, sgst: 48.6, total: 637.2 },
    billed: { subtotal: 600, discount: 60, tax: 97.2, cgst: 48.6, sgst: 48.6, total: 637.2 },
    printedGst: [[18, 97.2]],
    billedGst: [[18, 97.2]]
  },
  {
    name: '#1004 SAVE10 prints the 150 cap on a 2240 subtotal',
    order: { items: [{ price: 560, qty: 4, hsn: '1006' }], coupon: 'SAVE10' },
    printed: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
    billed: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
    printedGst: [[5, 104.5]],
    billedGst: [[5, 104.5]]
  },
  {
    name: '#1008 all-18% order without a coupon matches checkout',
    order: {
      items: [{ price: 175, qty: 2, hsn: '0902', gstRate: 18 }, { price: 150, qty: 1, hsn: '0901' }],
      coupon: ''
    },
    printed: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    billed: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    printedGst: [[18, 63], [18, 27]],
    billedGst: [[18, 63], [18, 27]]
  }
];

cases.forEach(function (scenario) {
  test('CURRENT BEHAVIOUR: ' + scenario.name, function () {
    var order = scenario.order;
    var printed = invoice.computeInvoiceFigures(order);
    var billed = pricing.computeTotals(order.items, order.coupon);

    assert.deepEqual(figures(printed), scenario.printed, 'invoice totals and GST split');
    assert.deepEqual(figures(billed), scenario.billed, 'checkout totals and GST split');
    assert.deepEqual(printed.rows.map(function (row) {
      return [row.gstPercent, row.lineTax];
    }), scenario.printedGst, 'invoice GST by line');
    assert.deepEqual(billed.lines.map(function (line) {
      return [line.gstPercent, line.tax];
    }), scenario.billedGst, 'checkout GST by line');
  });
});

test('invoice matches checkout for mixed HSN slabs and a capped coupon', function () {
  var order = {
    items: [
      { sku: 'RICE', name: 'Rice', price: 500, qty: 4, hsn: '1006' },
      { sku: 'GHEE', name: 'Ghee', price: 500, qty: 1, hsn: '0405' }
    ],
    coupon: 'SAVE10'
  };
  var billed = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);

  assert.deepEqual(figures(billed), {
    subtotal: 2500, discount: 150, tax: 150.4, cgst: 75.2, sgst: 75.2, total: 2500.4
  });
  assert.deepEqual(figures(printed), figures(billed));
  assert.deepEqual(printed.rows, [
    { name: 'Rice', sku: 'RICE', hsn: '1006', qty: 4, price: 500, gstPercent: 5, line: 2000, lineTax: 94 },
    { name: 'Ghee', sku: 'GHEE', hsn: '0405', qty: 1, price: 500, gstPercent: 12, line: 500, lineTax: 56.4 }
  ]);
});

test('a saved order reprints its original GST and coupon figures after rules change', function () {
  var db = { nextOrderId: 1001, orders: [] };
  var items = [{ price: 560, qty: 4, hsn: '1006' }];
  var checkout = pricing.computeTotals(items, 'SAVE10');
  orders.add(db, {
    items: items,
    coupon: 'SAVE10',
    checkout: checkout,
    subtotal: checkout.subtotal,
    discount: checkout.discount,
    tax: checkout.tax,
    total: checkout.total
  });
  var saved = JSON.parse(JSON.stringify(db)).orders[0];
  var active = config.coupons.SAVE10.active;
  var gstPercent = config.tax.hsnSlabs['1006'];

  try {
    config.coupons.SAVE10.active = false;
    config.tax.hsnSlabs['1006'] = 18;
    var printed = invoice.computeInvoiceFigures(saved);

    assert.deepEqual(figures(printed), figures(checkout));
    assert.equal(printed.rows[0].gstPercent, 5);
    assert.equal(printed.rows[0].lineTax, 104.5);
  } finally {
    config.coupons.SAVE10.active = active;
    config.tax.hsnSlabs['1006'] = gstPercent;
  }
});
