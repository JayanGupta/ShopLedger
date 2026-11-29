const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Synthetic fixtures use the order scenarios, without loading stored orders.
// Where gstRate is absent, the rate is resolved from HSN.
const cases = [
  {
    name: '#1001 invoice uses the 5% and 12% HSN slabs',
    order: {
      coupon: '',
      items: [
        { name: 'Rice', hsn: '1006', price: 100, qty: 2 },
        { name: 'Ghee', hsn: '0405', price: 300, qty: 1 },
      ],
    },
    expectedInvoice: { subtotal: 500, discount: 0, tax: 46, cgst: 23, sgst: 23, total: 546 },
    expectedRows: [
      { gstPercent: 5, line: 200, lineTax: 10 },
      { gstPercent: 12, line: 300, lineTax: 36 },
    ],
    expectedCheckout: { discount: 0, tax: 46, total: 546 },
  },
  {
    name: '#1002 invoice applies SAVE10 before GST',
    order: {
      coupon: 'SAVE10',
      items: [{ name: 'Tea', hsn: '0902', gstRate: 18, price: 300, qty: 2 }],
    },
    expectedInvoice: { subtotal: 600, discount: 60, tax: 97.2, cgst: 48.6, sgst: 48.6, total: 637.2 },
    expectedRows: [{ gstPercent: 18, line: 600, lineTax: 97.2 }],
    expectedCheckout: { discount: 60, tax: 97.2, total: 637.2 },
  },
  {
    name: '#1004 invoice applies the SAVE10 cap on Rs 2,240',
    order: {
      coupon: 'SAVE10',
      items: [{ name: 'Coffee', hsn: '0901', price: 560, qty: 4 }],
    },
    expectedInvoice: {
      subtotal: 2240, discount: 150, tax: 376.2, cgst: 188.1, sgst: 188.1, total: 2466.2,
    },
    expectedRows: [{ gstPercent: 18, line: 2240, lineTax: 376.2 }],
    expectedCheckout: { discount: 150, tax: 376.2, total: 2466.2 },
  },
  {
    name: 'CURRENT BEHAVIOUR: #1008 all-18% order without a coupon matches checkout',
    order: {
      coupon: '',
      items: [
        { name: 'Tea', hsn: '0902', price: 100, qty: 2 },
        { name: 'Coffee', hsn: '0901', price: 300, qty: 1 },
      ],
    },
    expectedInvoice: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    expectedRows: [
      { gstPercent: 18, line: 200, lineTax: 36 },
      { gstPercent: 18, line: 300, lineTax: 54 },
    ],
    expectedCheckout: { discount: 0, tax: 90, total: 590 },
  },
];

for (const { name, order, expectedInvoice, expectedRows, expectedCheckout } of cases) {
  test(name, () => {
    const { rows, ...figures } = invoice.computeInvoiceFigures(order);
    const { discount, tax, total } = pricing.computeTotals(order.items, order.coupon);

    assert.deepStrictEqual(figures, expectedInvoice);
    assert.deepStrictEqual(
      rows.map(({ gstPercent, line, lineTax }) => ({ gstPercent, line, lineTax })),
      expectedRows,
    );
    assert.deepStrictEqual({ discount, tax, total }, expectedCheckout);
  });
}

test('invoice matches checkout for mixed HSN slabs and a capped coupon', () => {
  const items = [
    { name: 'Rice', hsn: '1006', price: 560, qty: 2 },
    { name: 'Ghee', hsn: '0405', price: 1120, qty: 1 },
  ];
  const coupon = 'SAVE10';
  const checkout = pricing.computeTotals(items, coupon);
  const figures = invoice.computeInvoiceFigures({ items, coupon });

  assert.deepStrictEqual(
    {
      subtotal: figures.subtotal,
      discount: figures.discount,
      tax: figures.tax,
      cgst: figures.cgst,
      sgst: figures.sgst,
      total: figures.total,
    },
    { subtotal: 2240, discount: 150, tax: 177.65, cgst: 88.83, sgst: 88.82, total: 2267.65 },
  );
  assert.equal(figures.subtotal, checkout.subtotal);
  assert.equal(figures.discount, checkout.discount);
  assert.equal(figures.tax, checkout.tax);
  assert.equal(figures.total, checkout.total);
  assert.deepStrictEqual(
    figures.rows.map(({ gstPercent, lineTax }) => ({ gstPercent, lineTax })),
    [{ gstPercent: 5, lineTax: 52.25 }, { gstPercent: 12, lineTax: 125.4 }],
  );

  // DIWALI20 is inactive now. Reprinting a saved order still uses its billed discount.
  const reprint = invoice.computeInvoiceFigures({
    items,
    coupon: 'DIWALI20',
    subtotal: 2240,
    discount: 250,
    tax: 169.15,
    total: 2159.15,
  });
  assert.equal(reprint.subtotal, 2240);
  assert.equal(reprint.discount, 250);
  assert.equal(reprint.tax, 169.15);
  assert.equal(reprint.total, 2159.15);
  assert.deepStrictEqual(reprint.rows.map(({ lineTax }) => lineTax), [49.75, 119.4]);

  const historicalOrder = {
    items: [{ name: 'Ghee', hsn: '0405', price: 100, qty: 1 }],
    subtotal: 100,
    discount: 0,
    tax: 5,
    total: 105,
  };
  assert.equal(invoice.computeInvoiceFigures(historicalOrder).tax, 12);
  const html = invoice.render(historicalOrder);
  assert.match(html, /Total GST\)<\/td><td class="r">₹5\.00/);
  assert.match(html, /Invoice Total<\/td><td class="r">₹105\.00/);
  assert.match(html, /enough detail to reconstruct the billed GST by line/);
  assert.doesNotMatch(html, /<td class="r">12%<\/td>/);
});
