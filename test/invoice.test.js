const { deepStrictEqual } = require('node:assert');
const { test } = require('node:test');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: '#1001 HSN-only lines use the 12% and 5% slabs',
    coupon: '',
    items: [
      { name: 'Ghee', price: 280, qty: 1, hsn: '0405', gstRate: undefined },
      { name: 'Dal', price: 165, qty: 2, hsn: '0713', gstRate: undefined }
    ],
    invoiceTotals: { subtotal: 610, discount: 0, tax: 50.1, cgst: 25.05, sgst: 25.05, total: 660.1 },
    invoiceLines: [
      { gstPercent: 12, line: 280, lineTax: 33.6 },
      { gstPercent: 5, line: 330, lineTax: 16.5 }
    ],
    checkoutTotals: { subtotal: 610, discount: 0, tax: 50.1, cgst: 25.05, sgst: 25.05, total: 660.1 }
  },
  {
    name: '#1002 SAVE10 reduces the taxable amount',
    coupon: 'SAVE10',
    items: [{ name: 'Tea', price: 500, qty: 2, hsn: '0902', gstRate: 18 }],
    invoiceTotals: { subtotal: 1000, discount: 100, tax: 162, cgst: 81, sgst: 81, total: 1062 },
    invoiceLines: [{ gstPercent: 18, line: 1000, lineTax: 162 }],
    checkoutTotals: { subtotal: 1000, discount: 100, tax: 162, cgst: 81, sgst: 81, total: 1062 }
  },
  {
    name: '#1004 SAVE10 applies the checkout cap before GST',
    coupon: 'SAVE10',
    items: [{ name: 'Coffee', price: 224, qty: 10, hsn: '0901', gstRate: 18 }],
    invoiceTotals: { subtotal: 2240, discount: 150, tax: 376.2, cgst: 188.1, sgst: 188.1, total: 2466.2 },
    invoiceLines: [{ gstPercent: 18, line: 2240, lineTax: 376.2 }],
    checkoutTotals: { subtotal: 2240, discount: 150, tax: 376.2, cgst: 188.1, sgst: 188.1, total: 2466.2 }
  },
  {
    name: '#1008 all-18% lines match checkout',
    coupon: '',
    items: [
      { name: 'Tea', price: 300, qty: 2, hsn: '0902', gstRate: undefined },
      { name: 'Coffee', price: 150, qty: 3, hsn: '0901', gstRate: undefined }
    ],
    invoiceTotals: { subtotal: 1050, discount: 0, tax: 189, cgst: 94.5, sgst: 94.5, total: 1239 },
    invoiceLines: [
      { gstPercent: 18, line: 600, lineTax: 108 },
      { gstPercent: 18, line: 450, lineTax: 81 }
    ],
    checkoutTotals: { subtotal: 1050, discount: 0, tax: 189, cgst: 94.5, sgst: 94.5, total: 1239 }
  }
];

for (const { name, items, coupon, invoiceTotals, invoiceLines, checkoutTotals } of cases) {
  test(`CURRENT BEHAVIOUR: ${name}`, () => {
    const { rows, ...invoiceFigures } = invoice.computeInvoiceFigures({ items, coupon });
    const { lines, taxable, ...checkoutFigures } = pricing.computeTotals(items, coupon);

    deepStrictEqual(invoiceFigures, invoiceTotals, 'invoice totals and GST split');
    deepStrictEqual(
      rows.map(({ gstPercent, line, lineTax }) => ({ gstPercent, line, lineTax })),
      invoiceLines,
      'invoice GST per line'
    );
    deepStrictEqual(checkoutFigures, checkoutTotals, 'checkout totals and GST split');
  });
}

test('invoice matches checkout for mixed HSN slabs and capped SAVE10', () => {
  const items = [
    { name: 'Ghee', price: 280, qty: 4, hsn: '0405' },
    { name: 'Rice', price: 560, qty: 2, hsn: '1006' }
  ];
  const coupon = 'SAVE10';
  const { lines, taxable, ...checkoutFigures } = pricing.computeTotals(items, coupon);
  const { rows, ...invoiceFigures } = invoice.computeInvoiceFigures({ items, coupon });

  deepStrictEqual(checkoutFigures, {
    subtotal: 2240, discount: 150, tax: 177.65, cgst: 88.83, sgst: 88.82, total: 2267.65
  });
  deepStrictEqual(
    {
      ...invoiceFigures,
      lines: rows.map(({ gstPercent, line, lineTax }) => ({ gstPercent, gross: line, tax: lineTax }))
    },
    {
      ...checkoutFigures,
      lines: [
        { gstPercent: 12, gross: 1120, tax: 125.4 },
        { gstPercent: 5, gross: 1120, tax: 52.25 }
      ]
    }
  );
});
