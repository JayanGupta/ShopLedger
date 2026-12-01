'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function order(id, items, coupon) {
  return {
    id,
    items: items.map(item => Object.assign({ gstRate: undefined }, item)),
    coupon
  };
}

function summary(figures) {
  return {
    subtotal: figures.subtotal,
    discount: figures.discount,
    tax: figures.tax,
    cgst: figures.cgst,
    sgst: figures.sgst,
    total: figures.total
  };
}

test('Invoice #1001 uses checkout GST slabs for HSN 0902 and 0713', function () {
  const items = [
    { name: 'Assam CTC Masala Chai 250g', sku: 'BEV-001', hsn: '0902', price: 140, qty: 2 },
    { name: 'Unpolished Toor Dal 1kg', sku: 'GRN-002', hsn: '0713', price: 165, qty: 2 }
  ];
  const currentOrder = order(1001, items, '');
  const invoiceFigures = invoice.computeInvoiceFigures(currentOrder);
  const checkoutFigures = pricing.computeTotals(items, '');

  assert.deepEqual(summary(invoiceFigures), {
    subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9
  });
  assert.deepEqual(invoiceFigures.rows.map(row => [row.hsn, row.gstPercent, row.lineTax]), [
    ['0902', 18, 50.4], ['0713', 5, 16.5]
  ]);
  assert.deepEqual(summary(checkoutFigures), {
    subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9
  });
});

test('Invoice #1002 SAVE10 matches checkout slab tax and subtotal discount', function () {
  const items = [
    { name: 'Indrayani Basmati Rice 5kg', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1 },
    { name: 'Cold-Pressed Sunflower Oil 1L', sku: 'OIL-001', hsn: '1512', price: 190, qty: 2 }
  ];
  const currentOrder = order(1002, items, 'SAVE10');
  const invoiceFigures = invoice.computeInvoiceFigures(currentOrder);
  const checkoutFigures = pricing.computeTotals(items, 'SAVE10');

  assert.deepEqual(summary(invoiceFigures), {
    subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9
  });
  assert.deepEqual(invoiceFigures.rows.map(row => [row.hsn, row.gstPercent, row.lineTax]), [
    ['1006', 5, 28.8], ['1512', 5, 17.1]
  ]);
  assert.deepEqual(summary(checkoutFigures), {
    subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9
  });
});

test('Invoice #1004 applies the SAVE10 maximum discount before GST', function () {
  const items = [
    { name: 'Cold-Pressed Groundnut Oil 5L', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2 }
  ];
  const currentOrder = order(1004, items, 'SAVE10');
  const invoiceFigures = invoice.computeInvoiceFigures(currentOrder);
  const checkoutFigures = pricing.computeTotals(items, 'SAVE10');

  assert.deepEqual(summary(invoiceFigures), {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5
  });
  assert.deepEqual(invoiceFigures.rows.map(row => [row.hsn, row.gstPercent, row.lineTax]), [
    ['1508', 5, 104.5]
  ]);
  assert.deepEqual(summary(checkoutFigures), {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5
  });
});

test('CURRENT BEHAVIOUR: #1008 no-coupon all-18% invoice and checkout totals agree', function () {
  const items = [
    { name: 'Assam CTC Masala Chai 250g', sku: 'BEV-001', hsn: '0902', price: 140, qty: 1 },
    { name: 'Kokum Sherbet Concentrate 750ml', sku: 'BEV-003', hsn: '2106', price: 180, qty: 2 }
  ];
  const currentOrder = order(1008, items, '');
  const invoiceFigures = invoice.computeInvoiceFigures(currentOrder);
  const checkoutFigures = pricing.computeTotals(items, '');

  assert.deepEqual(summary(invoiceFigures), {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590
  });
  assert.deepEqual(invoiceFigures.rows.map(row => [row.hsn, row.gstPercent, row.lineTax]), [
    ['0902', 18, 25.2], ['2106', 18, 64.8]
  ]);
  assert.deepEqual(summary(checkoutFigures), {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590
  });
});

test('Invoice figures match checkout HSN tax and capped pre-tax coupon totals', function () {
  const cases = [
    order(1001, [
      { name: 'Assam CTC Masala Chai 250g', sku: 'BEV-001', hsn: '0902', price: 140, qty: 2 },
      { name: 'Unpolished Toor Dal 1kg', sku: 'GRN-002', hsn: '0713', price: 165, qty: 2 }
    ], ''),
    order(1002, [
      { name: 'Indrayani Basmati Rice 5kg', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1 },
      { name: 'Cold-Pressed Sunflower Oil 1L', sku: 'OIL-001', hsn: '1512', price: 190, qty: 2 }
    ], 'SAVE10'),
    order(1004, [
      { name: 'Cold-Pressed Groundnut Oil 5L', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2 }
    ], 'SAVE10'),
    order(1008, [
      { name: 'Assam CTC Masala Chai 250g', sku: 'BEV-001', hsn: '0902', price: 140, qty: 1 },
      { name: 'Kokum Sherbet Concentrate 750ml', sku: 'BEV-003', hsn: '2106', price: 180, qty: 2 }
    ], '')
  ];

  for (const currentOrder of cases) {
    const invoiceFigures = invoice.computeInvoiceFigures(currentOrder);
    const checkoutFigures = pricing.computeTotals(currentOrder.items, currentOrder.coupon);
    assert.deepEqual(summary(invoiceFigures), summary(checkoutFigures), `order #${currentOrder.id}`);
    assert.deepEqual(invoiceFigures.rows.map(row => ({
      hsn: row.hsn,
      gstPercent: row.gstPercent,
      line: row.line,
      lineTax: row.lineTax
    })), checkoutFigures.lines.map(line => ({
      hsn: line.hsn,
      gstPercent: line.gstPercent,
      line: line.gross,
      lineTax: line.tax
    })), `order #${currentOrder.id} lines`);
  }
});
