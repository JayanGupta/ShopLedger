const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function assertFigures({ items, coupon, expectedInvoice, expectedCheckout, expectedRows }) {
  const { rows, ...invoiceTotals } = invoice.computeInvoiceFigures({ items, coupon });
  const { lines, ...checkoutTotals } = pricing.computeTotals(items, coupon);

  assert.deepEqual(invoiceTotals, expectedInvoice);
  assert.deepEqual(checkoutTotals, expectedCheckout);
  assert.deepEqual(
    rows.map(({ gstPercent, line, lineTax }) => ({ gstPercent, line, lineTax })),
    expectedRows
  );
}

test('CURRENT BEHAVIOUR: #1001 invoice uses the 5% and 12% HSN slabs', () => {
  // Checkout saves HSN but omits gstRate.
  assertFigures({
    items: [
      { name: 'Toor dal', hsn: '0713', price: 165, qty: 2 },
      { name: 'Ghee', hsn: '0405', price: 280, qty: 1 }
    ],
    coupon: '',
    expectedInvoice: { subtotal: 610, discount: 0, tax: 50.1, cgst: 25.05, sgst: 25.05, total: 660.1 },
    expectedCheckout: { subtotal: 610, discount: 0, taxable: 610, tax: 50.1, cgst: 25.05, sgst: 25.05, total: 660.1 },
    expectedRows: [
      { gstPercent: 5, line: 330, lineTax: 16.5 },
      { gstPercent: 12, line: 280, lineTax: 33.6 }
    ]
  });
});

test('CURRENT BEHAVIOUR: #1002 invoice applies SAVE10 before GST', () => {
  assertFigures({
    items: [
      { name: 'Rice', hsn: '1006', price: 640, qty: 1 },
      { name: 'Sunflower oil', hsn: '1512', price: 190, qty: 2 }
    ],
    coupon: 'SAVE10',
    expectedInvoice: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 },
    expectedCheckout: { subtotal: 1020, discount: 102, taxable: 918, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 },
    expectedRows: [
      { gstPercent: 5, line: 640, lineTax: 28.8 },
      { gstPercent: 5, line: 380, lineTax: 17.1 }
    ]
  });
});

test('CURRENT BEHAVIOUR: #1004 invoice honors the SAVE10 cap on ₹2,240', () => {
  assertFigures({
    items: [{ name: 'Rice', hsn: '1006', price: 560, qty: 4 }],
    coupon: 'SAVE10',
    expectedInvoice: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
    expectedCheckout: { subtotal: 2240, discount: 150, taxable: 2090, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
    expectedRows: [{ gstPercent: 5, line: 2240, lineTax: 104.5 }]
  });
});

test('CURRENT BEHAVIOUR: #1008 invoice matches checkout for 18% lines without a coupon', () => {
  assertFigures({
    items: [
      { name: 'Tea', hsn: '0902', price: 140, qty: 2 },
      { name: 'Coffee', hsn: '0901', gstRate: 18, price: 300, qty: 1 }
    ],
    coupon: '',
    expectedInvoice: { subtotal: 580, discount: 0, tax: 104.4, cgst: 52.2, sgst: 52.2, total: 684.4 },
    expectedCheckout: { subtotal: 580, discount: 0, taxable: 580, tax: 104.4, cgst: 52.2, sgst: 52.2, total: 684.4 },
    expectedRows: [
      { gstPercent: 18, line: 280, lineTax: 50.4 },
      { gstPercent: 18, line: 300, lineTax: 54 }
    ]
  });
});

test('invoice matches checkout GST and totals for a capped coupon across mixed HSN slabs', () => {
  const items = [
    { name: 'Rice', hsn: '1006', price: 600, qty: 2 },
    { name: 'Ghee', hsn: '0405', price: 400, qty: 3 }
  ];
  const coupon = 'SAVE10';
  const billed = { subtotal: 2400, discount: 150, tax: 191.25, total: 2441.25 };
  assertFigures({
    items,
    coupon,
    expectedInvoice: { ...billed, cgst: 95.63, sgst: 95.62 },
    expectedCheckout: { ...billed, taxable: 2250, cgst: 95.63, sgst: 95.62 },
    expectedRows: [
      { gstPercent: 5, line: 1200, lineTax: 56.25 },
      { gstPercent: 12, line: 1200, lineTax: 135 }
    ]
  });

  // An old order can reference a coupon that is no longer configured.
  assert.deepEqual(
    invoice.computeInvoiceFigures({ items, coupon: 'RETIRED_COUPON', ...billed }),
    invoice.computeInvoiceFigures({ items, coupon, ...billed })
  );
});
