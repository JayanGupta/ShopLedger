var test = require('node:test');
var assert = require('node:assert').strict;
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function assertFigures(order, expectedInvoice, expectedCheckout) {
  var { rows, ...invoiceTotals } = invoice.computeInvoiceFigures(order);
  var { lines, ...checkoutTotals } = pricing.computeTotals(order.items, order.coupon);

  assert.deepStrictEqual({
    ...invoiceTotals,
    lines: rows.map(function (row) {
      return { gstPercent: row.gstPercent, tax: row.lineTax };
    })
  }, expectedInvoice, 'invoice figures');

  assert.deepStrictEqual({
    ...checkoutTotals,
    lines: lines.map(function (line) {
      return { gstPercent: line.gstPercent, tax: line.tax };
    })
  }, expectedCheckout, 'checkout figures');
}

test('CURRENT BEHAVIOUR: #1001-style invoice uses the 5% and 12% HSN slabs', function () {
  // Leave gstRate absent to model the saved order lines used by the invoice.
  var order = {
    coupon: '',
    items: [
      { name: 'Split dal', price: 165, qty: 2, hsn: '0713' },
      { name: 'Ghee', price: 140, qty: 2, hsn: '0405' }
    ]
  };

  assertFigures(order, {
    subtotal: 610,
    discount: 0,
    tax: 50.10,
    cgst: 25.05,
    sgst: 25.05,
    total: 660.10,
    lines: [{ gstPercent: 5, tax: 16.50 }, { gstPercent: 12, tax: 33.60 }]
  }, {
    subtotal: 610,
    discount: 0,
    taxable: 610,
    tax: 50.10,
    cgst: 25.05,
    sgst: 25.05,
    total: 660.10,
    lines: [{ gstPercent: 5, tax: 16.50 }, { gstPercent: 12, tax: 33.60 }]
  });
});

test('CURRENT BEHAVIOUR: #1002-style invoice applies SAVE10 before GST', function () {
  var order = {
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { name: 'Sunflower oil', price: 190, qty: 2, hsn: '1512' }
    ]
  };

  assertFigures(order, {
    subtotal: 1020,
    discount: 102,
    tax: 45.90,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.90,
    lines: [{ gstPercent: 5, tax: 28.80 }, { gstPercent: 5, tax: 17.10 }]
  }, {
    subtotal: 1020,
    discount: 102,
    taxable: 918,
    tax: 45.90,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.90,
    lines: [{ gstPercent: 5, tax: 28.80 }, { gstPercent: 5, tax: 17.10 }]
  });
});

test('CURRENT BEHAVIOUR: #1004-style invoice applies the ₹150 SAVE10 cap', function () {
  var order = {
    coupon: 'SAVE10',
    items: [{ name: 'Groundnut oil', price: 1120, qty: 2, hsn: '1508' }]
  };

  assertFigures(order, {
    subtotal: 2240,
    discount: 150,
    tax: 104.50,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.50,
    lines: [{ gstPercent: 5, tax: 104.50 }]
  }, {
    subtotal: 2240,
    discount: 150,
    taxable: 2090,
    tax: 104.50,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.50,
    lines: [{ gstPercent: 5, tax: 104.50 }]
  });
});

test('CURRENT BEHAVIOUR: #1008-style invoice matches checkout at 18% without a coupon', function () {
  var order = {
    coupon: '',
    items: [
      { name: 'Packaged tea', price: 140, qty: 1, hsn: '0902', gstRate: 18 },
      { name: 'Syrup', price: 180, qty: 2, hsn: '2106' }
    ]
  };

  assertFigures(order, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590,
    lines: [{ gstPercent: 18, tax: 25.20 }, { gstPercent: 18, tax: 64.80 }]
  }, {
    subtotal: 500,
    discount: 0,
    taxable: 500,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590,
    lines: [{ gstPercent: 18, tax: 25.20 }, { gstPercent: 18, tax: 64.80 }]
  });
});

test('invoice GST and total match checkout for mixed HSN slabs with capped SAVE10', function () {
  var order = {
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 600, qty: 2, hsn: '1006' },
      { name: 'Ghee', price: 520, qty: 2, hsn: '0405' }
    ]
  };
  var billed = pricing.computeTotals(order.items, order.coupon);
  order.subtotal = billed.subtotal;
  order.discount = billed.discount;
  order.tax = billed.tax;
  order.total = billed.total;

  var figures = invoice.computeInvoiceFigures(order);
  assert.deepStrictEqual({
    subtotal: figures.subtotal,
    discount: figures.discount,
    tax: figures.tax,
    cgst: figures.cgst,
    sgst: figures.sgst,
    total: figures.total,
    lines: figures.rows.map(function (row) {
      return { gstPercent: row.gstPercent, tax: row.lineTax };
    })
  }, {
    subtotal: 2240,
    discount: 150,
    tax: 172.42,
    cgst: 86.21,
    sgst: 86.21,
    total: 2262.42,
    lines: [{ gstPercent: 5, tax: 55.98 }, { gstPercent: 12, tax: 116.44 }]
  });
  assert.equal(figures.total, billed.total);
});
