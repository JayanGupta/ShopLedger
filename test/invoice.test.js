const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Model checkout's stored items, which carry HSN but no gstRate.
const cases = [
  {
    name: '#1001 mixed 5% and 12%, no coupon',
    items: [
      { id: 1, name: 'Rice', hsn: '1006', price: 600, qty: 1 },
      { id: 2, name: 'Ghee', hsn: '0405', price: 400, qty: 1 }
    ],
    coupon: '',
    invoice: { subtotal: 1000, discount: 0, tax: 78, cgst: 39, sgst: 39, total: 1078 },
    checkout: { subtotal: 1000, discount: 0, tax: 78, total: 1078 },
    rates: [5, 12]
  },
  {
    name: '#1002 SAVE10',
    items: [{ id: 1, name: 'Rice', hsn: '1006', price: 1000, qty: 1 }],
    coupon: 'SAVE10',
    invoice: { subtotal: 1000, discount: 100, tax: 45, cgst: 22.5, sgst: 22.5, total: 945 },
    checkout: { subtotal: 1000, discount: 100, tax: 45, total: 945 },
    rates: [5]
  },
  {
    name: '#1004 SAVE10 capped on 2240',
    items: [{ id: 2, name: 'Ghee', hsn: '0405', price: 1120, qty: 2 }],
    coupon: 'SAVE10',
    invoice: { subtotal: 2240, discount: 150, tax: 250.8, cgst: 125.4, sgst: 125.4, total: 2340.8 },
    checkout: { subtotal: 2240, discount: 150, tax: 250.8, total: 2340.8 },
    rates: [12]
  },
  {
    name: '#1008 all 18%, no coupon',
    items: [
      { id: 3, name: 'Tea', hsn: '0902', price: 500, qty: 1 },
      { id: 4, name: 'Coffee', hsn: '0901', price: 250, qty: 1 }
    ],
    coupon: '',
    invoice: { subtotal: 750, discount: 0, tax: 135, cgst: 67.5, sgst: 67.5, total: 885 },
    checkout: { subtotal: 750, discount: 0, tax: 135, total: 885 },
    rates: [18, 18]
  }
];

for (const fixture of cases) {
  test('CURRENT BEHAVIOUR: ' + fixture.name, () => {
    const figures = invoice.computeInvoiceFigures(fixture);
    const checkout = pricing.computeTotals(fixture.items, fixture.coupon);
    const { rows, ...summary } = figures;
    assert.deepEqual(summary, fixture.invoice);
    for (const [key, value] of Object.entries(fixture.checkout)) {
      assert.equal(checkout[key], value);
    }
    assert.deepEqual(rows.map(row => row.gstPercent), fixture.rates);
  });
}

test('Invoice matches checkout figures and GST slabs', () => {
  for (const fixture of cases) {
    const figures = invoice.computeInvoiceFigures(fixture);
    const checkout = pricing.computeTotals(fixture.items, fixture.coupon);
    for (const key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
      assert.equal(figures[key], checkout[key], fixture.name + ' ' + key);
    }
    assert.deepEqual(figures.rows.map(row => row.gstPercent),
      checkout.lines.map(line => line.gstPercent));
    assert.deepEqual(figures.rows.map(row => row.lineTax),
      checkout.lines.map(line => line.tax));
  }
});
