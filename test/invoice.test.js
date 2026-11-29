var test = require('node:test');
var assert = require('node:assert').strict;
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

test('invoice matches checkout for mixed HSN rates and a capped coupon', function () {
  var order = {
    coupon: 'SAVE10',
    items: [
      { name: 'Groundnut oil', price: 1120, qty: 2, hsn: '1508' },
      { name: 'Ghee', price: 450, qty: 1, hsn: '0405' }
    ]
  };

  var expected = {
    subtotal: 2690, discount: 150, tax: 156.74, cgst: 78.37, sgst: 78.37, total: 2696.74
  };
  assertFigures(order, {
    ...expected,
    rows: [
      { gstPercent: 5, lineTax: 105.75 },
      { gstPercent: 12, lineTax: 50.99 }
    ]
  }, expected);

  var html = invoice.render({ ...order, ...expected });
  assert.match(html, /CGST \+ SGST \(Total GST\)<\/td><td class="r">₹156\.74<\/td>/);
  assert.match(html, /Invoice Total<\/td><td class="r">₹2696\.74<\/td>/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});

function assertFigures(order, expectedInvoice, expectedPricing) {
  var printed = invoice.computeInvoiceFigures(order);
  var billed = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual({
    subtotal: printed.subtotal,
    discount: printed.discount,
    tax: printed.tax,
    cgst: printed.cgst,
    sgst: printed.sgst,
    total: printed.total,
    rows: printed.rows.map(function (row) {
      return { gstPercent: row.gstPercent, lineTax: row.lineTax };
    })
  }, expectedInvoice);

  assert.deepEqual({
    subtotal: billed.subtotal,
    discount: billed.discount,
    tax: billed.tax,
    cgst: billed.cgst,
    sgst: billed.sgst,
    total: billed.total
  }, expectedPricing);
}

// The numbered cases are in-memory scenarios inspired by ledger orders, not copies of them.
test('CURRENT BEHAVIOUR: #1001-inspired invoice uses 5% and 12% HSN rates without gstRate', function () {
  var order = {
    id: 1001,
    coupon: '',
    // Checkout lines carry HSN and omit the optional gstRate override.
    items: [
      { name: 'Toor dal', price: 165, qty: 2, hsn: '0713' },
      { name: 'Ghee', price: 280, qty: 1, hsn: '0405' }
    ]
  };

  assertFigures(order, {
    subtotal: 610, discount: 0, tax: 50.10, cgst: 25.05, sgst: 25.05, total: 660.10,
    rows: [
      { gstPercent: 5, lineTax: 16.50 },
      { gstPercent: 12, lineTax: 33.60 }
    ]
  }, {
    subtotal: 610, discount: 0, tax: 50.10, cgst: 25.05, sgst: 25.05, total: 660.10
  });
});

test('CURRENT BEHAVIOUR: #1002 invoice calculates SAVE10 before GST', function () {
  var order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { name: 'Sunflower oil', price: 190, qty: 2, hsn: '1512' }
    ]
  };

  assertFigures(order, {
    subtotal: 1020, discount: 102, tax: 45.90, cgst: 22.95, sgst: 22.95, total: 963.90,
    rows: [
      { gstPercent: 5, lineTax: 28.80 },
      { gstPercent: 5, lineTax: 17.10 }
    ]
  }, {
    subtotal: 1020, discount: 102, tax: 45.90, cgst: 22.95, sgst: 22.95, total: 963.90
  });
});

test('CURRENT BEHAVIOUR: #1004 invoice applies the SAVE10 cap on a 2240 subtotal', function () {
  var order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Groundnut oil', price: 1120, qty: 2, hsn: '1508' }
    ]
  };

  assertFigures(order, {
    subtotal: 2240, discount: 150, tax: 104.50, cgst: 52.25, sgst: 52.25, total: 2194.50,
    rows: [{ gstPercent: 5, lineTax: 104.50 }]
  }, {
    subtotal: 2240, discount: 150, tax: 104.50, cgst: 52.25, sgst: 52.25, total: 2194.50
  });
});

test('CURRENT BEHAVIOUR: #1008 invoice matches pricing for 18% items without a coupon', function () {
  var order = {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Coffee', price: 310, qty: 1, hsn: '0901' },
      { name: 'Tea', price: 140, qty: 2, hsn: '0902' }
    ]
  };

  assertFigures(order, {
    subtotal: 590, discount: 0, tax: 106.20, cgst: 53.10, sgst: 53.10, total: 696.20,
    rows: [
      { gstPercent: 18, lineTax: 55.80 },
      { gstPercent: 18, lineTax: 50.40 }
    ]
  }, {
    subtotal: 590, discount: 0, tax: 106.20, cgst: 53.10, sgst: 53.10, total: 696.20
  });
});
