const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const orders = [
  {
    id: 1001,
    coupon: '',
    items: [
      { id: 8, sku: 'BEV-001', name: 'Assam CTC Masala Chai 250g', hsn: '0902', gstRate: 18, price: 140, qty: 2 },
      { id: 2, sku: 'GRN-002', name: 'Unpolished Toor Dal 1kg', hsn: '0713', gstRate: 5, price: 165, qty: 2 }
    ],
    invoiceFigures: { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 },
    billedTotal: 676.9
  },
  {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { id: 1, sku: 'GRN-001', name: 'Indrayani Basmati Rice 5kg', hsn: '1006', gstRate: 5, price: 640, qty: 1 },
      { id: 4, sku: 'OIL-001', name: 'Cold-Pressed Sunflower Oil 1L', hsn: '1512', gstRate: 5, price: 190, qty: 2 }
    ],
    invoiceFigures: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 },
    billedTotal: 963.9
  },
  {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { id: 5, sku: 'OIL-002', name: 'Cold-Pressed Groundnut Oil 5L', hsn: '1508', gstRate: 5, price: 1120, qty: 2 }
    ],
    invoiceFigures: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 },
    billedTotal: 2194.5
  },
  {
    id: 1008,
    coupon: '',
    items: [
      { id: 8, sku: 'BEV-001', name: 'Assam CTC Masala Chai 250g', hsn: '0902', gstRate: 18, price: 140, qty: 1 },
      { id: 12, sku: 'BEV-003', name: 'Kokum Sherbet Concentrate 750ml', hsn: '2106', gstRate: 18, price: 180, qty: 2 }
    ],
    invoiceFigures: { subtotal: 500, discount: 0, tax: 90, total: 590 },
    billedTotal: 590
  }
];

for (const order of orders) {
  test(`CURRENT BEHAVIOUR: invoice figures for order #${order.id}`, () => {
    const actual = invoice.computeInvoiceFigures(order);
    const checkout = pricing.computeTotals(order.items, order.coupon);

    assert.deepEqual(
      { subtotal: actual.subtotal, discount: actual.discount, tax: actual.tax, total: actual.total },
      order.invoiceFigures
    );
    assert.equal(checkout.total, order.billedTotal);
  });

  test(`invoice matches checkout totals and line GST for order #${order.id}`, () => {
    const actual = invoice.computeInvoiceFigures(order);
    const checkout = pricing.computeTotals(order.items, order.coupon);

    assert.equal(checkout.total, order.billedTotal);
    assert.deepEqual(
      { subtotal: actual.subtotal, discount: actual.discount, tax: actual.tax, cgst: actual.cgst, sgst: actual.sgst, total: actual.total },
      { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, cgst: checkout.cgst, sgst: checkout.sgst, total: checkout.total }
    );
    assert.deepEqual(actual.rows.map((row) => ({
      hsn: row.hsn,
      gstPercent: row.gstPercent,
      line: row.line,
      lineTax: row.lineTax
    })), checkout.lines.map((line) => ({
      hsn: line.hsn,
      gstPercent: line.gstPercent,
      line: line.gross,
      lineTax: line.tax
    })));
  });
}

test('invoice resolves HSN rates when stored items have no GST rate', () => {
  const items = [
    { id: 8, name: 'Assam CTC Masala Chai 250g', hsn: '0902', price: 140, qty: 2 },
    { id: 2, name: 'Unpolished Toor Dal 1kg', hsn: '0713', price: 165, qty: 2 }
  ];
  const actual = invoice.computeInvoiceFigures({ items, coupon: '' });
  const checkout = pricing.computeTotals(items, '');

  assert.deepEqual(actual.rows.map((row) => row.gstPercent), [18, 5]);
  assert.deepEqual(actual.rows.map((row) => row.lineTax), [50.4, 16.5]);
  assert.equal(actual.tax, checkout.tax);
  assert.equal(actual.total, 676.9);
  assert.equal(actual.total, checkout.total);
});
