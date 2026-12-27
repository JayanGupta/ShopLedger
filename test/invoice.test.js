const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Representative in-memory lines, as saved by checkout without gstRate.
const cases = [
  {
    id: 1001, coupon: '',
    items: [
      { id: 1, name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { id: 2, name: 'Ghee', price: 450, qty: 1, hsn: '0405' }
    ],
    invoice: { subtotal: 1090, discount: 0, tax: 86, total: 1176, rates: [5, 12], lineTax: [32, 54] },
    checkout: { subtotal: 1090, discount: 0, tax: 86, total: 1176 }
  },
  {
    id: 1002, coupon: 'SAVE10',
    items: [{ id: 3, name: 'Rice', price: 1000, qty: 1, hsn: '1006' }],
    invoice: { subtotal: 1000, discount: 100, tax: 45, total: 945, rates: [5], lineTax: [45] },
    checkout: { subtotal: 1000, discount: 100, tax: 45, total: 945 }
  },
  {
    id: 1004, coupon: 'SAVE10',
    items: [{ id: 4, name: 'Oil', price: 1120, qty: 2, hsn: '1508' }],
    invoice: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5, rates: [5], lineTax: [104.5] },
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    id: 1008, coupon: '',
    items: [{ id: 5, name: 'Tea', price: 250, qty: 2, hsn: '0902' }],
    invoice: { subtotal: 500, discount: 0, tax: 90, total: 590, rates: [18], lineTax: [90] },
    checkout: { subtotal: 500, discount: 0, tax: 90, total: 590 }
  }
];

for (const fixture of cases) {
  test('CURRENT BEHAVIOUR: invoice #' + fixture.id, function () {
    const figures = invoice.computeInvoiceFigures(fixture);
    const checkout = pricing.computeTotals(fixture.items, fixture.coupon);
    assert.deepEqual({
      subtotal: figures.subtotal, discount: figures.discount,
      tax: figures.tax, total: figures.total,
      rates: figures.rows.map(function (row) { return row.gstPercent; }),
      lineTax: figures.rows.map(function (row) { return row.lineTax; })
    }, fixture.invoice);
    assert.deepEqual({
      subtotal: checkout.subtotal, discount: checkout.discount,
      tax: checkout.tax, total: checkout.total
    }, fixture.checkout);
  });
}

test('Invoice matches checkout for mixed GST slabs and a capped coupon', function () {
  const items = [
    { id: 6, name: 'Rice', price: 1120, qty: 1, hsn: '1006' },
    { id: 7, name: 'Ghee', price: 1120, qty: 1, hsn: '0405' }
  ];
  const checkout = pricing.computeTotals(items, 'SAVE10');
  const figures = invoice.computeInvoiceFigures({ items: items, coupon: 'SAVE10' });
  assert.deepEqual({
    subtotal: figures.subtotal, discount: figures.discount, tax: figures.tax,
    cgst: figures.cgst, sgst: figures.sgst, total: figures.total,
    rates: figures.rows.map(function (row) { return row.gstPercent; }),
    lineTax: figures.rows.map(function (row) { return row.lineTax; })
  }, {
    subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax,
    cgst: checkout.cgst, sgst: checkout.sgst, total: checkout.total,
    rates: checkout.lines.map(function (line) { return line.gstPercent; }),
    lineTax: checkout.lines.map(function (line) { return line.tax; })
  });
});
