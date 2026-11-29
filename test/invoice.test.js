const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: 'CURRENT BEHAVIOUR: #1001 invoice applies 5% and 12% HSN slabs',
    id: 1001,
    coupon: '',
    items: [
      { id: 1, name: 'Rice', sku: 'RICE', price: 100, qty: 2, hsn: '1006', gstRate: undefined },
      { id: 2, name: 'Ghee', sku: 'GHEE', price: 100, qty: 1, hsn: '0405', gstRate: undefined }
    ],
    checkout: { subtotal: 300, discount: 0, tax: 22, cgst: 11, sgst: 11, total: 322 },
    invoice: { subtotal: 300, discount: 0, tax: 22, cgst: 11, sgst: 11, total: 322 },
    rows: [
      { name: 'Rice', sku: 'RICE', hsn: '1006', qty: 2, price: 100, gstPercent: 5, line: 200, lineTax: 10 },
      { name: 'Ghee', sku: 'GHEE', hsn: '0405', qty: 1, price: 100, gstPercent: 12, line: 100, lineTax: 12 }
    ]
  },
  {
    name: 'CURRENT BEHAVIOUR: #1002 SAVE10 discounts the invoice before tax',
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Rice', sku: 'RICE', price: 200, qty: 2, hsn: '1006', gstRate: undefined },
      { id: 2, name: 'Ghee', sku: 'GHEE', price: 200, qty: 1, hsn: '0405', gstRate: undefined }
    ],
    checkout: { subtotal: 600, discount: 60, tax: 39.6, cgst: 19.8, sgst: 19.8, total: 579.6 },
    invoice: { subtotal: 600, discount: 60, tax: 39.6, cgst: 19.8, sgst: 19.8, total: 579.6 },
    rows: [
      { name: 'Rice', sku: 'RICE', hsn: '1006', qty: 2, price: 200, gstPercent: 5, line: 400, lineTax: 18 },
      { name: 'Ghee', sku: 'GHEE', hsn: '0405', qty: 1, price: 200, gstPercent: 12, line: 200, lineTax: 21.6 }
    ]
  },
  {
    name: 'CURRENT BEHAVIOUR: #1004 invoice applies SAVE10 cap on 2240 subtotal',
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Rice', sku: 'RICE', price: 500, qty: 2, hsn: '1006', gstRate: undefined },
      { id: 2, name: 'Ghee', sku: 'GHEE', price: 620, qty: 2, hsn: '0405', gstRate: undefined }
    ],
    checkout: { subtotal: 2240, discount: 150, tax: 185.49, cgst: 92.75, sgst: 92.74, total: 2275.49 },
    invoice: { subtotal: 2240, discount: 150, tax: 185.49, cgst: 92.75, sgst: 92.74, total: 2275.49 },
    rows: [
      { name: 'Rice', sku: 'RICE', hsn: '1006', qty: 2, price: 500, gstPercent: 5, line: 1000, lineTax: 46.65 },
      { name: 'Ghee', sku: 'GHEE', hsn: '0405', qty: 2, price: 620, gstPercent: 12, line: 1240, lineTax: 138.84 }
    ]
  },
  {
    name: 'CURRENT BEHAVIOUR: #1008 all 18% without coupon matches checkout',
    id: 1008,
    coupon: '',
    items: [
      { id: 3, name: 'Tea', sku: 'TEA', price: 200, qty: 2, hsn: '0902', gstRate: undefined },
      { id: 4, name: 'Coffee', sku: 'COFFEE', price: 100, qty: 1, hsn: '0901', gstRate: 18 }
    ],
    checkout: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    invoice: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    rows: [
      { name: 'Tea', sku: 'TEA', hsn: '0902', qty: 2, price: 200, gstPercent: 18, line: 400, lineTax: 72 },
      { name: 'Coffee', sku: 'COFFEE', hsn: '0901', qty: 1, price: 100, gstPercent: 18, line: 100, lineTax: 18 }
    ]
  }
];

test('invoice matches checkout totals and per-line GST after capped pre-tax discounts', () => {
  for (const fixture of cases) {
    const checkout = pricing.computeTotals(fixture.items, fixture.coupon);
    const figures = invoice.computeInvoiceFigures({
      id: fixture.id,
      items: fixture.items,
      coupon: fixture.coupon,
      total: checkout.total
    });

    for (const field of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
      assert.equal(figures[field], checkout[field], '#' + fixture.id + ' ' + field);
    }
    assert.deepEqual(
      figures.rows.map(row => ({ gstPercent: row.gstPercent, lineTax: row.lineTax })),
      checkout.lines.map(line => ({ gstPercent: line.gstPercent, lineTax: line.tax })),
      '#' + fixture.id + ' per-line GST'
    );
  }
});

for (const fixture of cases) {
  test(fixture.name, () => {
    const order = { id: fixture.id, items: fixture.items, coupon: fixture.coupon };
    const checkout = pricing.computeTotals(order.items, order.coupon);
    order.total = checkout.total;

    const figures = invoice.computeInvoiceFigures(order);

    for (const [field, expected] of Object.entries(fixture.checkout)) {
      assert.equal(checkout[field], expected, 'checkout ' + field);
    }
    assert.deepEqual(figures, { ...fixture.invoice, rows: fixture.rows });
  });
}
