const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Checkout snapshots contain HSN and price but may omit gstRate.
const cases = [
  {
    id: 1001, coupon: '',
    items: [
      { name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { name: 'Ghee', price: 450, qty: 1, hsn: '0405' }
    ],
    billed: { subtotal: 1090, discount: 0, tax: 86, total: 1176 },
    invoice: { subtotal: 1090, discount: 0, tax: 86, total: 1176, rates: [5, 12] }
  },
  {
    id: 1002, coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { name: 'Oil', price: 190, qty: 1, hsn: '1512' }
    ],
    billed: { subtotal: 830, discount: 83, tax: 37.35, total: 784.35 },
    invoice: { subtotal: 830, discount: 83, tax: 37.35, total: 784.35, rates: [5, 5] }
  },
  {
    id: 1004, coupon: 'SAVE10',
    items: [{ name: 'Groundnut oil', price: 1120, qty: 2, hsn: '1508' }],
    billed: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 },
    invoice: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5, rates: [5] }
  },
  {
    id: 1008, coupon: '',
    items: [
      { name: 'Tea', price: 140, qty: 2, hsn: '0902', gstRate: 18 },
      { name: 'Coffee', price: 210, qty: 1, hsn: '0901', gstRate: 18 }
    ],
    billed: { subtotal: 490, discount: 0, tax: 88.2, total: 578.2 },
    invoice: { subtotal: 490, discount: 0, tax: 88.2, total: 578.2, rates: [18, 18] }
  }
];

function figures(result) {
  const { subtotal, discount, tax, total } = result;
  return { subtotal, discount, tax, total };
}

for (const fixture of cases) {
  test(`CURRENT BEHAVIOUR: invoice figures for #${fixture.id}`, () => {
    const checkout = pricing.computeTotals(fixture.items, fixture.coupon);
    const result = invoice.computeInvoiceFigures(fixture);
    assert.deepEqual(figures(checkout), fixture.billed);
    assert.deepEqual({ ...figures(result), rates: result.rows.map(row => row.gstPercent) }, fixture.invoice);
  });
}

for (const fixture of cases) {
  test(`Invoice matches checkout for #${fixture.id}`, () => {
    const checkout = pricing.computeTotals(fixture.items, fixture.coupon);
    const result = invoice.computeInvoiceFigures(fixture);
    assert.deepEqual(figures(result), figures(checkout));
    assert.equal(result.cgst, checkout.cgst);
    assert.equal(result.sgst, checkout.sgst);
    assert.deepEqual(
      result.rows.map(row => [row.gstPercent, row.lineTax]),
      checkout.lines.map(line => [line.gstPercent, line.tax])
    );
  });
}
