var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function order(id, items, coupon) {
  return {
    id: id,
    items: items,
    coupon: coupon || ''
  };
}

test('CURRENT BEHAVIOUR: #1001 invoice uses its supplied 5% and 12% line GST rates', function () {
  var sample = order('1001', [
    { name: 'Rice', price: 1000, qty: 1, hsn: '1006', gstRate: 5 },
    { name: 'Ghee', price: 500, qty: 1, hsn: '0405', gstRate: 12 }
  ]);
  var invoiceFigures = invoice.computeInvoiceFigures(sample);
  var checkoutFigures = pricing.computeTotals(sample.items, sample.coupon);

  assert.deepEqual(invoiceFigures, {
    subtotal: 1500,
    discount: 0,
    tax: 110,
    cgst: 55,
    sgst: 55,
    total: 1610,
    rows: [
      { name: 'Rice', sku: '-', hsn: '1006', qty: 1, price: 1000, gstPercent: 5, line: 1000, lineTax: 50 },
      { name: 'Ghee', sku: '-', hsn: '0405', qty: 1, price: 500, gstPercent: 12, line: 500, lineTax: 60 }
    ]
  });
  assert.equal(invoiceFigures.total, checkoutFigures.total);
});

test('CURRENT BEHAVIOUR: #1002 applies SAVE10 before calculating line GST', function () {
  var sample = order('1002', [
    { name: 'Dal', price: 600, qty: 1, hsn: '0713', gstRate: 5 },
    { name: 'Spices', price: 400, qty: 1, hsn: '0904', gstRate: 12 }
  ], 'SAVE10');
  var invoiceFigures = invoice.computeInvoiceFigures(sample);
  var checkoutFigures = pricing.computeTotals(sample.items, sample.coupon);

  assert.deepEqual(invoiceFigures, {
    subtotal: 1000,
    discount: 100,
    tax: 70.2,
    cgst: 35.1,
    sgst: 35.1,
    total: 970.2,
    rows: [
      { name: 'Dal', sku: '-', hsn: '0713', qty: 1, price: 600, gstPercent: 5, line: 600, lineTax: 27 },
      { name: 'Spices', sku: '-', hsn: '0904', qty: 1, price: 400, gstPercent: 12, line: 400, lineTax: 43.2 }
    ]
  });
  assert.equal(invoiceFigures.total, checkoutFigures.total);
});

test('CURRENT BEHAVIOUR: #1004 applies the SAVE10 ₹150 cap before line GST', function () {
  var sample = order('1004', [
    { name: 'Rice', price: 1200, qty: 1, hsn: '1006', gstRate: 5 },
    { name: 'Ghee', price: 1040, qty: 1, hsn: '0405', gstRate: 12 }
  ], 'SAVE10');
  var invoiceFigures = invoice.computeInvoiceFigures(sample);
  var checkoutFigures = pricing.computeTotals(sample.items, sample.coupon);

  assert.deepEqual(invoiceFigures, {
    subtotal: 2240,
    discount: 150,
    tax: 172.42,
    cgst: 86.21,
    sgst: 86.21,
    total: 2262.42,
    rows: [
      { name: 'Rice', sku: '-', hsn: '1006', qty: 1, price: 1200, gstPercent: 5, line: 1200, lineTax: 55.98 },
      { name: 'Ghee', sku: '-', hsn: '0405', qty: 1, price: 1040, gstPercent: 12, line: 1040, lineTax: 116.44 }
    ]
  });
  assert.equal(invoiceFigures.total, checkoutFigures.total);
});

test('CURRENT BEHAVIOUR: #1008 invoices all-18% items with 18% GST and no discount', function () {
  var sample = order('1008', [
    { name: 'Tea', price: 800, qty: 1, hsn: '0902', gstRate: 18 },
    { name: 'Coffee', price: 200, qty: 2, hsn: '0901', gstRate: 18 }
  ]);
  var invoiceFigures = invoice.computeInvoiceFigures(sample);
  var checkoutFigures = pricing.computeTotals(sample.items, sample.coupon);

  assert.deepEqual(invoiceFigures, {
    subtotal: 1200,
    discount: 0,
    tax: 216,
    cgst: 108,
    sgst: 108,
    total: 1416,
    rows: [
      { name: 'Tea', sku: '-', hsn: '0902', qty: 1, price: 800, gstPercent: 18, line: 800, lineTax: 144 },
      { name: 'Coffee', sku: '-', hsn: '0901', qty: 2, price: 200, gstPercent: 18, line: 400, lineTax: 72 }
    ]
  });
  assert.equal(invoiceFigures.total, checkoutFigures.total);
});

test('invoice matches checkout figures for #1004 SAVE10 with its ₹150 cap before 5% GST', function () {
  var sample = order('1004', [
    { name: 'Cold-Pressed Groundnut Oil 5L', sku: 'OIL-002', price: 1120, qty: 2, hsn: '1508', gstRate: 5 }
  ], 'SAVE10');
  var invoiceFigures = invoice.computeInvoiceFigures(sample);
  var checkoutFigures = pricing.computeTotals(sample.items, sample.coupon);

  assert.deepEqual(invoiceFigures, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    rows: [
      {
        name: 'Cold-Pressed Groundnut Oil 5L',
        sku: 'OIL-002',
        hsn: '1508',
        qty: 2,
        price: 1120,
        gstPercent: 5,
        line: 2240,
        lineTax: 104.5
      }
    ]
  });
  assert.equal(invoiceFigures.total, checkoutFigures.total);
});
