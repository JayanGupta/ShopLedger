'use strict';

const test = require('node:test');
const assert = require('node:assert');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function compare(order, expectedInvoice, expectedCheckout) {
  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const checkoutFigures = pricing.computeTotals(order.items, order.coupon);

  assert.deepStrictEqual({
    subtotal: invoiceFigures.subtotal,
    discount: invoiceFigures.discount,
    tax: invoiceFigures.tax,
    cgst: invoiceFigures.cgst,
    sgst: invoiceFigures.sgst,
    total: invoiceFigures.total,
    rows: invoiceFigures.rows.map((row) => ({
      gstPercent: row.gstPercent,
      line: row.line,
      lineTax: row.lineTax
    }))
  }, expectedInvoice);

  assert.deepStrictEqual({
    subtotal: checkoutFigures.subtotal,
    discount: checkoutFigures.discount,
    tax: checkoutFigures.tax,
    total: checkoutFigures.total
  }, expectedCheckout);
}

test('CURRENT BEHAVIOUR: order 1001 model uses line GST rates without a coupon', () => {
  compare({
    id: 1001,
    coupon: '',
    items: [
      { name: 'Toor Dal', price: 165, qty: 2, hsn: '0713', gstRate: 5 },
      { name: 'Ghee', price: 450, qty: 2, hsn: '0405', gstRate: 12 }
    ]
  }, {
    subtotal: 1230,
    discount: 0,
    tax: 124.5,
    cgst: 62.25,
    sgst: 62.25,
    total: 1354.5,
    rows: [
      { gstPercent: 5, line: 330, lineTax: 16.5 },
      { gstPercent: 12, line: 900, lineTax: 108 }
    ]
  }, {
    subtotal: 1230,
    discount: 0,
    tax: 124.5,
    total: 1354.5
  });
});

test('CURRENT BEHAVIOUR: order 1002 invoice applies SAVE10 before GST like checkout', () => {
  compare({
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 640, qty: 1, hsn: '1006', gstRate: 5 },
      { name: 'Sunflower Oil', price: 190, qty: 2, hsn: '1512', gstRate: 5 }
    ]
  }, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9,
    rows: [
      { gstPercent: 5, line: 640, lineTax: 28.8 },
      { gstPercent: 5, line: 380, lineTax: 17.1 }
    ]
  }, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    total: 963.9
  });
});

test('CURRENT BEHAVIOUR: order 1004 invoice applies SAVE10 maxDiscount before GST like checkout', () => {
  compare({
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Groundnut Oil', price: 1120, qty: 2, hsn: '1508', gstRate: 5 }
    ]
  }, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    rows: [
      { gstPercent: 5, line: 2240, lineTax: 104.5 }
    ]
  }, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    total: 2194.5
  });
});

test('CURRENT BEHAVIOUR: order 1008 model with 18% items and no coupon matches checkout', () => {
  compare({
    id: 1008,
    coupon: '',
    items: [
      { name: 'Packaged Tea', price: 140, qty: 1, hsn: '0902', gstRate: 18 },
      { name: 'Sherbet Concentrate', price: 180, qty: 2, hsn: '2106', gstRate: 18 }
    ]
  }, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590,
    rows: [
      { gstPercent: 18, line: 140, lineTax: 25.2 },
      { gstPercent: 18, line: 360, lineTax: 64.8 }
    ]
  }, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    total: 590
  });
});

test('CORRECT BEHAVIOUR: invoice matches checkout with HSN slabs and capped pre-tax coupon', () => {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Groundnut Oil', price: 1120, qty: 2, hsn: '1508', gstRate: 5 },
      { name: 'Ghee', price: 450, qty: 1, hsn: '0405', gstRate: 12 }
    ]
  };
  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const checkoutFigures = pricing.computeTotals(order.items, order.coupon);

  assert.deepStrictEqual({
    subtotal: invoiceFigures.subtotal,
    discount: invoiceFigures.discount,
    tax: invoiceFigures.tax,
    cgst: invoiceFigures.cgst,
    sgst: invoiceFigures.sgst,
    total: invoiceFigures.total,
    rows: invoiceFigures.rows.map((row) => ({
      hsn: row.hsn,
      gstPercent: row.gstPercent,
      line: row.line,
      lineTax: row.lineTax
    }))
  }, {
    subtotal: checkoutFigures.subtotal,
    discount: checkoutFigures.discount,
    tax: checkoutFigures.tax,
    cgst: checkoutFigures.cgst,
    sgst: checkoutFigures.sgst,
    total: checkoutFigures.total,
    rows: checkoutFigures.lines.map((line) => ({
      hsn: line.hsn,
      gstPercent: line.gstPercent,
      line: line.gross,
      lineTax: line.tax
    }))
  });
});
