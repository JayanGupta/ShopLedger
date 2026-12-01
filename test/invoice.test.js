var test = require('node:test');
var assert = require('node:assert/strict');

var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function item(id, name, price, qty, hsn, gstRate) {
  return {
    id: id,
    name: name,
    price: price,
    qty: qty,
    hsn: hsn,
    gstRate: gstRate
  };
}

test('CURRENT BEHAVIOUR: #1001-style 5% and 12% HSN lines match checkout', function () {
  var items = [
    item(2, 'Toor Dal', 165, 2, '0713', undefined),
    item(7, 'Ghee', 260, 1, '0405', undefined)
  ];
  var printed = invoice.computeInvoiceFigures({ items: items, coupon: '' });
  var billed = pricing.computeTotals(items, '');

  assert.deepEqual(printed, {
    subtotal: 590,
    discount: 0,
    tax: 47.7,
    cgst: 23.85,
    sgst: 23.85,
    total: 637.7,
    rows: [
      { name: 'Toor Dal', sku: '-', hsn: '0713', qty: 2, price: 165, gstPercent: 5, line: 330, lineTax: 16.5 },
      { name: 'Ghee', sku: '-', hsn: '0405', qty: 1, price: 260, gstPercent: 12, line: 260, lineTax: 31.2 }
    ]
  });
  assert.equal(billed.total, 637.7);
});

test('CURRENT BEHAVIOUR: #1002-style SAVE10 invoice matches checkout', function () {
  var items = [
    item(1, 'Rice', 640, 1, '1006', undefined),
    item(4, 'Sunflower Oil', 190, 2, '1512', undefined)
  ];
  var printed = invoice.computeInvoiceFigures({ items: items, coupon: 'SAVE10' });
  var billed = pricing.computeTotals(items, 'SAVE10');

  assert.deepEqual(printed, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9,
    rows: [
      { name: 'Rice', sku: '-', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
      { name: 'Sunflower Oil', sku: '-', hsn: '1512', qty: 2, price: 190, gstPercent: 5, line: 380, lineTax: 17.1 }
    ]
  });
  assert.equal(billed.total, 963.9);
  assert.equal(billed.discount, 102);
});

test('CURRENT BEHAVIOUR: #1004-style SAVE10 invoice honors the 150 rupee coupon cap', function () {
  var items = [item(5, 'Groundnut Oil', 1120, 2, '1508', undefined)];
  var printed = invoice.computeInvoiceFigures({ items: items, coupon: 'SAVE10' });
  var billed = pricing.computeTotals(items, 'SAVE10');

  assert.deepEqual(printed, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    rows: [
      { name: 'Groundnut Oil', sku: '-', hsn: '1508', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
    ]
  });
  assert.equal(billed.total, 2194.5);
  assert.equal(billed.discount, 150);
});

test('CURRENT BEHAVIOUR: #1008-style all-18% lines print the same total as checkout', function () {
  var items = [
    item(8, 'Masala Chai', 140, 1, '0902', undefined),
    item(12, 'Syrup', 180, 2, '2106', undefined)
  ];
  var printed = invoice.computeInvoiceFigures({ items: items, coupon: '' });
  var billed = pricing.computeTotals(items, '');

  assert.deepEqual(printed, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590,
    rows: [
      { name: 'Masala Chai', sku: '-', hsn: '0902', qty: 1, price: 140, gstPercent: 18, line: 140, lineTax: 25.2 },
      { name: 'Syrup', sku: '-', hsn: '2106', qty: 2, price: 180, gstPercent: 18, line: 360, lineTax: 64.8 }
    ]
  });
  assert.equal(billed.total, 590);
});

test('invoice matches checkout GST and totals for a SAVE10 HSN-slab order', function () {
  var items = [
    item(1, 'Rice', 640, 1, '1006', undefined),
    item(4, 'Sunflower Oil', 190, 2, '1512', undefined)
  ];
  var printed = invoice.computeInvoiceFigures({ items: items, coupon: 'SAVE10' });
  var billed = pricing.computeTotals(items, 'SAVE10');

  assert.deepEqual(printed, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9,
    rows: [
      { name: 'Rice', sku: '-', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
      { name: 'Sunflower Oil', sku: '-', hsn: '1512', qty: 2, price: 190, gstPercent: 5, line: 380, lineTax: 17.1 }
    ]
  });
  assert.equal(billed.total, 963.9);
});
