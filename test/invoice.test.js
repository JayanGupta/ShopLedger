'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(id, name, price, qty, hsn, gstRate) {
  return { id, name, price, qty, hsn, gstRate };
}

function order(id, items, coupon) {
  return { id, items, coupon };
}

test('CURRENT BEHAVIOUR: #1001 invoice uses per-line 5% and 12% GST when gstRate is present', function () {
  const items = [
    item(2, 'Unpolished Toor Dal 1kg', 165, 2, '0713', 5),
    item(6, 'A2 Gir Cow Ghee 500ml', 450, 1, '0405', 12)
  ];
  const invoiceResult = invoice.computeInvoiceFigures(order(1001, items, ''));
  const pricingResult = pricing.computeTotals(items, '');

  assert.deepEqual(invoiceResult, {
    subtotal: 780,
    discount: 0,
    tax: 70.5,
    cgst: 35.25,
    sgst: 35.25,
    total: 850.5,
    rows: [
      { name: 'Unpolished Toor Dal 1kg', sku: '-', hsn: '0713', qty: 2, price: 165, gstPercent: 5, line: 330, lineTax: 16.5 },
      { name: 'A2 Gir Cow Ghee 500ml', sku: '-', hsn: '0405', qty: 1, price: 450, gstPercent: 12, line: 450, lineTax: 54 }
    ]
  });
  assert.equal(pricingResult.tax, 70.5);
  assert.equal(pricingResult.total, 850.5);
});

test('Invoice applies #1002 SAVE10 before tax to match checkout totals', function () {
  const items = [
    item(1, 'Indrayani Basmati Rice 5kg', 640, 1, '1006', 5),
    item(4, 'Cold-Pressed Sunflower Oil 1L', 190, 2, '1512', 5)
  ];
  const invoiceResult = invoice.computeInvoiceFigures(order(1002, items, 'SAVE10'));
  const pricingResult = pricing.computeTotals(items, 'SAVE10');

  assert.deepEqual(invoiceResult, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9,
    rows: [
      { name: 'Indrayani Basmati Rice 5kg', sku: '-', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
      { name: 'Cold-Pressed Sunflower Oil 1L', sku: '-', hsn: '1512', qty: 2, price: 190, gstPercent: 5, line: 380, lineTax: 17.1 }
    ]
  });
  assert.equal(pricingResult.discount, 102);
  assert.equal(pricingResult.tax, 45.9);
  assert.equal(pricingResult.total, 963.9);
});

test('Invoice caps #1004 SAVE10 at ₹150 before calculating tax', function () {
  const items = [
    item(5, 'Cold-Pressed Groundnut Oil 5L', 1120, 2, '1508', 5)
  ];
  const invoiceResult = invoice.computeInvoiceFigures(order(1004, items, 'SAVE10'));
  const pricingResult = pricing.computeTotals(items, 'SAVE10');

  assert.deepEqual(invoiceResult, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    rows: [
      { name: 'Cold-Pressed Groundnut Oil 5L', sku: '-', hsn: '1508', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
    ]
  });
  assert.equal(pricingResult.discount, 150);
  assert.equal(pricingResult.tax, 104.5);
  assert.equal(pricingResult.total, 2194.5);
});

test('CURRENT BEHAVIOUR: #1008 no-coupon invoice totals match all-18% pricing', function () {
  const items = [
    item(8, 'Assam CTC Masala Chai 250g', 140, 1, '0902', 18),
    item(12, 'Kokum Sherbet Concentrate 750ml', 180, 2, '2106', 18)
  ];
  const invoiceResult = invoice.computeInvoiceFigures(order(1008, items, ''));
  const pricingResult = pricing.computeTotals(items, '');

  assert.deepEqual(invoiceResult, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590,
    rows: [
      { name: 'Assam CTC Masala Chai 250g', sku: '-', hsn: '0902', qty: 1, price: 140, gstPercent: 18, line: 140, lineTax: 25.2 },
      { name: 'Kokum Sherbet Concentrate 750ml', sku: '-', hsn: '2106', qty: 2, price: 180, gstPercent: 18, line: 360, lineTax: 64.8 }
    ]
  });
  assert.equal(pricingResult.tax, 90);
  assert.equal(pricingResult.total, 590);
});
test('Invoice matches checkout for capped SAVE10 and HSN-based GST slabs', function () {
  const items = [
    { id: 5, name: 'Cold-Pressed Groundnut Oil 5L', price: 1120, qty: 2, hsn: '1508' }
  ];
  const invoiceResult = invoice.computeInvoiceFigures(order(1004, items, 'SAVE10'));
  const pricingResult = pricing.computeTotals(items, 'SAVE10');

  assert.deepEqual({
    subtotal: invoiceResult.subtotal,
    discount: invoiceResult.discount,
    tax: invoiceResult.tax,
    cgst: invoiceResult.cgst,
    sgst: invoiceResult.sgst,
    total: invoiceResult.total,
    lines: invoiceResult.rows.map(function (row) {
      return { hsn: row.hsn, gstPercent: row.gstPercent, line: row.line, lineTax: row.lineTax };
    })
  }, {
    subtotal: pricingResult.subtotal,
    discount: pricingResult.discount,
    tax: pricingResult.tax,
    cgst: pricingResult.cgst,
    sgst: pricingResult.sgst,
    total: pricingResult.total,
    lines: pricingResult.lines.map(function (line) {
      return { hsn: line.hsn, gstPercent: line.gstPercent, line: line.gross, lineTax: line.tax };
    })
  });
});

