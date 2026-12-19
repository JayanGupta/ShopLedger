const assert = require('node:assert/strict');
const { test } = require('node:test');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const scenarios = [
  {
    name: '#1001 uses 5% and 12% HSN rates on the invoice',
    order: {
      id: 1001,
      coupon: '',
      items: [
        { name: 'Rice', price: 640, qty: 1, hsn: '1006', gstRate: undefined },
        { name: 'Ghee', price: 450, qty: 1, hsn: '0405', gstRate: undefined }
      ]
    },
    checkout: {
      subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176,
      lineGst: [[5, 32], [12, 54]]
    },
    invoice: {
      subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176,
      lineGst: [[5, 32], [12, 54]]
    }
  },
  {
    name: '#1002 applies SAVE10 before invoice GST',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        { name: 'Rice', price: 640, qty: 1, hsn: '1006', gstRate: undefined },
        { name: 'Sunflower oil', price: 190, qty: 2, hsn: '1512', gstRate: undefined }
      ]
    },
    checkout: {
      subtotal: 1020, discount: 102, tax: 45.90, cgst: 22.95, sgst: 22.95, total: 963.90,
      lineGst: [[5, 28.80], [5, 17.10]]
    },
    invoice: {
      subtotal: 1020, discount: 102, tax: 45.90, cgst: 22.95, sgst: 22.95, total: 963.90,
      lineGst: [[5, 28.80], [5, 17.10]]
    }
  },
  {
    name: '#1004 caps SAVE10 at ₹150 on the invoice',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [{ name: 'Groundnut oil', price: 1120, qty: 2, hsn: '1508', gstRate: undefined }]
    },
    checkout: {
      subtotal: 2240, discount: 150, tax: 104.50, cgst: 52.25, sgst: 52.25, total: 2194.50,
      lineGst: [[5, 104.50]]
    },
    invoice: {
      subtotal: 2240, discount: 150, tax: 104.50, cgst: 52.25, sgst: 52.25, total: 2194.50,
      lineGst: [[5, 104.50]]
    }
  },
  {
    name: '#1008 matches checkout with only 18% items and no coupon',
    order: {
      id: 1008,
      coupon: '',
      items: [
        { name: 'Tea', price: 140, qty: 2, hsn: '0902', gstRate: undefined },
        { name: 'Coffee', price: 310, qty: 1, hsn: '0901', gstRate: undefined }
      ]
    },
    checkout: {
      subtotal: 590, discount: 0, tax: 106.20, cgst: 53.10, sgst: 53.10, total: 696.20,
      lineGst: [[18, 50.40], [18, 55.80]]
    },
    invoice: {
      subtotal: 590, discount: 0, tax: 106.20, cgst: 53.10, sgst: 53.10, total: 696.20,
      lineGst: [[18, 50.40], [18, 55.80]]
    }
  }
];

function amountsWithLineGst(figures, lineGst) {
  const { subtotal, discount, tax, cgst, sgst, total } = figures;
  return { subtotal, discount, tax, cgst, sgst, total, lineGst };
}

for (const scenario of scenarios) {
  test(`CURRENT BEHAVIOUR: ${scenario.name}`, () => {
    const { order } = scenario;
    const checkout = pricing.computeTotals(order.items, order.coupon);
    const printed = invoice.computeInvoiceFigures(order);

    assert.deepEqual(
      amountsWithLineGst(checkout, checkout.lines.map(line => [line.gstPercent, line.tax])),
      scenario.checkout
    );
    assert.deepEqual(
      amountsWithLineGst(printed, printed.rows.map(row => [row.gstPercent, row.lineTax])),
      scenario.invoice
    );
  });
}

test('invoice matches checkout for mixed GST slabs and a capped coupon', () => {
  const order = {
    coupon: 'SAVE10',
    items: [
      { name: 'Groundnut oil', price: 1120, qty: 2, hsn: '1508', gstRate: undefined },
      { name: 'Ghee', price: 450, qty: 1, hsn: '0405', gstRate: undefined }
    ]
  };
  const expected = {
    subtotal: 2690, discount: 150, tax: 156.74, cgst: 78.37, sgst: 78.37, total: 2696.74,
    lineGst: [[5, 105.75], [12, 50.99]]
  };
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);

  assert.deepEqual(
    amountsWithLineGst(checkout, checkout.lines.map(line => [line.gstPercent, line.tax])),
    expected
  );
  assert.deepEqual(
    amountsWithLineGst(printed, printed.rows.map(row => [row.gstPercent, row.lineTax])),
    expected
  );
});
