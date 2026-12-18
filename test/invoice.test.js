'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function line(id, sku, name, price, qty, hsn) {
  return { id, sku, name, price, qty, hsn, gstRate: null };
}

const cases = [
  {
    name: 'order #1001 (18% and 5% HSN items, no coupon)',
    coupon: '',
    items: [line(8, 'BEV-001', 'Assam CTC Masala Chai 250g', 140, 2, '0902'), line(2, 'GRN-002', 'Unpolished Toor Dal 1kg', 165, 2, '0713')],
    invoice: { subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9, lines: [[18, 50.4], [5, 16.5]] },
    checkout: { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 }
  },
  {
    name: 'order #1002 (SAVE10)',
    coupon: 'SAVE10',
    items: [line(1, 'GRN-001', 'Indrayani Basmati Rice 5kg', 640, 1, '1006'), line(4, 'OIL-001', 'Cold-Pressed Sunflower Oil 1L', 190, 2, '1512')],
    invoice: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9, lines: [[5, 28.8], [5, 17.1]] },
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 }
  },
  {
    name: 'order #1004 (SAVE10 cap on ₹2,240 subtotal)',
    coupon: 'SAVE10',
    items: [line(5, 'OIL-002', 'Cold-Pressed Groundnut Oil 5L', 1120, 2, '1508')],
    invoice: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, lines: [[5, 104.5]] },
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    name: 'order #1008 (all 18% HSN items, no coupon)',
    coupon: '',
    items: [line(8, 'BEV-001', 'Assam CTC Masala Chai 250g', 140, 1, '0902'), line(12, 'BEV-003', 'Kokum Sherbet Concentrate 750ml', 180, 2, '2106')],
    invoice: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590, lines: [[18, 25.2], [18, 64.8]] },
    checkout: { subtotal: 500, discount: 0, tax: 90, total: 590 }
  },
  {
    name: 'mixed 5% and 12% HSN items, no coupon',
    coupon: '',
    items: [line(1, 'DEMO-01', 'Demo Rice', 300, 2, '1006'), line(2, 'DEMO-02', 'Demo Butter', 200, 1, '0405')],
    invoice: { subtotal: 800, discount: 0, tax: 54, cgst: 27, sgst: 27, total: 854, lines: [[5, 30], [12, 24]] },
    checkout: { subtotal: 800, discount: 0, tax: 54, total: 854 }
  }
];

for (const scenario of cases) {
  test(`CURRENT BEHAVIOUR: ${scenario.name}`, () => {
    const checkout = pricing.computeTotals(scenario.items, scenario.coupon);
    const result = invoice.computeInvoiceFigures({ items: scenario.items, coupon: scenario.coupon });

    assert.deepEqual(
      { subtotal: result.subtotal, discount: result.discount, tax: result.tax, cgst: result.cgst, sgst: result.sgst, total: result.total,
        lines: result.rows.map((row) => [row.gstPercent, row.lineTax]) },
      scenario.invoice
    );
    assert.deepEqual(
      { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total },
      scenario.checkout
    );
  });
}

for (const scenario of cases) {
  test(`CORRECT BEHAVIOUR: invoice matches checkout for ${scenario.name}`, () => {
    const checkout = pricing.computeTotals(scenario.items, scenario.coupon);
    const result = invoice.computeInvoiceFigures({ items: scenario.items, coupon: scenario.coupon });

    assert.deepEqual(
      { subtotal: result.subtotal, discount: result.discount, tax: result.tax, cgst: result.cgst, sgst: result.sgst, total: result.total,
        lines: result.rows.map((row) => [row.gstPercent, row.lineTax]) },
      { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, cgst: checkout.cgst, sgst: checkout.sgst,
        total: checkout.total, lines: checkout.lines.map((row) => [row.gstPercent, row.tax]) }
    );
  });
}
