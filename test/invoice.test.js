const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Representative in-memory examples, not copies of the persisted orders.
const mixed = [
  { id: 1, name: 'Rice', sku: 'RICE', hsn: '1006', price: 500, qty: 1 },
  { id: 2, name: 'Ghee', sku: 'GHEE', hsn: '0405', price: 500, qty: 1 }
];
const cases = [
  { name: '#1001 mixed slabs, no coupon', items: mixed, coupon: '', expected: [1000, 0, 85, 42.5, 42.5, 1085], billed: [1000, 0, 85, 1085], rates: [5, 12], taxes: [25, 60] },
  { name: '#1002 mixed slabs with SAVE10', items: mixed, coupon: 'SAVE10', expected: [1000, 100, 76.5, 38.25, 38.25, 976.5], billed: [1000, 100, 76.5, 976.5], rates: [5, 12], taxes: [22.5, 54] },
  { name: '#1004 SAVE10 cap at subtotal 2240', items: [{ id: 3, name: 'Rice', hsn: '1006', price: 2240, qty: 1 }], coupon: 'SAVE10', expected: [2240, 150, 104.5, 52.25, 52.25, 2194.5], billed: [2240, 150, 104.5, 2194.5], rates: [5], taxes: [104.5] },
  { name: '#1008 18% without coupon', items: [{ id: 4, name: 'Tea', hsn: '0902', price: 500, qty: 2 }], coupon: '', expected: [1000, 0, 180, 90, 90, 1180], billed: [1000, 0, 180, 1180], rates: [18], taxes: [180] }
];

for (const scenario of cases) {
  test('CURRENT BEHAVIOUR: ' + scenario.name, () => {
    const actual = invoice.computeInvoiceFigures({ items: scenario.items, coupon: scenario.coupon });
    const checkout = pricing.computeTotals(scenario.items, scenario.coupon);
    assert.deepEqual([actual.subtotal, actual.discount, actual.tax, actual.cgst, actual.sgst, actual.total], scenario.expected);
    assert.deepEqual(actual.rows.map(row => row.gstPercent), scenario.rates);
    assert.deepEqual(actual.rows.map(row => row.lineTax), scenario.taxes);
    assert.deepEqual([checkout.subtotal, checkout.discount, checkout.tax, checkout.total], scenario.billed);
  });
}

test('invoice matches checkout for mixed slabs and capped SAVE10', () => {
  const items = [
    { id: 1, name: 'Rice', hsn: '1006', price: 1120, qty: 1 },
    { id: 2, name: 'Ghee', hsn: '0405', price: 1120, qty: 1 }
  ];
  const checkout = pricing.computeTotals(items, 'SAVE10');
  const actual = invoice.computeInvoiceFigures({ items, coupon: 'SAVE10' });
  assert.deepEqual([checkout.subtotal, checkout.discount, checkout.tax, checkout.total], [2240, 150, 177.65, 2267.65]);
  assert.deepEqual([actual.subtotal, actual.discount, actual.tax, actual.cgst, actual.sgst, actual.total],
    [checkout.subtotal, checkout.discount, checkout.tax, checkout.cgst, checkout.sgst, checkout.total]);
  assert.deepEqual(actual.rows.map(row => [row.gstPercent, row.lineTax]), [[5, 52.25], [12, 125.4]]);
});
