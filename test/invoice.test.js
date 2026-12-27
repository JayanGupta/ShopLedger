'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function line(name, price, qty, hsn, gstRate) {
  return { name, sku: name.toUpperCase().replace(/ /g, '-'), price, qty, hsn, gstRate };
}

const cases = [
  {
    name: '#1001 mixed 5% and 12% items without coupon',
    order: { id: 1001, coupon: '', items: [line('Rice', 640, 1, '1006', 5), line('Ghee', 450, 1, '0405', 12)] },
    expected: { subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176, rowRates: [5, 12], rowTaxes: [32, 54] }
  },
  {
    name: '#1002 SAVE10 on mixed HSN items',
    order: { id: 1002, coupon: 'SAVE10', items: [line('Rice', 640, 1, '1006', 5), line('Sunflower Oil', 190, 1, '1512', 5)] },
    expected: { subtotal: 830, discount: 83, tax: 37.35, cgst: 18.68, sgst: 18.67, total: 784.35, rowRates: [5, 5], rowTaxes: [28.8, 8.55] }
  },
  {
    name: '#1004 SAVE10 on ₹2,240 honors the ₹150 cap',
    order: { id: 1004, coupon: 'SAVE10', items: [line('Groundnut Oil', 1120, 2, '1508', 5)] },
    expected: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, rowRates: [5], rowTaxes: [104.5] }
  },
  {
    name: '#1008 all 18% items without coupon',
    order: { id: 1008, coupon: '', items: [line('Tea', 140, 1, '0902', 18), line('Syrup', 260, 1, '2106', 18)] },
    expected: { subtotal: 400, discount: 0, tax: 72, cgst: 36, sgst: 36, total: 472, rowRates: [18, 18], rowTaxes: [25.2, 46.8] }
  }
];

for (const scenario of cases) {
  test(scenario.name, () => {
    const currentInvoice = invoice.computeInvoiceFigures(scenario.order);
    const checkout = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.equal(currentInvoice.subtotal, scenario.expected.subtotal);
    assert.equal(currentInvoice.discount, scenario.expected.discount);
    assert.equal(currentInvoice.tax, scenario.expected.tax);
    assert.equal(currentInvoice.cgst, scenario.expected.cgst);
    assert.equal(currentInvoice.sgst, scenario.expected.sgst);
    assert.equal(currentInvoice.total, scenario.expected.total);
    assert.deepEqual(currentInvoice.rows.map((row) => row.gstPercent), scenario.expected.rowRates);
    assert.deepEqual(currentInvoice.rows.map((row) => row.lineTax), scenario.expected.rowTaxes);

    assert.equal(checkout.subtotal, scenario.expected.subtotal);
    assert.equal(checkout.discount, scenario.expected.discount);
    assert.equal(checkout.tax, scenario.expected.tax);
    assert.equal(checkout.cgst, scenario.expected.cgst);
    assert.equal(checkout.sgst, scenario.expected.sgst);
    assert.equal(checkout.total, scenario.expected.total);
    assert.deepEqual(checkout.lines.map((row) => row.gstPercent), scenario.expected.rowRates);
    assert.deepEqual(checkout.lines.map((row) => row.tax), scenario.expected.rowTaxes);
  });
}

test('INVOICE CHECKOUT REGRESSION: stored HSN order uses capped discount before GST', () => {
  const items = [
    { name: 'Groundnut Oil', sku: 'OIL-002', price: 1120, qty: 2, hsn: '1508' }
  ];
  const order = { id: 1004, coupon: 'SAVE10', items };
  const expected = pricing.computeTotals(items, order.coupon);
  const actual = invoice.computeInvoiceFigures(order);

  assert.deepEqual(
    {
      subtotal: actual.subtotal,
      discount: actual.discount,
      tax: actual.tax,
      cgst: actual.cgst,
      sgst: actual.sgst,
      total: actual.total,
      rowRates: actual.rows.map((row) => row.gstPercent),
      rowTaxes: actual.rows.map((row) => row.lineTax)
    },
    {
      subtotal: expected.subtotal,
      discount: expected.discount,
      tax: expected.tax,
      cgst: expected.cgst,
      sgst: expected.sgst,
      total: expected.total,
      rowRates: expected.lines.map((row) => row.gstPercent),
      rowTaxes: expected.lines.map((row) => row.tax)
    }
  );
});
