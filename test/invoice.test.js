'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// In-memory fixtures use the stated order IDs/scenarios and the fields these
// calculation functions consume. No application data file is accessed.
const cases = [
  {
    name: 'CURRENT BEHAVIOUR: #1001 mixed 5% and 12% GST without coupon',
    order: {
      id: 1001,
      coupon: '',
      items: [
        { name: 'Rice', sku: 'RICE-5', price: 100, qty: 1, hsn: '1006', gstRate: 5 },
        { name: 'Ghee', sku: 'GHEE-12', price: 100, qty: 1, hsn: '0405', gstRate: 12 }
      ]
    },
    expected: {
      subtotal: 200, discount: 0, tax: 17, cgst: 8.5, sgst: 8.5, total: 217,
      rows: [
        { name: 'Rice', sku: 'RICE-5', hsn: '1006', qty: 1, price: 100, gstPercent: 5, line: 100, lineTax: 5 },
        { name: 'Ghee', sku: 'GHEE-12', hsn: '0405', qty: 1, price: 100, gstPercent: 12, line: 100, lineTax: 12 }
      ]
    },
    expectedBilled: { subtotal: 200, discount: 0, tax: 17, total: 217 }
  },
  {
    name: 'CURRENT BEHAVIOUR: #1002 SAVE10 discount is applied before GST',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [{ name: 'Tea', sku: 'TEA-18', price: 1000, qty: 1, hsn: '0902', gstRate: 18 }]
    },
    expected: {
      subtotal: 1000, discount: 100, tax: 162, cgst: 81, sgst: 81, total: 1062,
      rows: [{ name: 'Tea', sku: 'TEA-18', hsn: '0902', qty: 1, price: 1000, gstPercent: 18, line: 1000, lineTax: 162 }]
    },
    expectedBilled: { subtotal: 1000, discount: 100, tax: 162, total: 1062 }
  },
  {
    name: 'CURRENT BEHAVIOUR: #1004 SAVE10 applies its ₹150 cap before GST',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [{ name: 'Tea bulk pack', sku: 'TEA-BULK', price: 2240, qty: 1, hsn: '0902', gstRate: 18 }]
    },
    expected: {
      subtotal: 2240, discount: 150, tax: 376.2, cgst: 188.1, sgst: 188.1, total: 2466.2,
      rows: [{ name: 'Tea bulk pack', sku: 'TEA-BULK', hsn: '0902', qty: 1, price: 2240, gstPercent: 18, line: 2240, lineTax: 376.2 }]
    },
    expectedBilled: { subtotal: 2240, discount: 150, tax: 376.2, total: 2466.2 }
  },
  {
    name: 'CURRENT BEHAVIOUR: #1008 all 18% GST without coupon',
    order: {
      id: 1008,
      coupon: '',
      items: [{ name: 'Coffee', sku: 'COFFEE-18', price: 1000, qty: 1, hsn: '0901', gstRate: 18 }]
    },
    expected: {
      subtotal: 1000, discount: 0, tax: 180, cgst: 90, sgst: 90, total: 1180,
      rows: [{ name: 'Coffee', sku: 'COFFEE-18', hsn: '0901', qty: 1, price: 1000, gstPercent: 18, line: 1000, lineTax: 180 }]
    },
    expectedBilled: { subtotal: 1000, discount: 0, tax: 180, total: 1180 }
  }
];

for (const scenario of cases) {
  test(scenario.name, () => {
    const invoiceFigures = invoice.computeInvoiceFigures(scenario.order);
    const billedFigures = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    // Pin invoice output and the corresponding billed totals for comparison.
    assert.deepEqual(invoiceFigures, scenario.expected);
    assert.deepEqual({
      subtotal: billedFigures.subtotal,
      discount: billedFigures.discount,
      tax: billedFigures.tax,
      total: billedFigures.total
    }, scenario.expectedBilled);
  });
}

test('invoice matches checkout with mixed HSN slabs and capped SAVE10', () => {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', sku: 'RICE-5', price: 1120, qty: 1, hsn: '1006' },
      { name: 'Ghee', sku: 'GHEE-12', price: 1120, qty: 1, hsn: '0405' }
    ]
  };

  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const billedFigures = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(invoiceFigures, {
    subtotal: 2240,
    discount: 150,
    tax: 177.65,
    cgst: 88.83,
    sgst: 88.82,
    total: 2267.65,
    rows: [
      { name: 'Rice', sku: 'RICE-5', hsn: '1006', qty: 1, price: 1120, gstPercent: 5, line: 1120, lineTax: 52.25 },
      { name: 'Ghee', sku: 'GHEE-12', hsn: '0405', qty: 1, price: 1120, gstPercent: 12, line: 1120, lineTax: 125.4 }
    ]
  });
  assert.deepEqual(
    [invoiceFigures.subtotal, invoiceFigures.discount, invoiceFigures.tax, invoiceFigures.total],
    [billedFigures.subtotal, billedFigures.discount, billedFigures.tax, billedFigures.total]
  );
});
