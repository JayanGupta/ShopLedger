'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// gstRate is expressed as a percentage because computeInvoiceFigures divides
// that field by 100; HSN remains present for checkout's slab lookup.
const cases = [
  {
    name: 'CURRENT BEHAVIOUR: #1001 mixed 5% and 12% items without coupon',
    coupon: '',
    items: [
      { name: 'Indrayani Basmati Rice 5kg', sku: 'GRN-001', hsn: '1006', price: 140, qty: 2, gstRate: 5 },
      { name: 'A2 Gir Cow Ghee 500ml', sku: 'DRY-001', hsn: '0405', price: 165, qty: 2, gstRate: 12 }
    ],
    expectedInvoice: {
      subtotal: 610, discount: 0, tax: 53.6, cgst: 26.8, sgst: 26.8, total: 663.6,
      rows: [
        { gstPercent: 5, line: 280, lineTax: 14 },
        { gstPercent: 12, line: 330, lineTax: 39.6 }
      ]
    },
    expectedCheckout: { subtotal: 610, discount: 0, tax: 53.6, total: 663.6 }
  },
  {
    name: 'invoice matches checkout for #1002 SAVE10 on rice and sunflower oil',
    coupon: 'SAVE10',
    items: [
      { name: 'Indrayani Basmati Rice 5kg', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1, gstRate: 5 },
      { name: 'Cold-Pressed Sunflower Oil 1L', sku: 'OIL-001', hsn: '1512', price: 190, qty: 2, gstRate: 5 }
    ],
    expectedInvoice: {
      subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9,
      rows: [
        { gstPercent: 5, line: 640, lineTax: 28.8 },
        { gstPercent: 5, line: 380, lineTax: 17.1 }
      ]
    },
    expectedCheckout: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 }
  },
  {
    name: 'invoice applies checkout SAVE10 cap for #1004 at ₹2,240',
    coupon: 'SAVE10',
    items: [
      { name: 'Cold-Pressed Groundnut Oil 5L', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2, gstRate: 5 }
    ],
    expectedInvoice: {
      subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5,
      rows: [{ gstPercent: 5, line: 2240, lineTax: 104.5 }]
    },
    expectedCheckout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    name: 'CURRENT BEHAVIOUR: #1008 all 18% items without coupon',
    coupon: '',
    items: [
      { name: 'Assam CTC Masala Chai 250g', sku: 'BEV-001', hsn: '0902', price: 140, qty: 1, gstRate: 18 },
      { name: 'Kokum Sherbet Concentrate 750ml', sku: 'BEV-003', hsn: '2106', price: 180, qty: 2, gstRate: 18 }
    ],
    expectedInvoice: {
      subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590,
      rows: [
        { gstPercent: 18, line: 140, lineTax: 25.2 },
        { gstPercent: 18, line: 360, lineTax: 64.8 }
      ]
    },
    expectedCheckout: { subtotal: 500, discount: 0, tax: 90, total: 590 }
  }
];

for (const scenario of cases) {
  test(scenario.name, () => {
    const order = { items: scenario.items, coupon: scenario.coupon };
    const actualInvoice = invoice.computeInvoiceFigures(order);
    const actualCheckout = pricing.computeTotals(scenario.items, scenario.coupon);

    assert.deepEqual({
      subtotal: actualInvoice.subtotal,
      discount: actualInvoice.discount,
      tax: actualInvoice.tax,
      cgst: actualInvoice.cgst,
      sgst: actualInvoice.sgst,
      total: actualInvoice.total,
      rows: actualInvoice.rows.map(({ gstPercent, line, lineTax }) => ({ gstPercent, line, lineTax }))
    }, scenario.expectedInvoice);

    assert.deepEqual({
      subtotal: actualCheckout.subtotal,
      discount: actualCheckout.discount,
      tax: actualCheckout.tax,
      total: actualCheckout.total
    }, scenario.expectedCheckout);
  });
}

test('invoice matches checkout figures for capped SAVE10 on the ₹2,240 order', () => {
  const scenario = cases[2];
  const items = scenario.items.map(({ gstRate, ...item }) => item);
  const order = { items, coupon: scenario.coupon };
  const actualInvoice = invoice.computeInvoiceFigures(order);
  const actualCheckout = pricing.computeTotals(items, scenario.coupon);

  assert.deepEqual({
    subtotal: actualInvoice.subtotal,
    discount: actualInvoice.discount,
    tax: actualInvoice.tax,
    cgst: actualInvoice.cgst,
    sgst: actualInvoice.sgst,
    total: actualInvoice.total,
    lineGst: actualInvoice.rows.map(row => [row.gstPercent, row.lineTax])
  }, {
    subtotal: actualCheckout.subtotal,
    discount: actualCheckout.discount,
    tax: actualCheckout.tax,
    cgst: actualCheckout.cgst,
    sgst: actualCheckout.sgst,
    total: actualCheckout.total,
    lineGst: actualCheckout.lines.map(line => [line.gstPercent, line.tax])
  });
});
