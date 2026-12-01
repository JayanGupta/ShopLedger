'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function compareCalculators(items, coupon, expectedInvoice, expectedCheckout) {
  const order = { items, coupon };
  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const checkoutFigures = pricing.computeTotals(items, coupon);

  assert.deepEqual(invoiceFigures, expectedInvoice);
  assert.deepEqual(
    {
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      tax: checkoutFigures.tax,
      cgst: checkoutFigures.cgst,
      sgst: checkoutFigures.sgst,
      total: checkoutFigures.total
    },
    expectedCheckout
  );
}

test('CURRENT BEHAVIOUR: #1001 style mixed 5% and 12% items without a coupon', function () {
  compareCalculators(
    [
      { name: 'Toor Dal', sku: 'GRN-002', hsn: '0713', price: 165, qty: 2, gstRate: 5 },
      { name: 'Table Butter', sku: 'DRY-002', hsn: '0405', price: 140, qty: 2, gstRate: 12 }
    ],
    '',
    {
      subtotal: 610,
      discount: 0,
      tax: 50.1,
      cgst: 25.05,
      sgst: 25.05,
      total: 660.1,
      rows: [
        { name: 'Toor Dal', sku: 'GRN-002', hsn: '0713', qty: 2, price: 165, gstPercent: 5, line: 330, lineTax: 16.5 },
        { name: 'Table Butter', sku: 'DRY-002', hsn: '0405', qty: 2, price: 140, gstPercent: 12, line: 280, lineTax: 33.6 }
      ]
    },
    { subtotal: 610, discount: 0, tax: 50.1, cgst: 25.05, sgst: 25.05, total: 660.1 }
  );
});

test('invoice matches checkout for a #1002 style SAVE10 order', function () {
  compareCalculators(
    [
      { name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1, gstRate: 5 },
      { name: 'Sunflower Oil', sku: 'OIL-001', hsn: '1512', price: 190, qty: 2, gstRate: 5 }
    ],
    'SAVE10',
    {
      subtotal: 1020,
      discount: 102,
      tax: 45.9,
      cgst: 22.95,
      sgst: 22.95,
      total: 963.9,
      rows: [
        { name: 'Rice', sku: 'GRN-001', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
        { name: 'Sunflower Oil', sku: 'OIL-001', hsn: '1512', qty: 2, price: 190, gstPercent: 5, line: 380, lineTax: 17.1 }
      ]
    },
    { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 }
  );
});

test('invoice matches checkout cap for a #1004 style SAVE10 order', function () {
  compareCalculators(
    [
      { name: 'Groundnut Oil', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2, gstRate: 5 }
    ],
    'SAVE10',
    {
      subtotal: 2240,
      discount: 150,
      tax: 104.5,
      cgst: 52.25,
      sgst: 52.25,
      total: 2194.5,
      rows: [
        { name: 'Groundnut Oil', sku: 'OIL-002', hsn: '1508', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
      ]
    },
    { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 }
  );
});

test('CURRENT BEHAVIOUR: #1008 style all-18% items without a coupon', function () {
  compareCalculators(
    [
      { name: 'Packaged Tea', sku: 'BEV-001', hsn: '0902', price: 140, qty: 1, gstRate: 18 },
      { name: 'Kokum Sherbet', sku: 'BEV-003', hsn: '2106', price: 180, qty: 2, gstRate: 18 }
    ],
    '',
    {
      subtotal: 500,
      discount: 0,
      tax: 90,
      cgst: 45,
      sgst: 45,
      total: 590,
      rows: [
        { name: 'Packaged Tea', sku: 'BEV-001', hsn: '0902', qty: 1, price: 140, gstPercent: 18, line: 140, lineTax: 25.2 },
        { name: 'Kokum Sherbet', sku: 'BEV-003', hsn: '2106', price: 180, qty: 2, gstPercent: 18, line: 360, lineTax: 64.8 }
      ]
    },
    { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 }
  );
});

test('invoice matches checkout GST slabs and the capped pre-tax coupon discount', function () {
  const items = [
    { name: 'Groundnut Oil', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2 }
  ];
  const coupon = 'SAVE10';
  const invoiceFigures = invoice.computeInvoiceFigures({ items, coupon });
  const checkoutFigures = pricing.computeTotals(items, coupon);

  assert.deepEqual(
    {
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total,
      rows: invoiceFigures.rows.map(function (row) {
        return { gstPercent: row.gstPercent, line: row.line, lineTax: row.lineTax };
      })
    },
    {
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      tax: checkoutFigures.tax,
      cgst: checkoutFigures.cgst,
      sgst: checkoutFigures.sgst,
      total: checkoutFigures.total,
      rows: checkoutFigures.lines.map(function (line) {
        return { gstPercent: line.gstPercent, line: line.gross, lineTax: line.tax };
      })
    }
  );
});
