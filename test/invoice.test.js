const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    id: 1001,
    items: [
      { name: 'Rice', price: 400, qty: 1, hsn: '1006' },
      { name: 'Ghee', price: 210, qty: 1, hsn: '0405' }
    ],
    coupon: '',
    invoice: [610, 0, 45.2, 22.6, 22.6, 655.2],
    checkout: [610, 0, 45.2, 655.2],
    invoiceRates: [5, 12]
  },
  {
    id: 1002,
    items: [{ name: 'Rice', price: 1020, qty: 1, hsn: '1006' }],
    coupon: 'SAVE10',
    invoice: [1020, 102, 45.9, 22.95, 22.95, 963.9],
    checkout: [1020, 102, 45.9, 963.9],
    invoiceRates: [5]
  },
  {
    id: 1004,
    items: [{ name: 'Rice', price: 1120, qty: 2, hsn: '1006' }],
    coupon: 'SAVE10',
    invoice: [2240, 150, 104.5, 52.25, 52.25, 2194.5],
    checkout: [2240, 150, 104.5, 2194.5],
    invoiceRates: [5]
  },
  {
    id: 1008,
    items: [{ name: 'Tea', price: 250, qty: 2, hsn: '0902', gstRate: 18 }],
    coupon: '',
    invoice: [500, 0, 90, 45, 45, 590],
    checkout: [500, 0, 90, 590],
    invoiceRates: [18]
  }
];

for (const fixture of cases) {
  test('CURRENT BEHAVIOUR: order #' + fixture.id, () => {
    const order = { id: fixture.id, items: fixture.items, coupon: fixture.coupon };
    const figures = invoice.computeInvoiceFigures(order);
    const checkout = pricing.computeTotals(order.items, order.coupon);

    assert.deepEqual(
      [figures.subtotal, figures.discount, figures.tax, figures.cgst, figures.sgst, figures.total],
      fixture.invoice
    );
    assert.deepEqual(figures.rows.map(row => row.gstPercent), fixture.invoiceRates);
    assert.deepEqual(
      [checkout.subtotal, checkout.discount, checkout.tax, checkout.total],
      fixture.checkout
    );
  });
}

test('Invoice matches checkout for capped SAVE10 and HSN GST', () => {
  const fixture = cases.find(item => item.id === 1004);
  const order = { id: fixture.id, items: fixture.items, coupon: fixture.coupon };
  const figures = invoice.computeInvoiceFigures(order);
  const checkout = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(
    [figures.subtotal, figures.discount, figures.tax, figures.cgst, figures.sgst, figures.total],
    [checkout.subtotal, checkout.discount, checkout.tax, checkout.cgst, checkout.sgst, checkout.total]
  );
  assert.deepEqual(
    figures.rows.map(row => [row.gstPercent, row.lineTax]),
    checkout.lines.map(line => [line.gstPercent, line.tax])
  );
});
