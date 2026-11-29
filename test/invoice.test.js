'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function line(name, sku, hsn, gstRate, price, qty) {
  return { name, sku, hsn, gstRate, price, qty };
}

function checkCurrentFigures(order, expectedInvoice, expectedCheckout) {
  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const checkoutFigures = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual({
    subtotal: invoiceFigures.subtotal,
    discount: invoiceFigures.discount,
    tax: invoiceFigures.tax,
    cgst: invoiceFigures.cgst,
    sgst: invoiceFigures.sgst,
    total: invoiceFigures.total,
    rows: invoiceFigures.rows.map(({ hsn, gstPercent, line, lineTax }) => ({
      hsn, gstPercent, line, lineTax
    }))
  }, expectedInvoice);

  assert.deepEqual({
    subtotal: checkoutFigures.subtotal,
    discount: checkoutFigures.discount,
    tax: checkoutFigures.tax,
    total: checkoutFigures.total
  }, expectedCheckout);
}

test('CURRENT BEHAVIOUR: order #1001 invoices mixed 5% and 12% lines without a coupon', () => {
  checkCurrentFigures({
    id: 1001,
    coupon: '',
    items: [
      line('5% GST item', 'GRN-001', '1006', 5, 140, 2),
      line('12% GST item', 'DRY-001', '0405', 12, 165, 2)
    ]
  }, {
    subtotal: 610,
    discount: 0,
    tax: 53.6,
    cgst: 26.8,
    sgst: 26.8,
    total: 663.6,
    rows: [
      { hsn: '1006', gstPercent: 5, line: 280, lineTax: 14 },
      { hsn: '0405', gstPercent: 12, line: 330, lineTax: 39.6 }
    ]
  }, {
    subtotal: 610, discount: 0, tax: 53.6, total: 663.6
  });
});

test('order #1002 invoice matches checkout with SAVE10 on same-slab items', () => {
  checkCurrentFigures({
    id: 1002,
    coupon: 'SAVE10',
    items: [
      line('Indrayani Basmati Rice 5kg', 'GRN-001', '1006', 5, 640, 1),
      line('Cold-Pressed Sunflower Oil 1L', 'OIL-001', '1512', 5, 190, 2)
    ]
  }, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9,
    rows: [
      { hsn: '1006', gstPercent: 5, line: 640, lineTax: 28.8 },
      { hsn: '1512', gstPercent: 5, line: 380, lineTax: 17.1 }
    ]
  }, {
    subtotal: 1020, discount: 102, tax: 45.9, total: 963.9
  });
});

test('order #1004 invoice applies the SAVE10 cap before GST', () => {
  checkCurrentFigures({
    id: 1004,
    coupon: 'SAVE10',
    items: [
      line('Cold-Pressed Groundnut Oil 5L', 'OIL-002', '1508', 5, 1120, 2)
    ]
  }, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    rows: [
      { hsn: '1508', gstPercent: 5, line: 2240, lineTax: 104.5 }
    ]
  }, {
    subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5
  });
});

test('CURRENT BEHAVIOUR: order #1008 invoices all 18% lines without a coupon', () => {
  checkCurrentFigures({
    id: 1008,
    coupon: '',
    items: [
      line('Assam CTC Masala Chai 250g', 'BEV-001', '0902', 18, 140, 1),
      line('Kokum Sherbet Concentrate 750ml', 'BEV-003', '2106', 18, 180, 2)
    ]
  }, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590,
    rows: [
      { hsn: '0902', gstPercent: 18, line: 140, lineTax: 25.2 },
      { hsn: '2106', gstPercent: 18, line: 360, lineTax: 64.8 }
    ]
  }, {
    subtotal: 500, discount: 0, tax: 90, total: 590
  });
});

test('INVOICE MATCHES CHECKOUT: HSN slabs and capped SAVE10 discount are applied before GST', () => {
  const order = {
    id: 1200,
    coupon: 'SAVE10',
    items: [
      line('5% GST item', 'GRN-001', '1006', undefined, 1000, 1),
      line('12% GST item', 'DRY-001', '0405', undefined, 1240, 1)
    ]
  };
  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const checkoutFigures = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual({
    subtotal: invoiceFigures.subtotal,
    discount: invoiceFigures.discount,
    tax: invoiceFigures.tax,
    cgst: invoiceFigures.cgst,
    sgst: invoiceFigures.sgst,
    total: invoiceFigures.total,
    rows: invoiceFigures.rows.map(({ hsn, gstPercent, line, lineTax }) => ({
      hsn, gstPercent, line, lineTax
    }))
  }, {
    subtotal: 2240,
    discount: 150,
    tax: 185.49,
    cgst: 92.75,
    sgst: 92.74,
    total: 2275.49,
    rows: [
      { hsn: '1006', gstPercent: 5, line: 1000, lineTax: 46.65 },
      { hsn: '0405', gstPercent: 12, line: 1240, lineTax: 138.84 }
    ]
  });
  assert.deepEqual({
    subtotal: checkoutFigures.subtotal,
    discount: checkoutFigures.discount,
    tax: checkoutFigures.tax,
    cgst: checkoutFigures.cgst,
    sgst: checkoutFigures.sgst,
    total: checkoutFigures.total
  }, {
    subtotal: 2240,
    discount: 150,
    tax: 185.49,
    cgst: 92.75,
    sgst: 92.74,
    total: 2275.49
  });
});
