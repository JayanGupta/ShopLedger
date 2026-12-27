const assert = require('node:assert/strict');
const test = require('node:test');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: 'order #1001: 5% and 18% HSN items, no coupon',
    items: [
      { name: 'Assam CTC Masala Chai 250g', sku: 'BEV-001', price: 140, qty: 2, hsn: '0902', gstRate: null },
      { name: 'Unpolished Toor Dal 1kg', sku: 'GRN-002', price: 165, qty: 2, hsn: '0713', gstRate: null }
    ],
    coupon: '',
    checkout: { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 },
    expectedInvoice: { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 },
    expectedGstPercents: [18, 5]
  },
  {
    name: 'order #1002: SAVE10 on 5% HSN items',
    items: [
      { name: 'Indrayani Basmati Rice 5kg', sku: 'GRN-001', price: 640, qty: 1, hsn: '1006', gstRate: null },
      { name: 'Cold-Pressed Sunflower Oil 1L', sku: 'OIL-001', price: 190, qty: 2, hsn: '1512', gstRate: null }
    ],
    coupon: 'SAVE10',
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 },
    expectedInvoice: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 },
    expectedGstPercents: [5, 5]
  },
  {
    name: 'order #1004: SAVE10 cap on ₹2,240 of 5% HSN items',
    items: [
      { name: 'Cold-Pressed Groundnut Oil 5L', sku: 'OIL-002', price: 1120, qty: 2, hsn: '1508', gstRate: null }
    ],
    coupon: 'SAVE10',
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 },
    expectedInvoice: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 },
    expectedGstPercents: [5]
  },
  {
    name: 'order #1008: all 18% HSN items, no coupon',
    items: [
      { name: 'Assam CTC Masala Chai 250g', sku: 'BEV-001', price: 140, qty: 1, hsn: '0902', gstRate: null },
      { name: 'Kokum Sherbet Concentrate 750ml', sku: 'BEV-003', price: 180, qty: 2, hsn: '2106', gstRate: null }
    ],
    coupon: '',
    checkout: { subtotal: 500, discount: 0, tax: 90, total: 590 },
    expectedInvoice: { subtotal: 500, discount: 0, tax: 90, total: 590 },
    expectedGstPercents: [18, 18]
  }
];

for (const scenario of cases) {
  test(`CURRENT BEHAVIOUR: ${scenario.name}`, () => {
    const order = { items: scenario.items, coupon: scenario.coupon };
    const invoiceFigures = invoice.computeInvoiceFigures(order);
    const checkoutFigures = pricing.computeTotals(scenario.items, scenario.coupon);

    assert.deepEqual(
      {
        subtotal: checkoutFigures.subtotal,
        discount: checkoutFigures.discount,
        tax: checkoutFigures.tax,
        total: checkoutFigures.total
      },
      scenario.checkout,
      'checkout reference figures'
    );
    assert.deepEqual(
      {
        subtotal: invoiceFigures.subtotal,
        discount: invoiceFigures.discount,
        tax: invoiceFigures.tax,
        total: invoiceFigures.total
      },
      scenario.expectedInvoice,
      'invoice figures as currently computed'
    );
    assert.deepEqual(
      invoiceFigures.rows.map((row) => row.gstPercent),
      scenario.expectedGstPercents
    );
  });
}

test('invoice uses checkout GST slabs and discount-before-tax totals', () => {
  for (const scenario of cases) {
    const invoiceFigures = invoice.computeInvoiceFigures({
      items: scenario.items,
      coupon: scenario.coupon
    });
    const checkoutFigures = pricing.computeTotals(scenario.items, scenario.coupon);

    assert.deepEqual(
      {
        subtotal: invoiceFigures.subtotal,
        discount: invoiceFigures.discount,
        tax: invoiceFigures.tax,
        total: invoiceFigures.total
      },
      {
        subtotal: checkoutFigures.subtotal,
        discount: checkoutFigures.discount,
        tax: checkoutFigures.tax,
        total: checkoutFigures.total
      },
      scenario.name
    );
    assert.deepEqual(
      invoiceFigures.rows.map((row) => ({ gstPercent: row.gstPercent, lineTax: row.lineTax })),
      checkoutFigures.lines.map((line) => ({ gstPercent: line.gstPercent, lineTax: line.tax })),
      `${scenario.name}: per-line GST`
    );
  }
});
