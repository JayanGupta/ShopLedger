const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    id: 1001,
    coupon: '',
    items: [
      { name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { name: 'Ghee', price: 500, qty: 1, hsn: '0405' }
    ],
    checkout: { subtotal: 1140, discount: 0, tax: 92, total: 1232 },
    printed: { subtotal: 1140, discount: 0, tax: 92, total: 1232, rates: [5, 12] }
  },
  {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Tea', price: 800, qty: 1, hsn: '0902' },
      { name: 'Rice', price: 200, qty: 1, hsn: '1006' }
    ],
    checkout: { subtotal: 1000, discount: 100, tax: 138.6, total: 1038.6 },
    printed: { subtotal: 1000, discount: 100, tax: 138.6, total: 1038.6, rates: [18, 5] }
  },
  {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 1400, qty: 1, hsn: '1006' },
      { name: 'Ghee', price: 840, qty: 1, hsn: '0405' }
    ],
    checkout: { subtotal: 2240, discount: 150, tax: 159.36, total: 2249.36 },
    printed: { subtotal: 2240, discount: 150, tax: 159.36, total: 2249.36, rates: [5, 12] }
  },
  {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Tea', price: 900, qty: 2, hsn: '0902' },
      { name: 'Coffee', price: 250, qty: 1, hsn: '0901' }
    ],
    checkout: { subtotal: 2050, discount: 0, tax: 369, total: 2419 },
    printed: { subtotal: 2050, discount: 0, tax: 369, total: 2419, rates: [18, 18] }
  }
];

function amounts(result) {
  return {
    subtotal: result.subtotal,
    discount: result.discount,
    tax: result.tax,
    total: result.total
  };
}

for (const example of cases) {
  test('CURRENT BEHAVIOUR: #' + example.id + ' invoice figures', () => {
    const checkout = pricing.computeTotals(example.items, example.coupon);
    const printed = invoice.computeInvoiceFigures(example);
    assert.deepEqual(amounts(checkout), example.checkout);
    assert.deepEqual(amounts(printed), {
      subtotal: example.printed.subtotal,
      discount: example.printed.discount,
      tax: example.printed.tax,
      total: example.printed.total
    });
    assert.deepEqual(printed.rows.map(row => row.gstPercent), example.printed.rates);
  });
}

test('Invoice matches checkout GST and capped discount for #1004', () => {
  const example = cases.find(item => item.id === 1004);
  const checkout = pricing.computeTotals(example.items, example.coupon);
  const printed = invoice.computeInvoiceFigures(example);
  assert.deepEqual(amounts(printed), amounts(checkout));
  assert.deepEqual([printed.cgst, printed.sgst], [checkout.cgst, checkout.sgst]);
  assert.deepEqual(
    printed.rows.map(row => [row.gstPercent, row.lineTax]),
    checkout.lines.map(line => [line.gstPercent, line.tax])
  );
});
