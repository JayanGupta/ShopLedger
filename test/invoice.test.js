'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function verifyScenario(order, expectedInvoice, expectedCheckout) {
  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const checkoutFigures = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual({
    subtotal: invoiceFigures.subtotal,
    discount: invoiceFigures.discount,
    tax: invoiceFigures.tax,
    cgst: invoiceFigures.cgst,
    sgst: invoiceFigures.sgst,
    total: invoiceFigures.total,
    lines: invoiceFigures.rows.map((line) => ({
      hsn: line.hsn,
      gstPercent: line.gstPercent,
      line: line.line,
      lineTax: line.lineTax
    }))
  }, expectedInvoice);

  assert.deepEqual({
    subtotal: checkoutFigures.subtotal,
    discount: checkoutFigures.discount,
    tax: checkoutFigures.tax,
    cgst: checkoutFigures.cgst,
    sgst: checkoutFigures.sgst,
    total: checkoutFigures.total,
    lines: checkoutFigures.lines.map((line) => ({
      hsn: line.hsn,
      gstPercent: line.gstPercent,
      gross: line.gross,
      discount: line.discount,
      taxable: line.taxable,
      tax: line.tax,
      net: line.net
    }))
  }, expectedCheckout);
}

test('Invoice figures and line breakdown match checkout pricing', () => {
  const scenarios = [
    {
      id: 1001,
      coupon: '',
      items: [
        { name: 'Indrayani Basmati Rice 5kg', hsn: '1006', price: 640, qty: 1, gstRate: 5 },
        { name: 'Table Butter 500g', hsn: '0405', price: 260, qty: 1, gstRate: 12 }
      ]
    },
    {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        { name: 'Indrayani Basmati Rice 5kg', hsn: '1006', price: 640, qty: 1, gstRate: 5 },
        { name: 'Cold-Pressed Sunflower Oil 1L', hsn: '1512', price: 190, qty: 2, gstRate: 5 }
      ]
    },
    {
      id: 1004,
      coupon: 'SAVE10',
      items: [
        { name: 'Cold-Pressed Groundnut Oil 5L', hsn: '1508', price: 1120, qty: 2, gstRate: 5 }
      ]
    },
    {
      id: 1008,
      coupon: '',
      items: [
        { name: 'Assam CTC Masala Chai 250g', hsn: '0902', price: 140, qty: 1, gstRate: 18 },
        { name: 'Kokum Sherbet Concentrate 750ml', hsn: '2106', price: 180, qty: 2, gstRate: 18 }
      ]
    }
  ];

  for (const order of scenarios) {
    const invoiceFigures = invoice.computeInvoiceFigures(order);
    const checkoutFigures = pricing.computeTotals(order.items, order.coupon);

    assert.deepEqual({
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total,
      lines: invoiceFigures.rows.map((line) => ({
        hsn: line.hsn,
        gstPercent: line.gstPercent,
        gross: line.line,
        discount: line.discount,
        taxable: line.taxable,
        tax: line.lineTax,
        net: line.net
      }))
    }, {
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      tax: checkoutFigures.tax,
      cgst: checkoutFigures.cgst,
      sgst: checkoutFigures.sgst,
      total: checkoutFigures.total,
      lines: checkoutFigures.lines.map((line) => ({
        hsn: line.hsn,
        gstPercent: line.gstPercent,
        gross: line.gross,
        discount: line.discount,
        taxable: line.taxable,
        tax: line.tax,
        net: line.net
      }))
    }, 'invoice should show the same slab, allocated discount, taxable value, and totals as checkout');
  }
});

test('CURRENT BEHAVIOUR: order 1001 invoice figures for 5% and 12% items without a coupon', () => {
  verifyScenario({
    id: 1001,
    coupon: '',
    items: [
      { name: 'Indrayani Basmati Rice 5kg', hsn: '1006', price: 640, qty: 1, gstRate: 5 },
      { name: 'Table Butter 500g', hsn: '0405', price: 260, qty: 1, gstRate: 12 }
    ]
  }, {
    subtotal: 900,
    discount: 0,
    tax: 63.2,
    cgst: 31.6,
    sgst: 31.6,
    total: 963.2,
    lines: [
      { hsn: '1006', gstPercent: 5, line: 640, lineTax: 32 },
      { hsn: '0405', gstPercent: 12, line: 260, lineTax: 31.2 }
    ]
  }, {
    subtotal: 900,
    discount: 0,
    tax: 63.2,
    cgst: 31.6,
    sgst: 31.6,
    total: 963.2,
    lines: [
      { hsn: '1006', gstPercent: 5, gross: 640, discount: 0, taxable: 640, tax: 32, net: 672 },
      { hsn: '0405', gstPercent: 12, gross: 260, discount: 0, taxable: 260, tax: 31.2, net: 291.2 }
    ]
  });
});

test('CURRENT BEHAVIOUR: order 1002 invoice uses subtotal discount before GST', () => {
  verifyScenario({
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Indrayani Basmati Rice 5kg', hsn: '1006', price: 640, qty: 1, gstRate: 5 },
      { name: 'Cold-Pressed Sunflower Oil 1L', hsn: '1512', price: 190, qty: 2, gstRate: 5 }
    ]
  }, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9,
    lines: [
      { hsn: '1006', gstPercent: 5, line: 640, lineTax: 28.8 },
      { hsn: '1512', gstPercent: 5, line: 380, lineTax: 17.1 }
    ]
  }, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9,
    lines: [
      { hsn: '1006', gstPercent: 5, gross: 640, discount: 64, taxable: 576, tax: 28.8, net: 604.8 },
      { hsn: '1512', gstPercent: 5, gross: 380, discount: 38, taxable: 342, tax: 17.1, net: 359.1 }
    ]
  });
});

test('CURRENT BEHAVIOUR: order 1004 invoice respects the SAVE10 cap before GST', () => {
  verifyScenario({
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Cold-Pressed Groundnut Oil 5L', hsn: '1508', price: 1120, qty: 2, gstRate: 5 }
    ]
  }, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    lines: [
      { hsn: '1508', gstPercent: 5, line: 2240, lineTax: 104.5 }
    ]
  }, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    lines: [
      { hsn: '1508', gstPercent: 5, gross: 2240, discount: 150, taxable: 2090, tax: 104.5, net: 2194.5 }
    ]
  });
});

test('CURRENT BEHAVIOUR: order 1008 without a coupon has matching 18% invoice and checkout figures', () => {
  verifyScenario({
    id: 1008,
    coupon: '',
    items: [
      { name: 'Assam CTC Masala Chai 250g', hsn: '0902', price: 140, qty: 1, gstRate: 18 },
      { name: 'Kokum Sherbet Concentrate 750ml', hsn: '2106', price: 180, qty: 2, gstRate: 18 }
    ]
  }, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590,
    lines: [
      { hsn: '0902', gstPercent: 18, line: 140, lineTax: 25.2 },
      { hsn: '2106', gstPercent: 18, line: 360, lineTax: 64.8 }
    ]
  }, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590,
    lines: [
      { hsn: '0902', gstPercent: 18, gross: 140, discount: 0, taxable: 140, tax: 25.2, net: 165.2 },
      { hsn: '2106', gstPercent: 18, gross: 360, discount: 0, taxable: 360, tax: 64.8, net: 424.8 }
    ]
  });
});
