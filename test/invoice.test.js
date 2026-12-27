const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Checkout saves HSN and price but does not save gstRate on new order lines.
const cases = [
  {
    id: 1001, coupon: '',
    items: [
      { id: 1, name: 'Rice', price: 400, qty: 1, hsn: '1006' },
      { id: 2, name: 'Ghee', price: 210, qty: 1, hsn: '0405' }
    ],
    invoice: { subtotal: 610, discount: 0, tax: 45.2, cgst: 22.6, sgst: 22.6, total: 655.2, rates: [5, 12], lineTax: [20, 25.2] },
    checkout: { discount: 0, tax: 45.2, total: 655.2 }
  },
  {
    id: 1002, coupon: 'SAVE10',
    items: [{ id: 3, name: 'Rice and oil', price: 1020, qty: 1, hsn: '1006' }],
    invoice: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9, rates: [5], lineTax: [45.9] },
    checkout: { discount: 102, tax: 45.9, total: 963.9 }
  },
  {
    id: 1004, coupon: 'SAVE10',
    items: [{ id: 4, name: 'Oil', price: 280, qty: 8, hsn: '1508' }],
    invoice: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, rates: [5], lineTax: [104.5] },
    checkout: { discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    id: 1008, coupon: '',
    items: [{ id: 5, name: 'Tea', price: 250, qty: 2, hsn: '0902' }],
    invoice: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590, rates: [18], lineTax: [90] },
    checkout: { discount: 0, tax: 90, total: 590 }
  }
];

for (const fixture of cases) {
  test('CURRENT BEHAVIOUR: invoice matches checkout figures for #' + fixture.id, () => {
    const order = { id: fixture.id, items: fixture.items, coupon: fixture.coupon };
    const actual = invoice.computeInvoiceFigures(order);
    const checkout = pricing.computeTotals(order.items, order.coupon);
    const { rows, ...figures } = actual;
    assert.deepEqual({ ...figures, rates: rows.map(row => row.gstPercent), lineTax: rows.map(row => row.lineTax) }, fixture.invoice);
    assert.deepEqual({ discount: checkout.discount, tax: checkout.tax, total: checkout.total }, fixture.checkout);
  });
}

test('Invoice matches checkout for mixed GST and capped SAVE10', () => {
  const order = {
    coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Rice', price: 1600, qty: 1, hsn: '1006' },
      { id: 2, name: 'Ghee', price: 640, qty: 1, hsn: '0405' }
    ]
  };
  const actual = invoice.computeInvoiceFigures(order);
  const expected = pricing.computeTotals(order.items, order.coupon);
  assert.deepEqual(
    { subtotal: actual.subtotal, discount: actual.discount, tax: actual.tax, cgst: actual.cgst, sgst: actual.sgst, total: actual.total,
      rates: actual.rows.map(row => row.gstPercent), lineTax: actual.rows.map(row => row.lineTax) },
    { subtotal: expected.subtotal, discount: expected.discount, tax: expected.tax, cgst: expected.cgst, sgst: expected.sgst, total: expected.total,
      rates: expected.lines.map(line => line.gstPercent), lineTax: expected.lines.map(line => line.tax) }
  );
});
