'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

test('invoice figures match checkout for mixed slabs, SAVE10, its cap, and 18% items', () => {
  const samples = [
    {
      order: {
        id: 1001,
        coupon: '',
        total: 1176,
        items: [
          { name: 'Indrayani Basmati Rice 5kg', price: 640, qty: 1, hsn: '1006', gstRate: 5 },
          { name: 'A2 Gir Cow Ghee 500ml', price: 450, qty: 1, hsn: '0405', gstRate: 12 }
        ]
      },
      expected: {
        subtotal: 1090,
        discount: 0,
        tax: 86,
        cgst: 43,
        sgst: 43,
        total: 1176,
        rows: [
          { hsn: '1006', gstPercent: 5, line: 640, lineTax: 32 },
          { hsn: '0405', gstPercent: 12, line: 450, lineTax: 54 }
        ]
      }
    },
    {
      order: {
        id: 1002,
        coupon: 'SAVE10',
        total: 963.9,
        items: [
          { name: 'Indrayani Basmati Rice 5kg', price: 640, qty: 1, hsn: '1006', gstRate: 5 },
          { name: 'Cold-Pressed Sunflower Oil 1L', price: 190, qty: 2, hsn: '1512', gstRate: 5 }
        ]
      },
      expected: {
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
      }
    },
    {
      order: {
        id: 1004,
        coupon: 'SAVE10',
        total: 2194.5,
        items: [
          // This saved line has a legacy 18% gstRate; HSN 1508's 5% slab was billed.
          { name: 'Cold-Pressed Groundnut Oil 5L', price: 1120, qty: 2, hsn: '1508', gstRate: 18 }
        ]
      },
      expected: {
        subtotal: 2240,
        discount: 150,
        tax: 104.5,
        cgst: 52.25,
        sgst: 52.25,
        total: 2194.5,
        rows: [
          { hsn: '1508', gstPercent: 5, line: 2240, lineTax: 104.5 }
        ]
      }
    },
    {
      order: {
        id: 1008,
        coupon: '',
        total: 590,
        items: [
          { name: 'Assam CTC Masala Chai 250g', price: 140, qty: 1, hsn: '0902', gstRate: 18 },
          { name: 'Kokum Sherbet Concentrate 750ml', price: 180, qty: 2, hsn: '2106', gstRate: 18 }
        ]
      },
      expected: {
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
      }
    }
  ];

  for (const { order, expected } of samples) {
    const invoiceFigures = invoice.computeInvoiceFigures(order);
    const checkoutFigures = pricing.computeTotals(order.items, order.coupon);

    assert.equal(checkoutFigures.subtotal, expected.subtotal, `#${order.id} checkout subtotal`);
    assert.equal(checkoutFigures.discount, expected.discount, `#${order.id} checkout discount`);
    assert.equal(invoiceFigures.total, order.total, `#${order.id} invoice total matches billed total`);
    assert.deepStrictEqual({
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total,
      rows: invoiceFigures.rows.map(({ hsn, gstPercent, line, lineTax }) => ({ hsn, gstPercent, line, lineTax }))
    }, expected);
  }
});
