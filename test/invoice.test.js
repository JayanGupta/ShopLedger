const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Checkout saves HSN on each line. Omit gstRate on those lines to exercise HSN lookup.
const mixedSlabOrder = {
  id: 1001,
  coupon: '',
  items: [
    { id: 1, sku: 'RICE', name: 'Rice', hsn: '1006', price: 90, qty: 1 },
    { id: 2, sku: 'GHEE', name: 'Ghee', hsn: '0405', price: 260, qty: 2 }
  ]
};

const save10Order = {
  id: 1002,
  coupon: 'SAVE10',
  items: [
    { id: 1, sku: 'RICE', name: 'Rice', hsn: '1006', price: 640, qty: 1 },
    { id: 4, sku: 'OIL', name: 'Sunflower oil', hsn: '1512', price: 190, qty: 2 }
  ]
};

const cappedOrder = {
  id: 1004,
  coupon: 'SAVE10',
  items: [
    { id: 5, sku: 'OIL', name: 'Groundnut oil', hsn: '1508', price: 280, qty: 8 }
  ]
};

const all18Order = {
  id: 1008,
  coupon: '',
  items: [
    { id: 8, sku: 'TEA', name: 'Tea', hsn: '0902', price: 300, qty: 1 },
    { id: 12, sku: 'SYRUP', name: 'Syrup', hsn: '2106', price: 100, qty: 2, gstRate: 18 }
  ]
};

function summary({ subtotal, discount, tax, cgst, sgst, total }) {
  return { subtotal, discount, tax, cgst, sgst, total };
}

function lineFigures(rows) {
  return rows.map(({ gstPercent, line, lineTax }) => ({ gstPercent, line, lineTax }));
}

test('#1001-style invoice uses the 5% and 12% HSN slabs', () => {
  const order = mixedSlabOrder;
  const figures = invoice.computeInvoiceFigures(order);
  const checkout = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(lineFigures(figures.rows), [
    { gstPercent: 5, line: 90, lineTax: 4.5 },
    { gstPercent: 12, line: 520, lineTax: 62.4 }
  ]);
  assert.deepEqual(summary(figures), summary(checkout));
  assert.deepEqual(summary(checkout), {
    subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9
  });
});

test('#1002-style invoice applies SAVE10 before GST', () => {
  const order = save10Order;
  const figures = invoice.computeInvoiceFigures(order);
  const checkout = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(lineFigures(figures.rows), [
    { gstPercent: 5, line: 640, lineTax: 28.8 },
    { gstPercent: 5, line: 380, lineTax: 17.1 }
  ]);
  assert.deepEqual(summary(figures), summary(checkout));
  assert.deepEqual(summary(checkout), {
    subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9
  });
});

test('#1004-style invoice enforces the SAVE10 cap', () => {
  const order = cappedOrder;
  const figures = invoice.computeInvoiceFigures(order);
  const checkout = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(lineFigures(figures.rows), [
    { gstPercent: 5, line: 2240, lineTax: 104.5 }
  ]);
  assert.deepEqual(summary(figures), summary(checkout));
  assert.deepEqual(summary(checkout), {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5
  });
});

test('#1008-style invoice matches all-18% checkout without a coupon', () => {
  const order = all18Order;
  const figures = invoice.computeInvoiceFigures(order);
  const checkout = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(lineFigures(figures.rows), [
    { gstPercent: 18, line: 300, lineTax: 54 },
    { gstPercent: 18, line: 200, lineTax: 36 }
  ]);
  assert.deepEqual(summary(figures), {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590
  });
  assert.deepEqual(summary(figures), summary(checkout));
});

test('invoice matches billed GST and totals for a capped coupon across HSN slabs', () => {
  const items = [
    save10Order.items[0],
    { id: 2, sku: 'GHEE', name: 'Ghee', hsn: '0405', price: 400, qty: 4 }
  ];
  const coupon = 'SAVE10';
  const checkout = pricing.computeTotals(items, coupon);
  const order = { ...checkout, id: 2001, items, coupon };
  const figures = invoice.computeInvoiceFigures(order);

  assert.deepEqual(summary(checkout), {
    subtotal: 2240, discount: 150, tax: 209, cgst: 104.5, sgst: 104.5, total: 2299
  });
  assert.deepEqual(summary(figures), summary(checkout));
  assert.deepEqual(lineFigures(figures.rows), [
    { gstPercent: 5, line: 640, lineTax: 29.86 },
    { gstPercent: 12, line: 1600, lineTax: 179.14 }
  ]);

  const html = invoice.render(order);
  assert.match(html, /CGST \+ SGST \(Total GST\)<\/td><td class="r">₹209\.00/);
  assert.match(html, /Coupon Discount \(SAVE10\)<\/td><td[^>]*>-₹150\.00/);
  assert.match(html, /Invoice Total<\/td><td class="r">₹2299\.00/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});
