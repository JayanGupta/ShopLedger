const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: '#1001 mixed 5% and 12%, no coupon',
    items: [
      { id: 1, name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { id: 2, name: 'Ghee', price: 450, qty: 1, hsn: '0405' }
    ],
    coupon: '',
    invoice: { subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176, rates: [5, 12] },
    checkout: { subtotal: 1090, discount: 0, tax: 86, total: 1176 }
  },
  {
    name: '#1002 SAVE10',
    items: [
      { id: 1, name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { id: 2, name: 'Oil', price: 190, qty: 2, hsn: '1512' }
    ],
    coupon: 'SAVE10',
    invoice: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9, rates: [5, 5] },
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 }
  },
  {
    name: '#1004 SAVE10 capped at 2240',
    items: [
      { id: 1, name: 'Oil', price: 1120, qty: 2, hsn: '1508' }
    ],
    coupon: 'SAVE10',
    invoice: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, rates: [5] },
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    name: '#1008 all 18%, no coupon',
    items: [
      { id: 1, name: 'Tea', price: 140, qty: 2, hsn: '0902' },
      { id: 2, name: 'Coffee', price: 90, qty: 1, hsn: '0901' }
    ],
    coupon: '',
    invoice: { subtotal: 370, discount: 0, tax: 66.6, cgst: 33.3, sgst: 33.3, total: 436.6, rates: [18, 18] },
    checkout: { subtotal: 370, discount: 0, tax: 66.6, total: 436.6 }
  }
];

for (const fixture of cases) {
  test('CURRENT BEHAVIOUR: ' + fixture.name, () => {
    const actual = invoice.computeInvoiceFigures(fixture);
    const checkout = pricing.computeTotals(fixture.items, fixture.coupon);
    const { rates, ...expected } = fixture.invoice;
    assert.deepEqual({
      subtotal: actual.subtotal,
      discount: actual.discount,
      tax: actual.tax,
      cgst: actual.cgst,
      sgst: actual.sgst,
      total: actual.total
    }, expected);
    assert.deepEqual(actual.rows.map(row => row.gstPercent), rates);
    assert.deepEqual({
      subtotal: checkout.subtotal,
      discount: checkout.discount,
      tax: checkout.tax,
      total: checkout.total
    }, fixture.checkout);
  });
}

test('Invoice matches checkout GST and capped discounts', () => {
  for (const fixture of cases) {
    const actual = invoice.computeInvoiceFigures(fixture);
    const checkout = pricing.computeTotals(fixture.items, fixture.coupon);
    for (const field of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
      assert.equal(actual[field], checkout[field], fixture.name + ' ' + field);
    }
    assert.deepEqual(
      actual.rows.map(row => [row.gstPercent, row.lineTax]),
      checkout.lines.map(line => [line.gstPercent, line.tax]),
      fixture.name + ' line GST'
    );
  }
});
