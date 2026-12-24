const { test } = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Synthetic order lines mirror checkout snapshots. Only the explicit-rate case sets gstRate.
const mixedSlabs = {
  id: 1001,
  coupon: '',
  items: [
    { id: 1, name: 'Rice', sku: 'RICE', price: 100, qty: 2, hsn: '1006' },
    { id: 2, name: 'Ghee', sku: 'GHEE', price: 200, qty: 1, hsn: '0405' }
  ]
};

const save10 = {
  id: 1002,
  coupon: 'SAVE10',
  items: [
    { id: 2, name: 'Ghee', sku: 'GHEE', price: 300, qty: 2, hsn: '0405', gstRate: 12 }
  ]
};

const cappedSave10 = {
  id: 1004,
  coupon: 'SAVE10',
  items: [
    { id: 1, name: 'Rice', sku: 'RICE', price: 560, qty: 4, hsn: '1006' }
  ]
};

const all18 = {
  id: 1008,
  coupon: '',
  items: [
    { id: 3, name: 'Tea', sku: 'TEA', price: 150, qty: 2, hsn: '0902' },
    { id: 4, name: 'Coffee', sku: 'COFFEE', price: 200, qty: 1, hsn: '0901' }
  ]
};

function totals({ subtotal, discount, tax, cgst, sgst, total }) {
  return { subtotal, discount, tax, cgst, sgst, total };
}

function invoiceLines(figures) {
  return figures.rows.map(({ hsn, gstPercent, line, lineTax }) => [hsn, gstPercent, line, lineTax]);
}

test('#1001 uses the 5% and 12% HSN slabs without a rate override', () => {
  const figures = invoice.computeInvoiceFigures(mixedSlabs);
  const checkout = pricing.computeTotals(mixedSlabs.items, mixedSlabs.coupon);

  assert.deepEqual(totals(figures), {
    subtotal: 400, discount: 0, tax: 34, cgst: 17, sgst: 17, total: 434
  });
  assert.deepEqual(invoiceLines(figures), [['1006', 5, 200, 10], ['0405', 12, 200, 24]]);
  assert.deepEqual(totals(figures), totals(checkout));
});

test('#1002 applies SAVE10 before computing GST', () => {
  const figures = invoice.computeInvoiceFigures(save10);
  const checkout = pricing.computeTotals(save10.items, save10.coupon);

  assert.deepEqual(totals(figures), {
    subtotal: 600, discount: 60, tax: 64.8, cgst: 32.4, sgst: 32.4, total: 604.8
  });
  assert.deepEqual(invoiceLines(figures), [['0405', 12, 600, 64.8]]);
  assert.deepEqual(totals(figures), totals(checkout));
});

test('#1004 applies the ₹150 SAVE10 cap on a ₹2,240 subtotal', () => {
  const figures = invoice.computeInvoiceFigures(cappedSave10);
  const checkout = pricing.computeTotals(cappedSave10.items, cappedSave10.coupon);

  assert.deepEqual(totals(figures), {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5
  });
  assert.deepEqual(invoiceLines(figures), [['1006', 5, 2240, 104.5]]);
  assert.deepEqual(totals(figures), totals(checkout));
});

test('CURRENT BEHAVIOUR: #1008 all-18% lines without a coupon match checkout', () => {
  const figures = invoice.computeInvoiceFigures(all18);
  const checkout = pricing.computeTotals(all18.items, all18.coupon);

  assert.deepEqual(totals(figures), {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590
  });
  assert.deepEqual(invoiceLines(figures), [['0902', 18, 300, 54], ['0901', 18, 200, 36]]);
  assert.deepEqual(totals(figures), totals(checkout));
});


test('capped mixed-slab invoice matches checkout per line and in the printed totals', () => {
  const items = [
    { id: 1, name: 'Rice', sku: 'RICE', price: 500, qty: 2, hsn: '1006' },
    { id: 2, name: 'Ghee', sku: 'GHEE', price: 620, qty: 2, hsn: '0405' }
  ];
  const coupon = 'SAVE10';
  const checkout = pricing.computeTotals(items, coupon);
  const order = { id: 1010, items, coupon, total: checkout.total };
  const figures = invoice.computeInvoiceFigures(order);

  assert.deepEqual(totals(checkout), {
    subtotal: 2240, discount: 150, tax: 185.49, cgst: 92.75, sgst: 92.74, total: 2275.49
  });
  assert.deepEqual(totals(figures), totals(checkout));
  assert.deepEqual(invoiceLines(figures), [['1006', 5, 1000, 46.65], ['0405', 12, 1240, 138.84]]);

  const html = invoice.render(order);
  assert.match(html, /5%<\/td><td class="r">₹46\.65/);
  assert.match(html, /12%<\/td><td class="r">₹138\.84/);
  assert.match(html, /₹2275\.49/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});


test('reprints keep the saved discount after the coupon expires', () => {
  const items = [
    { id: 1, name: 'Rice', price: 500, qty: 2, hsn: '1006' }
  ];
  const order = { id: 1011, items, coupon: 'DIWALI20', discount: 200, total: 840 };

  const checkout = pricing.computeTotals(items, order.coupon);
  assert.equal(checkout.discount, 0);
  assert.equal(checkout.total, 1050);

  const figures = invoice.computeInvoiceFigures(order);
  assert.equal(figures.discount, order.discount);
  assert.equal(figures.tax, 40);
  assert.equal(figures.total, order.total);

  const html = invoice.render(order);
  assert.match(html, /-₹200\.00/);
  assert.match(html, /₹840\.00/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});
