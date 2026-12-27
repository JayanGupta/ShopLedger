'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const scenarios = [
  {
    name: '#1001 mixed 5% and 18% HSN lines, no coupon',
    id: 1001,
    coupon: '',
    items: [
      { id: 8, name: 'Assam CTC Masala Chai 250g', sku: 'BEV-001', hsn: '0902', price: 140, qty: 2 },
      { id: 2, name: 'Unpolished Toor Dal 1kg', sku: 'GRN-002', hsn: '0713', price: 165, qty: 2 }
    ],
    expectedCheckout: { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 }
  },
  {
    name: '#1002 SAVE10 on ₹1,020',
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Indrayani Basmati Rice 5kg', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1 },
      { id: 4, name: 'Cold-Pressed Sunflower Oil 1L', sku: 'OIL-001', hsn: '1512', price: 190, qty: 2 }
    ],
    expectedCheckout: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 }
  },
  {
    name: '#1004 SAVE10 capped at ₹150 on ₹2,240',
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { id: 5, name: 'Cold-Pressed Groundnut Oil 5L', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2 }
    ],
    expectedCheckout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    name: '#1008 all 18% HSN lines, no coupon',
    id: 1008,
    coupon: '',
    items: [
      { id: 8, name: 'Assam CTC Masala Chai 250g', sku: 'BEV-001', hsn: '0902', price: 140, qty: 1 },
      { id: 12, name: 'Kokum Sherbet Concentrate 750ml', sku: 'BEV-003', hsn: '2106', price: 180, qty: 2 }
    ],
    expectedCheckout: { subtotal: 500, discount: 0, tax: 90, total: 590 }
  }
];

for (const scenario of scenarios) {
  test(`invoice matches checkout for ${scenario.name}`, () => {
    const order = { id: scenario.id, items: scenario.items, coupon: scenario.coupon };
    const invoiceFigures = invoice.computeInvoiceFigures(order);
    const checkoutFigures = pricing.computeTotals(scenario.items, scenario.coupon);

    assert.deepEqual({
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total,
      rates: invoiceFigures.rows.map(row => row.gstPercent)
    }, {
      ...scenario.expectedCheckout,
      cgst: checkoutFigures.cgst,
      sgst: checkoutFigures.sgst,
      rates: checkoutFigures.lines.map(line => line.gstPercent)
    });
    assert.equal(invoiceFigures.subtotal, checkoutFigures.subtotal);
    assert.equal(invoiceFigures.discount, checkoutFigures.discount);
    assert.equal(invoiceFigures.tax, checkoutFigures.tax);
    assert.equal(invoiceFigures.total, checkoutFigures.total);
  });
}

test('invoice matches checkout HSN rates, capped coupon discount before tax, and totals', () => {
  const items = [
    { id: 5, name: 'Cold-Pressed Groundnut Oil 5L', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2 }
  ];
  const checkout = pricing.computeTotals(items, 'SAVE10');
  const actual = invoice.computeInvoiceFigures({ id: 1004, items, coupon: 'SAVE10' });

  assert.equal(actual.subtotal, checkout.subtotal);
  assert.equal(actual.discount, checkout.discount);
  assert.equal(actual.tax, checkout.tax);
  assert.equal(actual.total, checkout.total);
  assert.equal(actual.rows[0].gstPercent, 5);
});
