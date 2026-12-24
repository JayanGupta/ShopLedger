const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: '#1001-style mixed slabs print at 5% and 12%',
    items: [
      { name: 'Toor dal', hsn: '0713', price: 165, qty: 2 },
      { name: 'Ghee', hsn: '0405', price: 450, qty: 1 }
    ],
    coupon: '',
    billed: { subtotal: 780, discount: 0, tax: 70.5, cgst: 35.25, sgst: 35.25, total: 850.5 },
    printed: { subtotal: 780, discount: 0, tax: 70.5, cgst: 35.25, sgst: 35.25, total: 850.5 },
    printedLines: [[5, 16.5], [12, 54]]
  },
  {
    name: '#1002 SAVE10 reduces the taxable amount before GST',
    items: [
      { name: 'Rice', hsn: '1006', price: 640, qty: 1 },
      { name: 'Sunflower oil', hsn: '1512', price: 190, qty: 2 }
    ],
    coupon: 'SAVE10',
    billed: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 },
    printed: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 },
    printedLines: [[5, 28.8], [5, 17.1]]
  },
  {
    name: '#1004 SAVE10 on ₹2,240 is capped at ₹150 on the invoice',
    items: [{ name: 'Groundnut oil', hsn: '1508', price: 1120, qty: 2 }],
    coupon: 'SAVE10',
    billed: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
    printed: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
    printedLines: [[5, 104.5]]
  },
  {
    name: '#1008 all-18% order without a coupon matches checkout',
    items: [
      { name: 'Tea', hsn: '0902', price: 140, qty: 1 },
      { name: 'Sherbet', hsn: '2106', price: 180, qty: 2 }
    ],
    coupon: '',
    billed: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    printed: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    printedLines: [[18, 25.2], [18, 64.8]]
  }
];

function totals({ subtotal, discount, tax, cgst, sgst, total }) {
  return { subtotal, discount, tax, cgst, sgst, total };
}

// Checkout snapshots HSN on each line and leaves gstRate unset.
for (const { name, items, coupon, billed, printed, printedLines } of cases) {
  test(name, () => {
    const checkout = pricing.computeTotals(items, coupon);
    const order = { items, coupon, ...totals(checkout) };
    const figures = invoice.computeInvoiceFigures(order);

    assert.deepEqual(totals(checkout), billed);
    assert.deepEqual(totals(figures), printed);
    assert.deepEqual(figures.rows.map(row => [row.gstPercent, row.lineTax]), printedLines);
  });
}

test('invoice matches checkout for mixed slabs and a capped SAVE10 coupon', () => {
  const items = [
    { name: 'Groundnut oil', hsn: '1508', price: 1120, qty: 2 },
    { name: 'Butter', hsn: '0405', price: 260, qty: 1 }
  ];
  const coupon = 'SAVE10';
  const checkout = pricing.computeTotals(items, coupon);
  const figures = invoice.computeInvoiceFigures({ items, coupon, ...totals(checkout) });

  assert.deepEqual(totals(checkout), {
    subtotal: 2500,
    discount: 150,
    tax: 134.61,
    cgst: 67.31,
    sgst: 67.30,
    total: 2484.61
  });
  assert.deepEqual(totals(figures), totals(checkout));
  assert.deepEqual(figures.rows.map(row => [row.hsn, row.gstPercent, row.lineTax]), [
    ['1508', 5, 105.28],
    ['0405', 12, 29.33]
  ]);
});
