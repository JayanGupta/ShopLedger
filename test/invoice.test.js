const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Checkout order lines retain HSN but do not normally retain gstRate.
function item(id, price, qty, hsn) {
  return { id, name: 'Item ' + id, sku: 'SKU-' + id, price, qty, hsn, gstRate: undefined };
}

const cases = [
  {
    id: 1001, items: [item(1, 640, 1, '1006'), item(6, 450, 1, '0405')],
    coupon: '', invoice: [1090, 0, 86, 1176], checkout: [1090, 0, 86, 1176],
    invoiceRates: [5, 12], checkoutRates: [5, 12]
  },
  {
    id: 1002, items: [item(1, 640, 1, '1006'), item(2, 165, 2, '0713')],
    coupon: 'SAVE10', invoice: [970, 97, 43.65, 916.65], checkout: [970, 97, 43.65, 916.65],
    invoiceRates: [5, 5], checkoutRates: [5, 5]
  },
  {
    id: 1004, items: [item(5, 1120, 2, '1508')],
    coupon: 'SAVE10', invoice: [2240, 150, 104.5, 2194.5], checkout: [2240, 150, 104.5, 2194.5],
    invoiceRates: [5], checkoutRates: [5]
  },
  {
    id: 1008, items: [item(8, 250, 2, '0902'), item(9, 180, 1, '0901')],
    coupon: '', invoice: [680, 0, 122.4, 802.4], checkout: [680, 0, 122.4, 802.4],
    invoiceRates: [18, 18], checkoutRates: [18, 18]
  }
];

function figures(result) {
  return [result.subtotal, result.discount, result.tax, result.total];
}

for (const c of cases) {
  test('CURRENT BEHAVIOUR: invoice #' + c.id, () => {
    const actual = invoice.computeInvoiceFigures(c);
    const checkout = pricing.computeTotals(c.items, c.coupon);
    assert.deepEqual(figures(actual), c.invoice);
    assert.deepEqual(actual.rows.map(row => row.gstPercent), c.invoiceRates);
    assert.deepEqual(figures(checkout), c.checkout);
    assert.deepEqual(checkout.lines.map(line => line.gstPercent), c.checkoutRates);
  });
}

test('invoice matches checkout for capped SAVE10', () => {
  const c = cases[2];
  const actual = invoice.computeInvoiceFigures(c);
  const checkout = pricing.computeTotals(c.items, c.coupon);
  assert.deepEqual(figures(actual), figures(checkout));
  assert.deepEqual([actual.cgst, actual.sgst], [checkout.cgst, checkout.sgst]);
  assert.deepEqual(actual.rows.map(r => [r.gstPercent, r.lineTax]),
    checkout.lines.map(l => [l.gstPercent, l.tax]));
});
