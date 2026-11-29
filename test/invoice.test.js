const { test } = require('node:test');
const assert = require('node:assert').strict;
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: '#1001 uses the 5% and 12% HSN slabs without a coupon',
    order: {
      coupon: '',
      items: [
        { name: 'Rice', price: 200, qty: 2, hsn: '1006', gstRate: undefined },
        { name: 'Ghee', price: 250, qty: 1, hsn: '0405', gstRate: undefined },
      ],
    },
    expectedInvoice: {
      subtotal: 650,
      discount: 0,
      tax: 50,
      cgst: 25,
      sgst: 25,
      total: 700,
      lineGst: [
        { gstPercent: 5, lineTax: 20 },
        { gstPercent: 12, lineTax: 30 },
      ],
    },
    expectedCheckout: { discount: 0, tax: 50, total: 700 },
  },
  {
    name: '#1002 applies SAVE10 before GST',
    order: {
      coupon: 'SAVE10',
      items: [
        { name: 'Rice', price: 200, qty: 2, hsn: '1006', gstRate: 5 },
        { name: 'Ghee', price: 400, qty: 1, hsn: '0405', gstRate: 12 },
      ],
    },
    expectedInvoice: {
      subtotal: 800,
      discount: 80,
      tax: 61.20,
      cgst: 30.60,
      sgst: 30.60,
      total: 781.20,
      lineGst: [
        { gstPercent: 5, lineTax: 18 },
        { gstPercent: 12, lineTax: 43.20 },
      ],
    },
    expectedCheckout: { discount: 80, tax: 61.20, total: 781.20 },
  },
  {
    name: '#1004 caps SAVE10 at 150 before GST',
    order: {
      coupon: 'SAVE10',
      items: [
        { name: 'Groundnut oil', price: 1120, qty: 2, hsn: '1508', gstRate: 5 },
      ],
    },
    expectedInvoice: {
      subtotal: 2240,
      discount: 150,
      tax: 104.50,
      cgst: 52.25,
      sgst: 52.25,
      total: 2194.50,
      lineGst: [{ gstPercent: 5, lineTax: 104.50 }],
    },
    expectedCheckout: { discount: 150, tax: 104.50, total: 2194.50 },
  },
  {
    name: '#1008 matches checkout for 18% items without a coupon',
    order: {
      coupon: '',
      items: [
        { name: 'Tea', price: 142.50, qty: 2, hsn: '0902', gstRate: 18 },
        { name: 'Coffee', price: 110.50, qty: 1, hsn: '0901', gstRate: 18 },
      ],
    },
    expectedInvoice: {
      subtotal: 395.50,
      discount: 0,
      tax: 71.19,
      cgst: 35.60,
      sgst: 35.59,
      total: 466.69,
      lineGst: [
        { gstPercent: 18, lineTax: 51.30 },
        { gstPercent: 18, lineTax: 19.89 },
      ],
    },
    expectedCheckout: { discount: 0, tax: 71.19, total: 466.69 },
  },
];

for (const { name, order, expectedInvoice, expectedCheckout } of cases) {
  test('CURRENT BEHAVIOUR: ' + name, () => {
    const { rows, ...invoiceTotals } = invoice.computeInvoiceFigures(order);
    const { discount, tax, total } = pricing.computeTotals(order.items, order.coupon);

    assert.deepEqual({
      ...invoiceTotals,
      lineGst: rows.map(({ gstPercent, lineTax }) => ({ gstPercent, lineTax })),
    }, expectedInvoice);
    assert.deepEqual({ discount, tax, total }, expectedCheckout);
  });
}

test('invoice matches checkout for mixed HSN slabs and a capped coupon', () => {
  const order = {
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 560, qty: 3, hsn: '1006' },
      { name: 'Ghee', price: 560, qty: 1, hsn: '0405' },
    ],
  };

  const { rows, ...totals } = invoice.computeInvoiceFigures(order);

  assert.deepEqual({
    ...totals,
    lineGst: rows.map(({ gstPercent, lineTax }) => ({ gstPercent, lineTax })),
  }, {
    subtotal: 2240,
    discount: 150,
    tax: 141.08,
    cgst: 70.54,
    sgst: 70.54,
    total: 2231.08,
    lineGst: [
      { gstPercent: 5, lineTax: 78.38 },
      { gstPercent: 12, lineTax: 62.70 },
    ],
  });
});
