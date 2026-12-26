'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function line(name, sku, hsn, price, qty) {
  return { name, sku, hsn, price, qty, gstRate: null };
}

const cases = [
  {
    name: 'CURRENT BEHAVIOUR: order #1001 invoice uses HSN 5% and 12% slabs',
    order: {
      id: 1001,
      coupon: '',
      items: [line('Rice', 'GRN-001', '1006', 640, 1), line('Ghee', 'DAI-001', '0405', 450, 1)]
    },
    expected: {
      subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176,
      rows: [
        { name: 'Rice', sku: 'GRN-001', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 32 },
        { name: 'Ghee', sku: 'DAI-001', hsn: '0405', qty: 1, price: 450, gstPercent: 12, line: 450, lineTax: 54 }
      ]
    }
  },
  {
    name: 'CURRENT BEHAVIOUR: order #1002 SAVE10 discounts subtotal before GST',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [line('Rice', 'GRN-001', '1006', 640, 1), line('Ghee', 'DAI-001', '0405', 450, 1)]
    },
    expected: {
      subtotal: 1090, discount: 109, tax: 77.4, cgst: 38.7, sgst: 38.7, total: 1058.4,
      rows: [
        { name: 'Rice', sku: 'GRN-001', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
        { name: 'Ghee', sku: 'DAI-001', hsn: '0405', qty: 1, price: 450, gstPercent: 12, line: 450, lineTax: 48.6 }
      ]
    }
  },
  {
    name: 'CURRENT BEHAVIOUR: order #1004 SAVE10 applies the ₹150 cap before GST',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [line('Groundnut Oil', 'OIL-002', '1508', 1120, 1), line('Ghee', 'DAI-001', '0405', 1120, 1)]
    },
    expected: {
      subtotal: 2240, discount: 150, tax: 177.65, cgst: 88.83, sgst: 88.82, total: 2267.65,
      rows: [
        { name: 'Groundnut Oil', sku: 'OIL-002', hsn: '1508', qty: 1, price: 1120, gstPercent: 5, line: 1120, lineTax: 52.25 },
        { name: 'Ghee', sku: 'DAI-001', hsn: '0405', qty: 1, price: 1120, gstPercent: 12, line: 1120, lineTax: 125.4 }
      ]
    }
  },
  {
    name: 'CURRENT BEHAVIOUR: order #1008 all-18% lines without coupon match checkout',
    order: {
      id: 1008,
      coupon: '',
      items: [line('Tea', 'BEV-001', '0902', 500, 1), line('Coffee', 'BEV-002', '0901', 100, 1)]
    },
    expected: {
      subtotal: 600, discount: 0, tax: 108, cgst: 54, sgst: 54, total: 708,
      rows: [
        { name: 'Tea', sku: 'BEV-001', hsn: '0902', qty: 1, price: 500, gstPercent: 18, line: 500, lineTax: 90 },
        { name: 'Coffee', sku: 'BEV-002', hsn: '0901', qty: 1, price: 100, gstPercent: 18, line: 100, lineTax: 18 }
      ]
    }
  }
];

for (const sample of cases) {
  test(sample.name, () => {
    const checkout = pricing.computeTotals(sample.order.items, sample.order.coupon);
    const printed = invoice.computeInvoiceFigures(sample.order);

    assert.equal(typeof checkout.total, 'number');
    assert.deepEqual(printed, sample.expected);
  });
}

for (const sample of cases) {
  test(`FIXED BEHAVIOUR: order #${sample.order.id} invoice matches checkout GST and total`, () => {
    const checkout = pricing.computeTotals(sample.order.items, sample.order.coupon);
    const printed = invoice.computeInvoiceFigures(sample.order);

    assert.equal(printed.subtotal, checkout.subtotal);
    assert.equal(printed.discount, checkout.discount);
    assert.equal(printed.tax, checkout.tax);
    assert.equal(printed.cgst, checkout.cgst);
    assert.equal(printed.sgst, checkout.sgst);
    assert.equal(printed.total, checkout.total);
    assert.deepEqual(printed.rows.map((row) => ({ gstPercent: row.gstPercent, lineTax: row.lineTax })),
      checkout.lines.map((row) => ({ gstPercent: row.gstPercent, lineTax: row.tax })));
  });
}
