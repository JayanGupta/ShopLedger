const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Synthetic orders. HSN-only lines represent orders without a saved gstRate.
const cases = [
  {
    id: 1001, coupon: '',
    items: [
      { name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { name: 'Ghee', price: 450, qty: 1, hsn: '0405' }
    ],
    invoice: { subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176 },
    rates: [5, 12],
    checkout: { subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176 }
  },
  {
    id: 1002, coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 1000, qty: 1, hsn: '1006' },
      { name: 'Ghee', price: 500, qty: 1, hsn: '0405' }
    ],
    invoice: { subtotal: 1500, discount: 150, tax: 99, cgst: 49.50, sgst: 49.50, total: 1449 },
    rates: [5, 12],
    checkout: { subtotal: 1500, discount: 150, tax: 99, cgst: 49.50, sgst: 49.50, total: 1449 }
  },
  {
    id: 1004, coupon: 'SAVE10',
    items: [{ name: 'Tea', price: 2240, qty: 1, hsn: '0902', gstRate: 18 }],
    invoice: { subtotal: 2240, discount: 150, tax: 376.20, cgst: 188.10, sgst: 188.10, total: 2466.20 },
    rates: [18],
    checkout: { subtotal: 2240, discount: 150, tax: 376.20, cgst: 188.10, sgst: 188.10, total: 2466.20 }
  },
  {
    id: 1008, coupon: '',
    items: [{ name: 'Tea', price: 500, qty: 2, hsn: '0902', gstRate: 18 }],
    invoice: { subtotal: 1000, discount: 0, tax: 180, cgst: 90, sgst: 90, total: 1180 },
    rates: [18],
    checkout: { subtotal: 1000, discount: 0, tax: 180, cgst: 90, sgst: 90, total: 1180 }
  }
];

function figures(result) {
  const { subtotal, discount, tax, cgst, sgst, total } = result;
  return { subtotal, discount, tax, cgst, sgst, total };
}

for (const sample of cases) {
  test('CURRENT BEHAVIOUR: invoice #' + sample.id, () => {
    const printed = invoice.computeInvoiceFigures(sample);
    const billed = pricing.computeTotals(sample.items, sample.coupon);
    assert.deepEqual(figures(printed), sample.invoice);
    assert.deepEqual(printed.rows.map(row => row.gstPercent), sample.rates);
    assert.deepEqual(figures(billed), sample.checkout);
  });
}

test('Invoice matches checkout for capped SAVE10 and HSN GST', () => {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [{ name: 'Rice', price: 2240, qty: 1, hsn: '1006' }]
  };
  const billed = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);
  assert.deepEqual(figures(billed), {
    subtotal: 2240, discount: 150, tax: 104.50, cgst: 52.25, sgst: 52.25, total: 2194.50
  });
  assert.deepEqual(figures(printed), figures(billed));
  assert.equal(printed.rows[0].gstPercent, 5);
  assert.equal(printed.rows[0].lineTax, billed.lines[0].tax);
});