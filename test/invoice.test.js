const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Checkout saves the HSN on each line. gstRate is an optional override.
const cases = [
  {
    name: 'Mixed HSN lines print at 5% and 12%',
    items: [{ price: 100, qty: 2, hsn: '1006' }, { price: 100, qty: 1, hsn: '0405' }],
    coupon: '', billed: [300, 0, 22, 322], printed: [300, 0, 22, 322],
    rates: [5, 12]
  },
  {
    name: 'SAVE10 reduces the taxable value before GST',
    items: [{ price: 640, qty: 1, hsn: '1006' }, { price: 190, qty: 2, hsn: '1512' }],
    coupon: 'SAVE10', billed: [1020, 102, 45.90, 963.90], printed: [1020, 102, 45.90, 963.90],
    rates: [5, 5]
  },
  {
    name: 'Invoice honors the SAVE10 cap',
    items: [{ price: 1120, qty: 2, hsn: '1508' }],
    coupon: 'SAVE10', billed: [2240, 150, 104.50, 2194.50], printed: [2240, 150, 104.50, 2194.50],
    rates: [5]
  },
  {
    name: 'All-18% sale without a coupon matches checkout',
    items: [{ price: 140, qty: 1, hsn: '0902', gstRate: 18 }, { price: 180, qty: 2, hsn: '2106' }],
    coupon: '', billed: [500, 0, 90, 590], printed: [500, 0, 90, 590],
    rates: [18, 18]
  }
];

function amounts(result) {
  return [result.subtotal, result.discount, result.tax, result.total];
}

for (const example of cases) {
  test(example.name, () => {
    const checkout = pricing.computeTotals(example.items, example.coupon);
    const printed = invoice.computeInvoiceFigures(example);
    assert.deepEqual(amounts(checkout), example.billed);
    assert.deepEqual(amounts(printed), example.printed);
    assert.deepEqual(printed.rows.map(row => row.gstPercent), example.rates);
  });
}

test('Discounted invoice rows and split GST match checkout', () => {
  const items = [
    { id: 1, name: 'Rice', sku: 'R', price: 640.25, qty: 2, hsn: '1006' },
    { id: 6, name: 'Ghee', sku: 'G', price: 500, qty: 2, hsn: '0405' }
  ];
  const coupon = 'SAVE10';
  const checkout = pricing.computeTotals(items, coupon);
  const printed = invoice.computeInvoiceFigures({ items, coupon });
  assert.equal(printed.discount, 150);
  assert.deepEqual(amounts(printed), amounts(checkout));
  assert.deepEqual([printed.cgst, printed.sgst], [checkout.cgst, checkout.sgst]);
  assert.deepEqual(printed.rows, checkout.lines.map((line, index) => ({
    name: items[index].name, sku: items[index].sku, hsn: items[index].hsn,
    price: items[index].price, qty: items[index].qty, gstPercent: line.gstPercent,
    line: line.gross, lineTax: line.tax
  })));
});
